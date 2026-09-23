from fastapi import Depends, HTTPException
from uuid import uuid5, NAMESPACE_URL
from sqlalchemy.orm import Session
from .schemas import Plan, Proposal, VersionRequest
from .database import Scenario
from .engine import compare

def validate_proposal(plan: Plan, proposal: Proposal):
    if not proposal.changes and not proposal.new_goals:
        raise ValueError("A proposal must contain a change or a new goal.")
    if len(plan.goals) + len(proposal.new_goals) > 30:
        raise ValueError("Your plan supports at most thirty goals.")
    names = {g.name.casefold() for g in plan.goals}
    for goal in proposal.new_goals:
        if goal.name.casefold() in names:
            raise ValueError("A goal with this name already exists. Choose another name.")
        names.add(goal.name.casefold())
    goals = {g.id: g for g in plan.goals}
    seen = set()
    for constraint in proposal.constraints:
        if constraint.goal_id not in goals:
            raise ValueError("A proposed deadline constraint references an unknown goal.")
    for change in proposal.changes:
        key = (change.goal_id, change.field)
        if key in seen:
            raise ValueError("A scenario contains duplicate changes to the same field.")
        seen.add(key)
        if change.field in ("income", "living", "commitments", "mobility"):
            if change.goal_id is not None:
                raise ValueError("A profile change cannot reference a goal.")
        else:
            if change.goal_id not in goals:
                raise ValueError("A proposed change references an unknown goal.")
            if change.field == "purchase" and change.value > goals[change.goal_id].saved:
                raise ValueError("A purchase cannot exceed the selected goal's saved balance.")
            if change.field == "purchase" and change.operation != "set":
                raise ValueError("A purchase must specify a single withdrawal amount.")
            if change.field == "target" and change.operation == "set" and change.value <= 0:
                raise ValueError("A goal target must remain positive.")
            if change.field in ("months", "priority") and (not change.value.is_integer() or (change.operation == "set" and change.value < 1)):
                raise ValueError("Deadlines and priorities must use whole positive numbers.")

def change_value(current, change):
    if change.operation == "add":
        return current + change.value
    if change.operation == "subtract":
        return current - change.value
    return change.value

def candidate(plan: Plan, proposal: Proposal):
    validate_proposal(plan, proposal)
    raw = plan.model_dump()
    goals = {g["id"]: g for g in raw["goals"]}
    for change in proposal.changes:
        if change.goal_id is None:
            raw["profile"][change.field] = change_value(raw["profile"][change.field], change)
        else:
            g = goals[change.goal_id]
            if change.field == "purchase":
                g["saved"] -= change.value
            else:
                value = change_value(g[change.field], change)
                g[change.field] = int(value) if change.field in ("months", "priority") else value
    for goal in proposal.new_goals:
        raw["goals"].append({**goal.model_dump(),
            "id": "chat-" + str(uuid5(NAMESPACE_URL, goal.name.casefold())),
            "saved": 0, "priority": min(30, max((g.priority for g in plan.goals), default=0) + 1),
            "annualRate": 0, "extras": 0})
    try:
        result = Plan.model_validate(raw)
    except ValueError:
        raise ValueError("The proposed values are outside the supported planning range.") from None
    if result.profile.reserve != plan.profile.reserve or result.profile.wellbeing != plan.profile.wellbeing:
        raise ValueError("The protected reserve and wellbeing budget cannot be changed by the coach.")
    for constraint in proposal.constraints:
        if goals[constraint.goal_id]["months"] > constraint.max_months:
            raise ValueError("This scenario violates a confirmed deadline constraint.")
    return result

def scenario_view(row):
    return {"id": row.id, "baseVersion": row.base_version, "status": row.status, **row.proposal}

def register_scenarios(app, db, workspace):
    def owned(session, ws, scenario_id):
        row = session.get(Scenario, scenario_id)
        if row is None or row.workspace_id != ws.id:
            raise HTTPException(404, "Scenario not found.")
        return row

    def checked(row, ws, version):
        if row.base_version != ws.version or version != ws.version or row.status == "applied":
            raise HTTPException(409, "This scenario is stale or already applied. Ask for a new preview.")
        try:
            return candidate(Plan.model_validate(ws.plan), Proposal.model_validate(row.proposal))
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from None

    @app.post("/api/scenarios/{scenario_id}/verify")
    def verify(scenario_id: str, body: VersionRequest, ws=Depends(workspace), session: Session = Depends(db)):
        row = owned(session, ws, scenario_id)
        after = checked(row, ws, body.version)
        comparison = compare(Plan.model_validate(ws.plan), after)
        row.status = "verified"
        session.commit()
        return {**scenario_view(row), "comparison": comparison,
                "feasible": comparison["after"]["summary"]["shortfall"] < 0.01}

    @app.post("/api/scenarios/{scenario_id}/apply")
    def apply(scenario_id: str, body: VersionRequest, ws=Depends(workspace), session: Session = Depends(db)):
        from .main import commit_plan, state
        row = owned(session, ws, scenario_id)
        if row.status != "verified":
            raise HTTPException(409, "Review and verify this scenario before applying it.")
        after = checked(row, ws, body.version)
        row.status = "applied"
        commit_plan(session, ws, body.version, after, "Coach scenario: " + row.proposal["title"])
        return state(ws)

