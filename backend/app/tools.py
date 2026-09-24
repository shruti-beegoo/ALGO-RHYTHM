import re

from fastapi import Depends, HTTPException, Query

from .engine import calculate, compare, completion, future_cost, required
from .marketplace import alternatives
from .schemas import CaptureRequest, Goal, KidsCalculationRequest, Plan, PreviewRequest


def register_tools(app, workspace):
    @app.post("/api/tools/preview")
    def preview(body: PreviewRequest, ws=Depends(workspace)):
        current = Plan.model_validate(ws.plan)
        return {"facts": calculate(body.plan), "comparison": compare(current, body.plan)}

    @app.post("/api/tools/capture")
    def capture(body: CaptureRequest, ws=Depends(workspace)):
        lines = [line.strip() for line in body.text.splitlines() if line.strip()]
        name = (lines[0] if lines else "")[:80]
        match = re.search(r"(?:Rs\.?|MUR)\s*([\d,]+(?:\.\d{1,2})?)", body.text, re.I)
        target = float(match.group(1).replace(",", "")) if match else None
        return {
            "name": name,
            "target": target,
            "warning": None if match else "No rupee price was found. Enter the amount manually.",
        }

    @app.post("/api/tools/kids/calculate")
    def kids(body: KidsCalculationRequest, ws=Depends(workspace)):
        weekly_save = body.weekly_allowance * body.save_percent / 100
        weekly_share = body.weekly_allowance * body.share_percent / 100
        weekly_spend = body.weekly_allowance - weekly_save - weekly_share
        goal = Goal(
            id="kids-preview",
            name="KidsMode practice goal",
            category="Other",
            target=body.target,
            saved=body.saved,
            months=12,
            priority=1,
            annualRate=0,
            extras=0,
        )
        months = completion(goal, weekly_save * 52 / 12)
        return {
            "weeklySave": weekly_save,
            "weeklySpend": weekly_spend,
            "weeklyShare": weekly_share,
            "months": months,
            "progress": min(100, body.saved / body.target * 100),
        }

    @app.get("/api/tools/marketplace/{goal_id}")
    def marketplace(
        goal_id: str,
        limit: float = Query(default=1_000_000, ge=0, le=1e9),
        condition: str = Query(default="Any", max_length=30),
        ws=Depends(workspace),
    ):
        plan = Plan.model_validate(ws.plan)
        if goal_id not in {goal.id for goal in plan.goals}:
            raise HTTPException(404, "The selected goal no longer exists.")
        return [
            option for option in alternatives(plan, goal_id)
            if option["price"] <= limit
            and (condition == "Any" or option["condition"] == condition)
        ]

    @app.get("/api/tools/receipt/{goal_id}")
    def receipt(goal_id: str, ws=Depends(workspace)):
        plan = Plan.model_validate(ws.plan)
        goal = next((item for item in plan.goals if item.id == goal_id), None)
        if not goal:
            raise HTTPException(404, "The selected goal no longer exists.")
        row = next(item for item in calculate(plan)["allocations"] if item["goal"]["id"] == goal_id)
        lines = [
            "TRUSTLINE REALITY RECEIPT",
            goal.name,
            f"Sticker price: Rs {goal.target:,.0f}",
            f"True-cost allowance: Rs {goal.extras:,.0f}",
            f"Annual price change: {goal.annualRate:g}%",
            f"Horizon: {goal.months} months",
            f"Future planning target: Rs {future_cost(goal):,.0f}",
            f"Already saved: Rs {goal.saved:,.0f}",
            f"Required monthly contribution: Rs {required(goal):,.0f}",
            f"Priority-based allocation: Rs {row['amount']:,.0f}",
            f"Protected monthly reserve: Rs {plan.profile.reserve:,.0f}",
            "No investment return assumed. This is a planning scenario, not a forecast.",
        ]
        safe_name = re.sub(r"[^a-zA-Z0-9_-]+", "-", goal.name).strip("-").lower() or "goal"
        return {"filename": f"trustline-{safe_name}-receipt.txt", "content": "\n".join(lines)}
