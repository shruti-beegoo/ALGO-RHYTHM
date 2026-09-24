"""Fictional provider contract and sandbox implementation for local demos."""
from datetime import date, timedelta
from typing import Protocol


BANKS = ("Trustline Mock Bank", "Demo Savings Bank", "Demo Commercial Bank")
CATEGORIES = (
    "Food", "Groceries", "Transport", "Housing", "Utilities", "Entertainment",
    "Shopping", "Education", "Health", "Travel", "Savings", "Income", "Other",
)


class BankingProvider(Protocol):
    def connect(self, institution_name: str) -> dict: ...
    def get_accounts(self) -> list[dict]: ...
    def get_balance(self, account: dict) -> float: ...
    def get_transactions(self) -> list[dict]: ...
    def disconnect(self, account: dict) -> None: ...


def categorize_merchant(merchant: str) -> str:
    name = merchant.casefold()
    rules = (
        (("mcdonald", "restaurant", "cafe", "lunch", "dining"), "Food"),
        (("super u", "winner", "grocery", "market"), "Groceries"),
        (("shell", "metro", "bus", "taxi", "transport"), "Transport"),
        (("rent", "landlord", "housing"), "Housing"),
        (("cwa", "electric", "utility", "internet"), "Utilities"),
        (("netflix", "cinema", "entertainment"), "Entertainment"),
        (("salary", "payroll"), "Income"),
        (("savings", "deposit"), "Savings"),
    )
    return next((category for needles, category in rules if any(n in name for n in needles)), "Other")


class MockBankProvider:
    """Returns invented account and transaction data. Never contacts a bank."""
    def connect(self, institution_name: str) -> dict:
        if institution_name not in BANKS:
            raise ValueError("Choose one of the listed sandbox banks.")
        return {"institution_name": institution_name, "account_name": "Everyday Account",
                "mask": "1234", "currency": "MUR", "balance": 78425.50}

    def get_accounts(self) -> list[dict]:
        return [self.connect(institution_name) for institution_name in BANKS]

    def get_balance(self, account: dict) -> float:
        return account["current_balance"]

    def get_transactions(self) -> list[dict]:
        today = date.today()
        examples = [
            ("McDonald's", -450.0, 1, False),
            ("Super U", -2850.0, 2, False),
            ("Shell", -1200.0, 3, False),
            ("Netflix", -450.0, 5, False),
            ("Salary", 45000.0, 6, False),
        ]
        return [{"external_transaction_id": f"demo-{index + 1}",
                 "date": (today - timedelta(days=days)).isoformat(), "amount": amount,
                 "merchant_name": merchant, "category": categorize_merchant(merchant),
                 "pending_status": pending}
                for index, (merchant, amount, days, pending) in enumerate(examples)]

    def disconnect(self, account: dict) -> None:
        return None
