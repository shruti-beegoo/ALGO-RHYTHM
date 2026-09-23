import hashlib
import hmac
import secrets
from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import User, Workspace, Snapshot, digest
from .schemas import SignupRequest, LoginRequest

ITERATIONS = 310_000

def normalize_email(email: str) -> str:
    return email.strip().casefold()

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    value = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${value.hex()}"

def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, rounds, salt, expected = encoded.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(rounds))
        return hmac.compare_digest(actual.hex(), expected)
    except (ValueError, TypeError):
        return False

def register_auth(app, db, state):
    @app.post("/signup", status_code=201, include_in_schema=False)
    @app.post("/api/signup", status_code=201)
    def signup(body: SignupRequest, session: Session = Depends(db)):
        email = normalize_email(body.email)
        if session.scalar(select(User.id).where(User.email == email)):
            raise HTTPException(409, "An account already exists for this email address.")
        token = secrets.token_urlsafe(32)
        ws = Workspace(token_hash=digest(token), plan=body.plan.model_dump())
        session.add(ws)
        session.flush()
        user = User(email=email, name=body.name.strip(), password_hash=hash_password(body.password), workspace_id=ws.id)
        session.add_all([user, Snapshot(workspace_id=ws.id, version=1, plan=ws.plan, reason="Account created")])
        try:
            session.commit()
        except IntegrityError:
            session.rollback()
            raise HTTPException(409, "An account already exists for this email address.") from None
        return {"token": token, "user": {"name": user.name, "email": user.email}, **state(ws)}

    @app.post("/login", include_in_schema=False)
    @app.post("/api/login")
    def login(body: LoginRequest, session: Session = Depends(db)):
        email = normalize_email(body.email)
        user = session.scalar(select(User).where(User.email == email))
        if user is None:
            raise HTTPException(404, "No account was found for this email address.")
        if not verify_password(body.password, user.password_hash):
            raise HTTPException(401, "The password is incorrect.")
        ws = session.get(Workspace, user.workspace_id)
        if ws is None:
            raise HTTPException(409, "This account has no workspace. Create a new account or contact support.")
        token = secrets.token_urlsafe(32)
        ws.token_hash = digest(token)
        session.commit()
        return {"token": token, "user": {"name": user.name, "email": user.email}, **state(ws)}
