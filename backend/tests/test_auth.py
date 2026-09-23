from backend.app.auth import hash_password, verify_password

def signup(client, plan, **changes):
    body = {"name": "Amina", "email": "amina@example.com", "password": "correct-horse", "plan": plan}
    body.update(changes)
    return client.post("/api/signup", json=body)

def test_signup_creates_account_and_workspace(client, plan):
    r = signup(client, plan)
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["user"] == {"name": "Amina", "email": "amina@example.com"}
    assert data["version"] == 1 and data["plan"] == plan
    access = {"Authorization": "Bearer " + data["token"]}
    assert client.get("/api/workspace", headers=access).status_code == 200
    assert client.post("/login", json={"email": "amina@example.com", "password": "correct-horse"}).status_code == 200

def test_login_rotates_token_and_returns_saved_workspace(client, plan):
    created = signup(client, plan).json()
    old_access = {"Authorization": "Bearer " + created["token"]}
    updated = dict(plan)
    updated["profile"] = {**plan["profile"], "income": 60000}
    assert client.put("/api/workspace", headers=old_access, json={"version": 1, "plan": updated}).status_code == 200
    r = client.post("/api/login", json={"email": " AMINA@EXAMPLE.COM ", "password": "correct-horse"})
    assert r.status_code == 200, r.text
    assert r.json()["plan"]["profile"]["income"] == 60000
    assert r.json()["token"] != created["token"]
    assert client.get("/api/workspace", headers=old_access).status_code == 401
    assert client.get("/api/workspace", headers={"Authorization": "Bearer " + r.json()["token"]}).status_code == 200

def test_duplicate_wrong_password_and_unknown_user_errors(client, plan):
    assert signup(client, plan).status_code == 201
    duplicate = signup(client, plan, email="AMINA@example.com")
    assert duplicate.status_code == 409
    wrong = client.post("/api/login", json={"email": "amina@example.com", "password": "wrong"})
    assert wrong.status_code == 401 and "incorrect" in wrong.json()["detail"]
    missing = client.post("/api/login", json={"email": "nobody@example.com", "password": "anything"})
    assert missing.status_code == 404 and "No account" in missing.json()["detail"]

def test_auth_validation_and_password_hashing(client, plan):
    assert signup(client, plan, email="not-email").status_code == 422
    assert signup(client, plan, password="short").status_code == 422
    encoded = hash_password("long-enough")
    assert "long-enough" not in encoded
    assert verify_password("long-enough", encoded)
    assert not verify_password("wrong-value", encoded)
