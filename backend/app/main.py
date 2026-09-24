import secrets
import os
from contextlib import asynccontextmanager
from typing import Annotated
from fastapi import FastAPI, Depends, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import select, update as sql_update
from sqlalchemy.orm import Session
from .config import Settings
from .database import (database, Workspace, Snapshot, digest, BankAccount,
                       Transaction, BankingBudget, BankingSecurityEvent)
from .schemas import Plan, PlanWrite, WorkspaceCreate, VersionRequest
from .engine import calculate, required

def create_app(settings=None, gateway=None):
    settings = settings or Settings()
    if settings.banking_encryption_key:
        os.environ.setdefault("BANKING_ENCRYPTION_KEY", settings.banking_encryption_key)
    engine, sessions = database(settings.database_url)

    @asynccontextmanager
    async def lifespan(app):
        yield
        engine.dispose()

    app = FastAPI(title="Trustline local API", version="0.2.0", lifespan=lifespan)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])
    app.state.settings = settings
    app.state.sessions = sessions
    app.state.gateway = gateway

    @app.middleware("http")
    async def local_boundary(request: Request, call_next):
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            origin = request.headers.get("origin", "")
            if origin and origin not in {"http://localhost:5173", "http://127.0.0.1:5173",
                                          "http://localhost:8000", "http://127.0.0.1:8000"}:
                return JSONResponse({"detail": "This local API only accepts same-device app requests."}, status_code=403)
            body = await request.body()
            if len(body) > 131072:
                return JSONResponse({"detail": "Request is too large."}, status_code=413)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    def db():
        with sessions() as session:
            yield session

    def workspace(authorization: Annotated[str | None, Header()] = None, session: Session = Depends(db)):
        if not authorization or not authorization.startswith("Bearer ") or len(authorization) > 200:
            raise HTTPException(401, "Open or reconnect your local workspace.")
        ws = session.scalar(select(Workspace).where(Workspace.token_hash == digest(authorization[7:])))
        if not ws:
            raise HTTPException(401, "Workspace access expired. Reconnect your workspace.")
        return ws

    @app.get("/api/health")
    def health():
        return {"status": "ok", "provider": "gemini", "model": settings.gemini_model,
                "aiConfigured": bool(settings.gemini_api_key), "database": engine.dialect.name}

    @app.post("/api/workspaces", status_code=201)
    def create(body: WorkspaceCreate, session: Session = Depends(db)):
        token = secrets.token_urlsafe(32)
        ws = Workspace(token_hash=digest(token), plan=body.plan.model_dump())
        session.add(ws)
        session.flush()
        session.add(Snapshot(workspace_id=ws.id, version=1, plan=ws.plan, reason="Workspace created"))
        session.commit()
        return {"token": token, **state(ws)}

    @app.get("/api/workspace")
    def read(ws=Depends(workspace)):
        return state(ws)

    @app.put("/api/workspace")
    def write(body: PlanWrite, ws=Depends(workspace), session: Session = Depends(db)):
        commit_plan(session, ws, body.version, body.plan, body.reason)
        return state(ws)

    @app.post("/api/goals/auto-balance")
    def auto_balance(body: VersionRequest, ws=Depends(workspace), session: Session = Depends(db)):
        plan = Plan.model_validate(ws.plan)
        ordered = sorted(plan.goals, key=lambda goal: (required(goal), goal.months, goal.priority))
        balanced = plan.model_copy(update={
            "goals": [goal.model_copy(update={"priority": index + 1})
                      for index, goal in enumerate(ordered)]
        })
        commit_plan(session, ws, body.version, balanced, "Goal priorities auto-balanced")
        return state(ws)

    @app.post("/api/calculate")
    def compute(body: Plan, ws=Depends(workspace)):
        return calculate(body)

    @app.get("/api/history")
    def history(ws=Depends(workspace), session: Session = Depends(db)):
        snapshots = session.scalars(select(Snapshot).where(Snapshot.workspace_id == ws.id)
                                    .order_by(Snapshot.version.desc()).limit(20)).all()
        return [{"version": s.version, "reason": s.reason, "createdAt": s.created_at,
                 "summary": calculate(Plan.model_validate(s.plan))["summary"]} for s in snapshots]

    from .auth import register_auth
    register_auth(app, db, state)

    # AI routes are registered separately to keep calculations independent.
    from .chat import register_chat
    register_chat(app, db, workspace)
    from .banking import register_banking
    register_banking(app, db, workspace)
    return app

def state(ws):
    return {"plan": ws.plan, "version": ws.version, "facts": calculate(Plan.model_validate(ws.plan))}

def commit_plan(session, ws, expected, plan, reason):
    if ws.version != expected:
        raise HTTPException(409, "Your plan changed. Refresh and create a new preview.")
    next_version = expected + 1
    result = session.execute(sql_update(Workspace).where(Workspace.id == ws.id, Workspace.version == expected)
                             .values(plan=plan.model_dump(), version=next_version).execution_options(synchronize_session=False))
    if result.rowcount != 1:
        session.rollback()
        raise HTTPException(409, "Your plan changed in another request. Refresh before continuing.")
    session.add(Snapshot(workspace_id=ws.id, version=next_version, plan=plan.model_dump(), reason=reason[:200]))
    session.commit()
    session.refresh(ws)

# Use uvicorn backend.app.main:create_app --factory from the project root.

