import base64
import os
import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Literal

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import (BankAccount, BankingBudget, BankingSecurityEvent, Transaction,
                       Workspace, now)
from .engine import capacity as plan_capacity, expenses as plan_expenses
from .mock_banking import CATEGORIES, MockBankProvider
from .schemas import Profile

DEMO_UNLOCK_SECONDS = 300


class ConnectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    institution_name: str = Field(min_length=1, max_length=120)
    consent_given: Literal[True]
    # Accepted only for compatibility with the first sandbox UI. It is discarded.
    public_token: str | None = Field(default=None, min_length=8, max_length=256)


class CategoryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    category: str = Field(min_length=1, max_length=60)


class BudgetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    category: str = Field(min_length=1, max_length=60)
    budget_amount: float = Field(ge=0, le=1_000_000_000, allow_inf_nan=False)


class DeleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm: Literal["DELETE"]


def _cipher() -> AESGCM:
    key = os.getenv("BANKING_ENCRYPTION_KEY", "")
    if not key:
        raise HTTPException(503, "Banking sandbox is not configured. Set BANKING_ENCRYPTION_KEY in backend/.env.")
    try:
        raw_key = base64.urlsafe_b64decode(key.encode("ascii"))
        if len(raw_key) != 32:
            raise ValueError("key must decode to 32 bytes")
        return AESGCM(raw_key)
    except (ValueError, UnicodeEncodeError):
        raise HTTPException(503, "BANKING_ENCRYPTION_KEY must be a URL-safe base64 encoded 32-byte key.") from None


def _account(account: BankAccount):
    return {"id": account.id, "institution_name": account.institution_name,
            "account_name": account.account_name, "mask": account.mask,
            "currency": account.currency, "current_balance": account.current_balance,
            "connection_status": account.connection_status, "consent_given": account.consent_given,
            "last_synced_at": account.last_synced_at, "created_at": account.created_at}


def _transaction(row: Transaction):
    return {"id": row.id, "account_id": row.account_id, "date": row.date,
            "amount": row.amount, "category": row.category,
            "merchant_name": row.merchant_name, "pending_status": row.pending_status}


def _record_event(session: Session, ws: Workspace, event_type: str):
    session.add(BankingSecurityEvent(owner_workspace_id=ws.id, event_type=event_type))


def summarize_banking(session: Session, ws: Workspace) -> dict:
    """One reusable monthly calculation used by both the API and UI consumers."""
    accounts = session.scalars(select(BankAccount).where(
        BankAccount.owner_workspace_id == ws.id,
        BankAccount.connection_status == "connected")).all()
    account_ids = [account.id for account in accounts]
    month_start = date.today().replace(day=1).isoformat()
    rows = session.scalars(select(Transaction).where(
        Transaction.account_id.in_(account_ids), Transaction.date >= month_start)).all() if account_ids else []
    budgets = session.scalars(select(BankingBudget).where(
        BankingBudget.owner_workspace_id == ws.id).order_by(BankingBudget.category)).all()
    spent: dict[str, float] = {}
    for row in rows:
        if row.amount < 0:
            spent[row.category] = spent.get(row.category, 0) + abs(row.amount)
    budget_rows = [{"category": budget.category, "budget_amount": budget.budget_amount,
                    "spent": round(spent.get(budget.category, 0), 2),
                    "remaining": round(budget.budget_amount - spent.get(budget.category, 0), 2)}
                   for budget in budgets]
    income = round(sum(row.amount for row in rows if row.amount > 0), 2)
    expenses = round(sum(abs(row.amount) for row in rows if row.amount < 0), 2)
    balance = round(sum(account.current_balance for account in accounts), 2)
    profile = Profile.model_validate(ws.plan["profile"])
    planned_expenses = round(plan_expenses(profile), 2)
    planned_capacity = round(plan_capacity(profile), 2)
    goal_savings = round(sum(goal["saved"] for goal in ws.plan.get("goals", [])), 2)
    insights = []
    for category, amount in sorted(spent.items(), key=lambda pair: pair[1], reverse=True):
        share = round(100 * amount / expenses) if expenses else 0
        insights.append(f"You spent Rs {amount:,.2f} on {category} this month ({share}% of spending).")
    if spent:
        biggest = max(spent, key=spent.get)
        insights.append(f"Your largest spending category this month is {biggest}.")
    for budget in budget_rows:
        if budget["spent"]:
            if budget["remaining"] >= 0:
                insights.append(f"You have Rs {budget['remaining']:,.2f} remaining in your {budget['category']} budget.")
            else:
                insights.append(f"Your {budget['category']} spending is Rs {abs(budget['remaining']):,.2f} over its monthly budget.")
    if budget_rows:
        insights.append("Your current spending is within your planned category budgets."
                        if all(item["remaining"] >= 0 for item in budget_rows)
                        else "Review the categories above to see which monthly budgets need attention.")
    if rows:
        difference = round(expenses - planned_expenses, 2)
        insights.append(
            f"Synced expenses are Rs {abs(difference):,.2f} {'above' if difference > 0 else 'below'} your planned monthly outflows."
            if difference else "Synced expenses match your planned monthly outflows so far."
        )
    return {"period": date.today().strftime("%Y-%m"), "income": income,
            "expenses": expenses, "disposable": round(income - expenses, 2),
            "linked_balance": balance, "planned_monthly_income": profile.income,
            "planned_monthly_expenses": planned_expenses, "planned_goal_capacity": planned_capacity,
            "goal_savings": goal_savings, "budgets": budget_rows,
            "uncapped_spending": [{"category": category, "spent": round(amount, 2)}
                                  for category, amount in sorted(spent.items())],
            "insights": insights, "transaction_count": len(rows)}


