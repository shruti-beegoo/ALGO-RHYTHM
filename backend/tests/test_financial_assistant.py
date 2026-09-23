import pytest
from backend.app.schemas import AIOutput, ExampleCalculation, Plan, Proposal
from backend.app.education import calculate_example
from backend.app.scenarios import candidate


def ask(client, access, **kwargs):
    return client.post("/api/chat", headers=access, json={"message": "Explain interest", "mode": "general", "version": 1, "consent": True, **kwargs})


def test_general_context_excludes_plan_and_personal_history(client, access, app):
    ask(client, access, mode="coach", message="My private salary and goals")
    app.state.gateway.output = AIOutput(message="Interest is the cost of borrowing or a return on savings.")
    assert ask(client, access).status_code == 200
    r = ask(client, access, message="Explain more").json()
    context = app.state.gateway.context
    assert set(context) == {"today", "mode", "question", "history"}
    assert "private salary" not in str(context)
    assert "Japan trip" not in str(context)
    assert len(context["history"]) == 2
    assert "facts" not in r
    assert r["scenarios"] == []
    assert r["mode"] == "general"


def test_general_cannot_create_scenarios_even_if_model_suggests_them(client, access):
    r = ask(client, access).json()
    assert r["scenarios"] == []
    assert client.get("/api/workspace", headers=access).json()["version"] == 1


def test_general_works_without_goals(client, app, plan):
    plan["goals"] = []
    token = client.post("/api/workspaces", json={"plan": plan}).json()["token"]
    app.state.gateway.output = AIOutput(message="A budget helps you choose how to use your income.")
    response = ask(client, {"Authorization": "Bearer " + token})
    assert response.status_code == 200
    assert "budget" in response.json()["content"]


def test_calculated_examples_are_returned_without_plan_facts(client, access, app):
    app.state.gateway.output = AIOutput(message="Here is an illustration using your assumptions.", examples=[
        ExampleCalculation(kind="loan", principal=12000, annual_rate=0, months=12)])
    r = ask(client, access).json()
    assert r["examples"][0]["results"]["Monthly payment"] == 1000
    assert "facts" not in r


@pytest.mark.parametrize("kind,principal,rate,months,monthly,expected", [
    ("loan",12000,0,12,0,1000),
    ("loan",100000,12,12,0,8884.88),
    ("compound",1000,12,12,0,1126.83),
    ("savings",100,0,12,50,700),
    ("savings",0,12,12,100,1268.25),
])
def test_example_math(kind,principal,rate,months,monthly,expected):
    r = calculate_example(ExampleCalculation(kind=kind,principal=principal,annual_rate=rate,months=months,monthly=monthly))
    key = "Monthly payment" if kind == "loan" else "Final balance"
    assert r["results"][key] == expected


def test_new_goal_requires_verify_and_apply(client, access, app):
    app.state.gateway.output = AIOutput.model_validate({"message":"Review this new goal before saving.", "scenarios":[
        {"title":"Laptop goal", "rationale":"Save for the laptop you described.", "new_goals":[
            {"name":"Laptop", "target":30000, "months":12,"category":"Technology"}]}]})
    r = ask(client, access, mode="coach").json()
    scenario = r["scenarios"][0]["id"]
    assert len(client.get("/api/workspace",headers=access).json()["plan"]["goals"]) == 3
    assert client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1}).status_code == 409
    preview = client.post(f"/api/scenarios/{scenario}/verify",headers=access,json={"version":1})
    assert preview.status_code == 200, preview.text
    assert len(preview.json()["comparison"]["after"]["allocations"]) == 4
    saved = client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1})
    assert saved.status_code == 200, saved.text
    goal = saved.json()["plan"]["goals"][-1]
    assert goal["name"] == "Laptop" and goal["saved"] == 0
    assert goal["target"] == 30000 and goal["months"] == 12
    assert client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":2}).status_code == 409


def test_duplicate_goal_and_empty_proposal_are_rejected(plan):
    for raw in [{"title":"Empty","rationale":"No changes"},
                {"title":"Duplicate","rationale":"Duplicate", "new_goals":[{"name":"Japan trip","target":10,"months":1}]}]:
        with pytest.raises(ValueError):
            candidate(Plan.model_validate(plan), Proposal.model_validate(raw))
