"""Authoritative financial calculations. No model is involved in arithmetic."""
from .schemas import Plan, Goal

def expenses(p):
    return p.living + p.commitments + p.mobility + p.wellbeing

def capacity(p):
    return max(0, p.income - expenses(p) - p.reserve)

def future_cost(g: Goal, months=None):
    return (g.target + g.extras) * (1 + g.annualRate / 100) ** ((g.months if months is None else months) / 12)

def required(g):
    return max(0, future_cost(g) - g.saved) / g.months

def completion(g, monthly, earliest_month=0):
    if g.saved >= future_cost(g, earliest_month):
        return earliest_month
    if monthly <= 0:
        return None
    for month in range(max(1, earliest_month), 601):
        if g.saved + monthly * month >= future_cost(g, month):
            return month
    return None

def calculate(plan: Plan):
    remaining = capacity(plan.profile)
    rows = []
    for g in sorted(plan.goals, key=lambda x: x.priority):
        need = required(g)
        amount = min(remaining, need)
        remaining -= amount
        rows.append({"goal": g.model_dump(), "need": need, "amount": amount,
                     "gap": max(0, need - amount), "eta": completion(g, amount),
                     "futureCost": future_cost(g), "progress": min(100, g.saved / future_cost(g) * 100)})
    total = sum(required(g) for g in plan.goals)
    return {"summary": {"capacity": capacity(plan.profile), "required": total,
                        "shortfall": max(0, total - capacity(plan.profile)),
                        "saved": sum(g.saved for g in plan.goals)},
            "expenses": expenses(plan.profile), "reserve": plan.profile.reserve, "allocations": rows}

def compare(before: Plan, after: Plan):
    a, b = calculate(before), calculate(after)
    original = {r["goal"]["id"]: r for r in a["allocations"]}
    affected = []
    for r in b["allocations"]:
        old = original.get(r["goal"]["id"], {"amount": 0, "need": 0, "eta": None})
        affected.append({"id": r["goal"]["id"], "name": r["goal"]["name"],
                         "beforeMonthly": old["amount"], "afterMonthly": r["amount"],
                         "beforeEta": old["eta"], "afterEta": r["eta"],
                         "beforeRequired": old["need"], "afterRequired": r["need"]})
    current_ids = {r["goal"]["id"] for r in b["allocations"]}
    for goal_id, old in original.items():
        if goal_id not in current_ids:
            affected.append({"id": goal_id, "name": old["goal"]["name"],
                             "beforeMonthly": old["amount"], "afterMonthly": 0,
                             "beforeEta": old["eta"], "afterEta": None,
                             "beforeRequired": old["need"], "afterRequired": 0, "removed": True})
    return {"before": a, "after": b, "goals": affected}

