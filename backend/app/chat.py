from datetime import date
import time
import threading
from collections import defaultdict, deque
from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from .database import Message, Snapshot, Scenario
from .schemas import Plan, ChatRequest
from .engine import calculate, compare
from .education import calculate_example
from .gemini import GeminiGateway, AIUnavailable, ground_message

def register_chat(app, db, workspace):
    gateway = app.state.gateway or GeminiGateway(app.state.settings)
    limits = defaultdict(deque)
    lock = threading.Lock()

    def limit(key):
        with lock:
            now = time.monotonic()
            # Bound the process-local limiter even if clients create many workspaces.
            for old_key in list(limits):
                if not limits[old_key] or limits[old_key][-1] < now - 60:
                    del limits[old_key]
            q = limits[key]
            while q and q[0] < now - 60:
                q.popleft()
            if len(q) >= app.state.settings.chat_per_minute:
                raise HTTPException(429, "Please wait a minute before sending another question.")
            q.append(now)

    @app.get("/api/messages")
    def messages(ws=Depends(workspace), session: Session = Depends(db)):
        rows = session.scalars(select(Message).where(Message.workspace_id == ws.id)
                               .order_by(Message.created_at.desc(), Message.id.desc()).limit(40)).all()
        result = []
        for r in reversed(rows):
            payload = dict(r.payload)
            if "scenarios" in payload:
                from .scenarios import scenario_view
                payload["scenarios"] = [scenario_view(row) for item in payload["scenarios"]
                    if (row := session.get(Scenario, item["id"])) is not None and row.workspace_id == ws.id]
            result.append({"id": r.id, "role": r.role, "content": r.content, "version": r.version,
                           "createdAt": r.created_at, **payload})
        return result

    @app.post("/api/chat")
    async def chat(body: ChatRequest, ws=Depends(workspace), session: Session = Depends(db)):
        if not body.consent:
            raise HTTPException(422, "Confirm sharing this conversation with Google Gemini before sending.")
        if body.version != ws.version:
            raise HTTPException(409, "Your plan changed. Refresh before asking about this version.")
        plan = Plan.model_validate(ws.plan)
        if body.goal_id and body.goal_id not in {g.id for g in plan.goals}:
            raise HTTPException(422, "The selected goal no longer exists.")
        limit(ws.id)
        general = body.mode == "general"
        facts = None if general else calculate(plan)
        recent = session.scalars(select(Message).where(Message.workspace_id == ws.id)
                                 .order_by(Message.created_at.desc(), Message.id.desc()).limit(12)).all()
        previous = session.scalar(select(Snapshot).where(Snapshot.workspace_id == ws.id, Snapshot.version < ws.version)
                                  .order_by(Snapshot.version.desc()).limit(1))
        from .marketplace import alternatives
        options = alternatives(plan, body.goal_id) if body.mode == "smartmatch" else []
        context = {"today": date.today().isoformat(), "plan": plan.model_dump(), "verified": facts, "goal_id": body.goal_id, "mode": body.mode,
                   "question": body.message, "controlled_alternatives": options, "history": [{"role": r.role, "text": r.content, "plan_version": r.version}
                                                        for r in reversed(recent)],
                   "recent_change": compare(Plan.model_validate(previous.plan), plan) if previous else None}
        if body.goal_id:
            focused = next(row for row in facts["allocations"] if row["goal"]["id"] == body.goal_id)
            context["focused_goal"] = focused
        if general:
            # Never forward saved figures, goals, snapshots, catalogue, or personal chat.
            context = {"today": date.today().isoformat(), "mode": "general", "question": body.message,
                       "history": [{"role": r.role, "text": r.content} for r in reversed(recent)
                                   if r.payload.get("mode") == "general"]}
        else:
            context["history"] = [item for item, row in zip(context["history"], reversed(recent))
                                  if row.payload.get("mode") != "general"]
        # Each personal request uses server facts, never client-provided figures.
        try:
            output = await gateway.generate(context)
        except AIUnavailable as exc:
            raise HTTPException(exc.status, str(exc)) from None
        session.refresh(ws)
        if body.version != ws.version:
            raise HTTPException(409, "Your plan changed while the coach was responding. Ask again with the current version.")
        text = ground_message(output.message, facts)
        if output.clarification:
            text += "\n\n" + ground_message(output.clarification, facts)
        proposals = []
        warnings = []
        if not output.clarification and not general:
            from .scenarios import validate_proposal, scenario_view
            for proposal in output.scenarios:
                try:
                    validate_proposal(plan, proposal)
                except ValueError as exc:
                    warnings.append(str(exc))
                    continue
                row = Scenario(workspace_id=ws.id, base_version=ws.version, proposal=proposal.model_dump())
                session.add(row)
                session.flush()
                proposals.append(scenario_view(row))
        examples = [calculate_example(item) for item in output.examples] if not output.clarification else []
        payload = {"provider": "gemini", "mode": body.mode, "scenarios": proposals,
                   "warnings": warnings, "alternatives": options, "examples": examples}
        if facts is not None:
            payload["facts"] = facts
        user = Message(workspace_id=ws.id, role="user", content=body.message, version=ws.version, payload={"mode": body.mode})
        assistant = Message(workspace_id=ws.id, role="assistant", content=text, version=ws.version, payload=payload)
        session.add_all([user, assistant])
        session.commit()
        return {"id": assistant.id, "role": "assistant", "content": text, "version": ws.version,
                "createdAt": assistant.created_at, **payload}

    from .scenarios import register_scenarios
    register_scenarios(app, db, workspace)

