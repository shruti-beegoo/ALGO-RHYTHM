import json
from pathlib import Path
from .engine import calculate, future_cost, required
from .schemas import Plan

CATALOGUE = json.loads((Path(__file__).resolve().parents[2] / "shared" / "catalogue.json").read_text(encoding="utf-8-sig"))

def alternatives(plan: Plan, goal_id: str | None):
    goal = next((g for g in plan.goals if g.id == goal_id), None)
    if not goal:
        return []
    options = []
    for product in CATALOGUE:
        if product["category"] != goal.category:
            continue
        changed = goal.model_copy(update={"target": product["price"], "extras": product["extras"]})
        candidate = plan.model_copy(update={"goals": [changed if g.id == goal.id else g for g in plan.goals]})
        facts = calculate(candidate)
        allocation = next(row for row in facts["allocations"] if row["goal"]["id"] == goal.id)
        options.append({**product, "monthlyRequired": required(changed), "futureTarget": future_cost(changed),
                        "planShortfall": facts["summary"]["shortfall"], "reserve": facts["reserve"],
                        "allocationGap": allocation["gap"],
                        "monthlyChange": required(changed) - required(goal)})
    return sorted(options, key=lambda p: p["monthlyRequired"])