def register_banking(app: FastAPI, db, workspace_dependency):
    provider = MockBankProvider()
    app.state.banking_unlocks = {}

    def require_unlock(ws: Workspace = Depends(workspace_dependency)):
        deadline = app.state.banking_unlocks.get(ws.id)
        if deadline is None or deadline <= datetime.now(timezone.utc):
            app.state.banking_unlocks.pop(ws.id, None)
            raise HTTPException(423, "Banking data is locked. Unlock it again to continue.")
        return ws

    @app.get("/api/banking/status")
    def status(ws: Workspace = Depends(workspace_dependency)):
        deadline = app.state.banking_unlocks.get(ws.id)
        unlocked = bool(deadline and deadline > datetime.now(timezone.utc))
        return {"locked": not unlocked, "demo_security": True,
                "expires_at": deadline.isoformat() if unlocked else None}

    @app.post("/api/banking/unlock")
    def unlock(ws: Workspace = Depends(workspace_dependency), session: Session = Depends(db)):
        # Revalidating the existing bearer token is the demo re-authentication step.
        deadline = datetime.now(timezone.utc) + timedelta(seconds=DEMO_UNLOCK_SECONDS)
        app.state.banking_unlocks[ws.id] = deadline
        _record_event(session, ws, "unlocked")
        session.commit()
        return {"locked": False, "expires_at": deadline.isoformat(), "timeout_seconds": DEMO_UNLOCK_SECONDS}

    @app.post("/api/banking/lock")
    def lock(ws: Workspace = Depends(workspace_dependency), session: Session = Depends(db)):
        app.state.banking_unlocks.pop(ws.id, None)
        _record_event(session, ws, "locked")
        session.commit()
        return {"locked": True}

    @app.post("/api/banking/connect", status_code=201)
    @app.post("/api/banking/connect-bank", status_code=201, include_in_schema=False)
    def connect(body: ConnectRequest, ws: Workspace = Depends(require_unlock),
                session: Session = Depends(db)):
        try:
            provider_data = provider.connect(body.institution_name)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        cipher = _cipher()
        nonce = secrets.token_bytes(12)
        token = "sandbox_" + secrets.token_urlsafe(32)
        encrypted = base64.urlsafe_b64encode(nonce + cipher.encrypt(nonce, token.encode(), None)).decode()
        account = BankAccount(owner_workspace_id=ws.id,
                              institution_name=provider_data["institution_name"],
                              account_name=provider_data["account_name"], mask=provider_data["mask"],
                              currency=provider_data["currency"], current_balance=provider_data["balance"],
                              encrypted_access_token=encrypted, connection_status="connected",
                              consent_given=True)
        session.add(account)
        session.flush()
        _record_event(session, ws, "connected")
        try:
            session.commit()
        except IntegrityError:
            session.rollback()
            raise HTTPException(409, "Could not save the sandbox account. Try again.") from None
        session.refresh(account)
        return _account(account)

    @app.get("/api/banking/accounts")
    def accounts(ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        rows = session.scalars(select(BankAccount).where(
            BankAccount.owner_workspace_id == ws.id).order_by(BankAccount.created_at.desc())).all()
        # An explicit response allowlist keeps both encrypted and mock tokens server-side.
        return [_account(row) for row in rows]

    @app.post("/api/banking/sync")
    @app.post("/api/banking/sync-transactions", include_in_schema=False)
    def sync_transactions(account_id: str = Query(min_length=1, max_length=64),
                          ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        account = session.scalar(select(BankAccount).where(
            BankAccount.id == account_id, BankAccount.owner_workspace_id == ws.id))
        if account is None:
            raise HTTPException(404, "Bank account not found.")
        if account.connection_status != "connected":
            raise HTTPException(409, "Reconnect this sandbox account before synchronizing.")
        session.execute(delete(Transaction).where(Transaction.account_id == account.id))
        rows = [Transaction(account_id=account.id, date=item["date"], amount=item["amount"],
                            category=item["category"], merchant_name=item["merchant_name"],
                            pending_status=item["pending_status"],
                            external_transaction_id=item["external_transaction_id"])
                for item in provider.get_transactions()]
        session.add_all(rows)
        account.current_balance = provider.get_balance({"current_balance": account.current_balance})
        account.last_synced_at = now()
        _record_event(session, ws, "transactions_synced")
        session.commit()
        return {"synced": len(rows), "last_synced_at": account.last_synced_at}

    @app.get("/api/banking/transactions")
    def transactions(account_id: str | None = None, ws: Workspace = Depends(require_unlock),
                     session: Session = Depends(db)):
        owned_accounts = select(BankAccount.id).where(
            BankAccount.owner_workspace_id == ws.id, BankAccount.connection_status == "connected")
        if account_id:
            owned = session.scalar(select(BankAccount.id).where(
                BankAccount.id == account_id, BankAccount.owner_workspace_id == ws.id,
                BankAccount.connection_status == "connected"))
            if owned is None:
                raise HTTPException(404, "Connected bank account not found.")
            owned_accounts = owned_accounts.where(BankAccount.id == account_id)
        rows = session.scalars(select(Transaction).where(
            Transaction.account_id.in_(owned_accounts)).order_by(Transaction.date.desc(), Transaction.id)).all()
        return [_transaction(row) for row in rows]

    @app.get("/api/banking/transactions/{transaction_id}")
    def transaction_detail(transaction_id: str, ws: Workspace = Depends(require_unlock),
                           session: Session = Depends(db)):
        row = session.scalar(select(Transaction).join(BankAccount).where(
            Transaction.id == transaction_id, BankAccount.owner_workspace_id == ws.id,
            BankAccount.connection_status == "connected"))
        if row is None:
            raise HTTPException(404, "Transaction not found.")
        return _transaction(row)

    @app.patch("/api/banking/transactions/{transaction_id}/category")
    def update_category(transaction_id: str, body: CategoryRequest,
                        ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        if body.category not in CATEGORIES:
            raise HTTPException(422, "Choose a supported transaction category.")
        row = session.scalar(select(Transaction).join(BankAccount).where(
            Transaction.id == transaction_id, BankAccount.owner_workspace_id == ws.id,
            BankAccount.connection_status == "connected"))
        if row is None:
            raise HTTPException(404, "Transaction not found.")
        row.category = body.category
        session.commit()
        return _transaction(row)

    @app.get("/api/banking/budgets")
    def budgets(ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        return [{"category": row.category, "budget_amount": row.budget_amount, "period": row.period}
                for row in session.scalars(select(BankingBudget).where(
                    BankingBudget.owner_workspace_id == ws.id).order_by(BankingBudget.category)).all()]

    @app.put("/api/banking/budgets")
    def save_budget(body: BudgetRequest, ws: Workspace = Depends(require_unlock),
                    session: Session = Depends(db)):
        if body.category not in CATEGORIES or body.category == "Income":
            raise HTTPException(422, "Choose a supported spending category.")
        row = session.scalar(select(BankingBudget).where(
            BankingBudget.owner_workspace_id == ws.id, BankingBudget.category == body.category))
        if row is None:
            row = BankingBudget(owner_workspace_id=ws.id, category=body.category,
                                budget_amount=body.budget_amount, period="monthly")
            session.add(row)
        else:
            row.budget_amount = body.budget_amount
        session.commit()
        return {"category": row.category, "budget_amount": row.budget_amount, "period": row.period}

    @app.get("/api/banking/summary")
    def summary(ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        result = summarize_banking(session, ws)
        result["unlock_expires_at"] = app.state.banking_unlocks[ws.id].isoformat()
        return result

    @app.post("/api/banking/disconnect")
    def disconnect(account_id: str = Query(min_length=1, max_length=64),
                   ws: Workspace = Depends(require_unlock), session: Session = Depends(db)):
        account = session.scalar(select(BankAccount).where(
            BankAccount.id == account_id, BankAccount.owner_workspace_id == ws.id))
        if account is None:
            raise HTTPException(404, "Bank account not found.")
        provider.disconnect(_account(account))
        account.connection_status = "disconnected"
        account.encrypted_access_token = ""
        _record_event(session, ws, "disconnected")
        session.commit()
        return {"status": account.connection_status}

    @app.delete("/api/banking/data")
    def delete_data(body: DeleteRequest, ws: Workspace = Depends(require_unlock),
                    session: Session = Depends(db)):
        ids = select(BankAccount.id).where(BankAccount.owner_workspace_id == ws.id)
        session.execute(delete(Transaction).where(Transaction.account_id.in_(ids)))
        session.execute(delete(BankAccount).where(BankAccount.owner_workspace_id == ws.id))
        session.execute(delete(BankingBudget).where(BankingBudget.owner_workspace_id == ws.id))
        _record_event(session, ws, "banking_data_deleted")
        session.commit()
        return {"deleted": True}
