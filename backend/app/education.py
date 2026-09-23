"""Deterministic illustrative calculations; no account data or market-rate feeds."""
from .schemas import ExampleCalculation


def calculate_example(example: ExampleCalculation):
    p, n, monthly = example.principal, example.months, example.monthly
    rate = example.annual_rate / 1200
    factor = (1 + rate) ** n
    if example.kind == "loan":
        payment = p / n if rate == 0 else p * rate / (1 - (1 + rate) ** -n)
        results = {"Monthly payment": round(payment, 2), "Total repaid": round(payment * n, 2),
                   "Interest paid": round(payment * n - p, 2)}
        assumption = "Fixed nominal annual rate, monthly repayments, no fees or insurance. Not a lender quote."
    else:
        contributions = monthly if example.kind == "savings" else 0
        future = p * factor + contributions * (n if rate == 0 else (factor - 1) / rate)
        paid = p + contributions * n
        results = {"Final balance": round(future, 2), "Total contributed": round(paid, 2),
                   "Interest earned": round(future - paid, 2)}
        assumption = "Fixed nominal annual rate compounded monthly; savings deposits at month end. No fees, tax or inflation; returns are not guaranteed."
    return {"kind": example.kind, "inputs": example.model_dump(), "results": results,
            "assumption": assumption, "label": "Illustration calculated by Python"}
