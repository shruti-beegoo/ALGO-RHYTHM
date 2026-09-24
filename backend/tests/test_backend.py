import copy
import pytest
from backend.app.schemas import Plan, Proposal, AIOutput
from backend.app.engine import calculate
from backend.app.scenarios import candidate
from backend.app.gemini import ground_message

def chat(client, access, version=1, **kwargs):
    return client.post("/api/chat",headers=access,json={"message":"What if I reduce living costs?","version":version,"consent":True,"mode":"coach",**kwargs})

def test_create_persists_and_reads_verified_plan(client,access,plan):
    r=client.get("/api/workspace",headers=access)
    assert r.json()["plan"]==plan
    assert r.json()["facts"]["summary"]["capacity"]==18000
    assert client.get("/api/workspace").status_code==401
    assert client.get("/api/workspace",headers={"Authorization":"Bearer wrong"}).status_code==401
    assert "token" not in r.json()

def test_plan_update_is_versioned_and_rejects_stale_writes(client,access,plan):
    plan["profile"]["income"]=60000
    r=client.put("/api/workspace",headers=access,json={"plan":plan,"version":1})
    assert r.json()["version"]==2
    assert r.json()["facts"]["summary"]["capacity"]==23000
    assert client.put("/api/workspace",headers=access,json={"plan":plan,"version":1}).status_code==409
    history=client.get("/api/history",headers=access).json()
    assert [r["version"] for r in history]==[2,1]

def test_goal_changes_are_saved_with_a_specific_history_reason(client, access, plan):
    plan["goals"][0]["name"] = "Japan together"
    saved = client.put("/api/workspace", headers=access, json={
        "plan": plan, "version": 1, "reason": "Goal updated: Japan together"
    })
    assert saved.status_code == 200
    history = client.get("/api/history", headers=access).json()
    assert history[0]["reason"] == "Goal updated: Japan together"

def test_auto_balance_priorities_is_atomic_and_persistent(client, access):
    result = client.post("/api/goals/auto-balance", headers=access, json={"version": 1})
    assert result.status_code == 200
    data = result.json()
    assert data["version"] == 2
    needs = [row["need"] for row in data["facts"]["allocations"]]
    assert needs == sorted(needs)
    assert [goal["priority"] for goal in data["plan"]["goals"]] == [1, 2, 3]
    stored = client.get("/api/workspace", headers=access).json()
    assert stored["plan"] == data["plan"]
    history = client.get("/api/history", headers=access).json()
    assert history[0]["reason"] == "Goal priorities auto-balanced"
    stale = client.post("/api/goals/auto-balance", headers=access, json={"version": 1})
    assert stale.status_code == 409

def test_preview_does_not_save_and_apply_requires_verification(client,access):
    reply=chat(client,access)
    assert reply.status_code==200,reply.text
    assert "Rs 18,000" in reply.json()["content"]
    scenario=reply.json()["scenarios"][0]["id"]
    assert client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1}).status_code==409
    preview=client.post(f"/api/scenarios/{scenario}/verify",headers=access,json={"version":1})
    assert preview.json()["comparison"]["after"]["summary"]["capacity"]==19000
    assert client.get("/api/workspace",headers=access).json()["plan"]["profile"]["living"]==10000
    applied=client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1})
    assert applied.status_code==200,applied.text
    assert applied.json()["plan"]["profile"]["living"]==9000
    assert applied.json()["plan"]["profile"]["wellbeing"]==2500
    assert applied.json()["plan"]["profile"]["reserve"]==4000
    assert applied.json()["version"]==2
    assert client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1}).status_code==409

def test_scenario_owner_and_staleness(client,access,plan):
    scenario=chat(client,access).json()["scenarios"][0]["id"]
    other=client.post("/api/workspaces",json={"plan":plan}).json()["token"]
    assert client.post(f"/api/scenarios/{scenario}/verify",headers={"Authorization":"Bearer "+other},json={"version":1}).status_code==404
    assert client.get("/api/messages",headers={"Authorization":"Bearer "+other}).json()==[]
    client.put("/api/workspace",headers=access,json={"plan":plan,"version":1})
    assert client.post(f"/api/scenarios/{scenario}/verify",headers=access,json={"version":2}).status_code==409

def test_consent_unknown_goal_and_old_context(client,access):
    assert chat(client,access,consent=False).status_code==422
    assert chat(client,access,goal_id="another-users-goal").status_code==422
    assert chat(client,access,version=20).status_code==409

def test_goal_question_sends_verified_focused_goal_context(client, access, app):
    response = chat(client, access, goal_id="car")
    assert response.status_code == 200
    focused = app.state.gateway.context["focused_goal"]
    assert focused["goal"]["id"] == "car"
    assert focused["need"] > 0
    assert focused["gap"] >= 0

def test_conversation_history_and_current_facts(client,access,app):
    chat(client,access)
    chat(client,access,message="Explain my reserve.",mode="chamber")
    ctx=app.state.gateway.context
    assert ctx["verified"]["reserve"]==4000
    assert ctx["mode"]=="chamber"
    assert len(ctx["history"])==2
    assert "token" not in str(ctx)
    assert len(client.get("/api/messages",headers=access).json())==4

def test_clarification_does_not_offer_unconfirmed_scenarios(client,access,app):
    app.state.gateway.output.clarification="Would this be extra income or lower expenses?"
    r=chat(client,access).json()
    assert r["scenarios"]==[]

def test_rate_limit(client,access):
    for _ in range(5):
        assert chat(client,access).status_code==200
    assert chat(client,access).status_code==429

