import hashlib
import secrets
from datetime import datetime, timezone
from sqlalchemy import create_engine, String, Integer, JSON, Text, ForeignKey, Float, Boolean, event, UniqueConstraint, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

def now():
    return datetime.now(timezone.utc).isoformat()

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

class Base(DeclarativeBase):
    pass

class Workspace(Base):
    __tablename__ = "workspaces"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    plan: Mapped[dict] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(String(256))
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), unique=True, index=True)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class Message(Base):
    __tablename__ = "messages"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    role: Mapped[str] = mapped_column(String(16))
    content: Mapped[str] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer)
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class Scenario(Base):
    __tablename__ = "scenarios"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    base_version: Mapped[int] = mapped_column(Integer)
    proposal: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(16), default="proposed")
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class Snapshot(Base):
    __tablename__ = "snapshots"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    plan: Mapped[dict] = mapped_column(JSON)
    reason: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class BankAccount(Base):
    __tablename__ = "bank_accounts"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    # Banking data is scoped to the authenticated workspace (including guest workspaces).
    owner_workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    institution_name: Mapped[str] = mapped_column(String(120))
    account_name: Mapped[str] = mapped_column(String(120))
    mask: Mapped[str] = mapped_column(String(4))
    encrypted_access_token: Mapped[str] = mapped_column(Text)
    current_balance: Mapped[float] = mapped_column(Float)
    currency: Mapped[str] = mapped_column(String(8), default="MUR")
    connection_status: Mapped[str] = mapped_column(String(20), default="connected")
    consent_given: Mapped[bool] = mapped_column(Boolean, default=True)
    last_synced_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class Transaction(Base):
    __tablename__ = "bank_transactions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    account_id: Mapped[str] = mapped_column(ForeignKey("bank_accounts.id", ondelete="CASCADE"), index=True)
    date: Mapped[str] = mapped_column(String(10), index=True)
    amount: Mapped[float] = mapped_column(Float)
    category: Mapped[str] = mapped_column(String(60))
    merchant_name: Mapped[str] = mapped_column(String(120))
    pending_status: Mapped[bool] = mapped_column(Boolean, default=False)
    external_transaction_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class BankingBudget(Base):
    __tablename__ = "banking_budgets"
    __table_args__ = (UniqueConstraint("owner_workspace_id", "category", name="uq_banking_budget_category"),)
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    owner_workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    category: Mapped[str] = mapped_column(String(60))
    budget_amount: Mapped[float] = mapped_column(Float)
    period: Mapped[str] = mapped_column(String(20), default="monthly")
    created_at: Mapped[str] = mapped_column(String(40), default=now)

class BankingSecurityEvent(Base):
    __tablename__ = "banking_security_events"
    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: secrets.token_hex(16))
    owner_workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True)
    event_type: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[str] = mapped_column(String(40), default=now)

def database(url):
    engine = create_engine(url, connect_args={"check_same_thread": False} if url.startswith("sqlite") else {})
    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def sqlite_setup(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA busy_timeout=5000")
    Base.metadata.create_all(engine)
    # Small in-place SQLite migrations keep existing demo databases usable.
    if engine.dialect.name == "sqlite":
        additions = {
            "bank_accounts": {
                "currency": "VARCHAR(8) NOT NULL DEFAULT 'MUR'",
                "connection_status": "VARCHAR(20) NOT NULL DEFAULT 'connected'",
                "consent_given": "BOOLEAN NOT NULL DEFAULT 1",
                "last_synced_at": "VARCHAR(40)",
                "created_at": "VARCHAR(40)",
            },
            "bank_transactions": {
                "external_transaction_id": "VARCHAR(80)",
                "created_at": "VARCHAR(40)",
            },
        }
        with engine.begin() as connection:
            for table, columns in additions.items():
                existing = {column["name"] for column in inspect(engine).get_columns(table)}
                for name, definition in columns.items():
                    if name not in existing:
                        connection.execute(text(f'ALTER TABLE "{table}" ADD COLUMN "{name}" {definition}'))
    return engine, sessionmaker(engine, expire_on_commit=False)

