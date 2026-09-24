def test_tools_require_authentication(client):
    assert client.post("/api/tools/capture", json={"text": "Laptop Rs 10,000"}).status_code == 401
    assert client.post("/api/tools/kids/calculate", json={
        "target": 1000, "saved": 100, "weekly_allowance": 100,
        "save_percent": 50, "share_percent": 10,
    }).status_code == 401


def test_capture_extracts_name_and_rupee_price(client, access):
    response = client.post(
        "/api/tools/capture", headers=access,
        json={"text": "Work laptop\nPrice: Rs 38,000\nWarranty optional"},
    )
    assert response.status_code == 200
    assert response.json() == {"name": "Work laptop", "target": 38000.0, "warning": None}


def test_kids_calculation_uses_backend_engine(client, access):
    response = client.post(
        "/api/tools/kids/calculate", headers=access,
        json={"target": 6000, "saved": 1500, "weekly_allowance": 300,
              "save_percent": 60, "share_percent": 10},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["weeklySave"] == 180
    assert result["weeklySpend"] == 90
    assert result["weeklyShare"] == 30
    assert result["progress"] == 25
    assert result["months"] == 6


def test_marketplace_and_receipt_use_saved_workspace(client, access):
    matches = client.get(
        "/api/tools/marketplace/trip?limit=200000&condition=Any", headers=access,
    )
    assert matches.status_code == 200
    assert all(item["category"] == "Travel" for item in matches.json())
    assert all(item["price"] <= 200000 for item in matches.json())
    assert all("allocationGap" in item for item in matches.json())

    receipt = client.get("/api/tools/receipt/trip", headers=access)
    assert receipt.status_code == 200
    assert receipt.json()["filename"].endswith(".txt")
    assert "Japan trip" in receipt.json()["content"]


def test_preview_calculates_without_changing_saved_plan(client, access, plan):
    candidate = {**plan, "profile": {**plan["profile"], "income": 60000}}
    response = client.post("/api/tools/preview", headers=access, json={"plan": candidate})
    assert response.status_code == 200
    assert response.json()["facts"]["summary"]["capacity"] == 23000
    saved = client.get("/api/workspace", headers=access)
    assert saved.json()["plan"]["profile"]["income"] == 55000