def test_origin_and_host_boundary(client,plan):
    assert client.post("/api/workspaces",json={"plan":plan},headers={"Origin":"https://untrusted.example"}).status_code==403
    assert client.get("/api/health",headers={"Host":"untrusted.example"}).status_code==400

@pytest.mark.parametrize("field,value",[("months",0),("months",1.5),("target",-100),("annualRate",31),("priority",0)])
def test_invalid_goals_rejected(client,plan,field,value):
    plan["goals"][0][field]=value
    assert client.post("/api/workspaces",json={"plan":plan}).status_code==422

def test_duplicate_goals_rejected(client,plan):
    plan["goals"].append(copy.deepcopy(plan["goals"][0]))
    assert client.post("/api/workspaces",json={"plan":plan}).status_code==422

def test_duplicate_goal_priorities_are_rejected(client, plan):
    plan["goals"][1]["priority"] = 2
    assert client.post("/api/workspaces", json={"plan": plan}).status_code == 422

def proposal(change,constraints=None):
    return Proposal.model_validate({"title":"Test","rationale":"Example","changes":[change],"constraints":constraints or []})

def test_deadline_constraint_and_purchase_guard(plan):
    p=Plan.model_validate(plan)
    with pytest.raises(ValueError,match="deadline"):
        candidate(p,proposal({"field":"months","goal_id":"trip","value":25},[{"goal_id":"trip","max_months":20}]))
    with pytest.raises(ValueError,match="balance"):
        candidate(p,proposal({"field":"purchase","goal_id":"trip","value":64000}))
    result=candidate(p,proposal({"field":"purchase","goal_id":"trip","value":5000}))
    assert result.goals[0].saved==58000
    assert result.profile.reserve==4000

def test_model_cannot_mutate_reserve_or_fake_savings():
    for field in ["reserve","wellbeing","saved","delete","sql"]:
        with pytest.raises(ValueError):
            proposal({"field":field,"goal_id":None,"value":0})

def test_numbers_in_model_prose_are_not_authoritative(plan):
    facts=calculate(Plan.model_validate(plan))
    assert "999999" not in ground_message("You can spend Rs 999999.",facts)
    assert "Rs 18,000" in ground_message("Capacity: [[capacity]].",facts)
    assert "missing" not in ground_message("[[missing]]",facts)

def test_invalid_proposal_withheld(client,access,app):
    app.state.gateway.output=AIOutput.model_validate({"message":"Review the verified plan.","scenarios":[{"title":"Invalid","rationale":"Test","changes":[{"field":"purchase","goal_id":"trip","value":999999}]}]})
    response=chat(client,access).json()
    assert response["scenarios"]==[]
    assert response["warnings"]

def test_plan_history_provided_for_causal_explanation(client,access,plan,app):
    plan["profile"]["income"]=60000
    client.put("/api/workspace",headers=access,json={"plan":plan,"version":1})
    chat(client,access,version=2)
    diff=app.state.gateway.context["recent_change"]
    assert diff["before"]["summary"]["capacity"]==18000
    assert diff["after"]["summary"]["capacity"]==23000


def test_relative_changes_are_computed_by_python(plan):
    p=Plan.model_validate(plan)
    result=candidate(p,proposal({"field":"income","goal_id":None,"operation":"add","value":2000}))
    assert result.profile.income==57000
    assert calculate(result)["summary"]["capacity"]==20000
    result=candidate(p,proposal({"field":"living","goal_id":None,"operation":"subtract","value":1000}))
    assert result.profile.living==9000
    with pytest.raises(ValueError):
        candidate(p,proposal({"field":"living","goal_id":None,"operation":"subtract","value":999999}))

def test_applied_scenario_status_survives_reloading_chat(client,access):
    scenario=chat(client,access).json()["scenarios"][0]["id"]
    client.post(f"/api/scenarios/{scenario}/verify",headers=access,json={"version":1})
    client.post(f"/api/scenarios/{scenario}/apply",headers=access,json={"version":1})
    messages=client.get("/api/messages",headers=access).json()
    assert messages[-1]["scenarios"][0]["status"]=="applied"

def test_smartmatch_uses_the_controlled_catalogue(client,access,app):
    r=chat(client,access,mode="smartmatch",goal_id="trip")
    assert r.status_code==200,r.text
    options=r.json()["alternatives"]
    assert len(options)==3
    assert options[0]["price"]==48000
    assert all(p["reserve"]==4000 for p in options)
    assert app.state.gateway.context["controlled_alternatives"]==options

def test_backend_setup_key_is_never_public(client):
    r=client.get("/api/health")
    assert r.json()["aiConfigured"] is True
    assert "test-key-not-real" not in r.text

def test_chat_handles_new_and_removed_goals_in_history(client,access,plan,app):
    added=copy.deepcopy(plan["goals"][0])
    added.update(id="laptop",name="Work laptop",category="Technology",priority=4)
    plan["goals"].append(added)
    assert client.put("/api/workspace",headers=access,json={"plan":plan,"version":1}).status_code==200
    assert chat(client,access,version=2).status_code==200
    changes=app.state.gateway.context["recent_change"]["goals"]
    assert next(g for g in changes if g["id"]=="laptop")["beforeMonthly"]==0
    plan["goals"]=[g for g in plan["goals"] if g["id"]!="trip"]
    client.put("/api/workspace",headers=access,json={"plan":plan,"version":2})
    assert chat(client,access,version=3).status_code==200
    assert next(g for g in app.state.gateway.context["recent_change"]["goals"] if g["id"]=="trip")["removed"] is True

def test_invalid_numeric_types_are_rejected(client,plan):
    plan["profile"]["income"]=True
    assert client.post("/api/workspaces",json={"plan":plan}).status_code==422
