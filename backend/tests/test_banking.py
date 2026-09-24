import base64
import secrets


def unlock(client, access):
    response = client.post("/api/banking/unlock", headers=access)
    assert response.status_code == 200, response.text


def connect(client, access):
    return client.post("/api/banking/connect", headers=access, json={
        "institution_name": "Trustline Mock Bank", "consent_given": True,
    })


def test_sandbox_consent_sync_categorization_and_budget_summary(client, access, monkeypatch):
    monkeypatch.setenv("BANKING_ENCRYPTION_KEY", base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())
    assert client.get("/api/banking/accounts", headers=access).status_code == 423
    unlock(client, access)
    connected = connect(client, access)
    assert connected.status_code == 201, connected.text
    account = connected.json()
    assert account["mask"] == "1234"
    assert "encrypted_access_token" not in account
    assert "access_token" not in account
    assert account["consent_given"] is True

    synced = client.post(f"/api/banking/sync?account_id={account['id']}", headers=access)
    assert synced.status_code == 200
    rows = client.get("/api/banking/transactions", headers=access).json()
    assert len(rows) == 5
    food = next(row for row in rows if row["merchant_name"] == "McDonald's")
    assert food["category"] == "Food"
    assert client.patch(f"/api/banking/transactions/{food['id']}/category", headers=access,
                        json={"category": "Groceries"}).json()["category"] == "Groceries"
    assert client.patch(f"/api/banking/transactions/{food['id']}/category", headers=access,
                        json={"category": "Not a category"}).status_code == 422

    assert client.put("/api/banking/budgets", headers=access,
                      json={"category": "Groceries", "budget_amount": 5000}).status_code == 200
    summary = client.get("/api/banking/summary", headers=access).json()
    assert summary["income"] == 45000
    assert summary["expenses"] == 4950
    assert summary["disposable"] == 40050
    assert next(row for row in summary["budgets"] if row["category"] == "Groceries")["spent"] == 3300


def test_banking_authorization_lock_disconnect_and_delete(client, access, plan, monkeypatch):
    monkeypatch.setenv("BANKING_ENCRYPTION_KEY", base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())
    unlock(client, access)
    account = connect(client, access).json()
    client.post(f"/api/banking/sync?account_id={account['id']}", headers=access)

    other_token = client.post("/api/workspaces", json={"plan": plan}).json()["token"]
    other = {"Authorization": f"Bearer {other_token}"}
    unlock(client, other)
    assert client.get("/api/banking/transactions", headers=other).json() == []
    assert client.get(f"/api/banking/transactions/{client.get('/api/banking/transactions', headers=access).json()[0]['id']}",
                      headers=other).status_code == 404

    assert client.post("/api/banking/lock", headers=access).status_code == 200
    assert client.get("/api/banking/transactions", headers=access).status_code == 423
    unlock(client, access)
    assert client.post(f"/api/banking/disconnect?account_id={account['id']}", headers=access).json()["status"] == "disconnected"
    assert client.get("/api/banking/transactions", headers=access).json() == []
    assert client.request("DELETE", "/api/banking/data", headers=access,
                          json={"confirm": "DELETE"}).json()["deleted"] is True
    assert client.get("/api/banking/accounts", headers=access).json() == []
