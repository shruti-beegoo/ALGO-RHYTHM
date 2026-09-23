import asyncio
import json
import httpx
import pytest
from backend.app.config import Settings
from backend.app.gemini import GeminiGateway, AIUnavailable, SYSTEM
from backend.app.main import create_app
from fastapi.testclient import TestClient

def test_real_gateway_request_contract():
    def handle(request):
        assert request.url.host=="generativelanguage.googleapis.com"
        assert request.headers["x-goog-api-key"]=="test-secret"
        assert "test-secret" not in str(request.url)
        body=json.loads(request.content)
        assert body["generationConfig"]["responseFormat"]["text"]["mimeType"]=="APPLICATION_JSON"
        assert "schema" in body["generationConfig"]["responseFormat"]["text"]
        assert "systemInstruction" in body
        return httpx.Response(200,json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":json.dumps({"message":"Your plan is ready to explore.","scenarios":[]})}]}}]})
    settings=Settings(_env_file=None,gemini_api_key="test-secret")
    result=asyncio.run(GeminiGateway(settings,httpx.MockTransport(handle)).generate({"question":"hello"}))
    assert result.scenarios==[]

def test_goal_coach_timeout_and_focused_answer_contract():
    settings = Settings(_env_file=None, gemini_api_key="test-secret")
    assert settings.ai_timeout == 90
    assert "When goal_id is present, focus first on that goal" in SYSTEM
    assert "ask exactly one short clarification" in SYSTEM

@pytest.mark.parametrize("status",[400,403,404,429,500])
def test_provider_errors_do_not_leak_provider_body(status):
    settings=Settings(_env_file=None,gemini_api_key="test-secret")
    with pytest.raises(AIUnavailable) as exc:
        asyncio.run(GeminiGateway(settings,httpx.MockTransport(lambda request:httpx.Response(status,text="PRIVATE PROVIDER DATA test-secret"))).generate({}))
    assert "test-secret" not in str(exc.value)
    assert "PRIVATE" not in str(exc.value)

def test_bad_json_and_truncation_rejected():
    for candidate in [{"finishReason":"STOP","content":{"parts":[{"text":"not JSON"}]}},
                      {"finishReason":"MAX_TOKENS","content":{"parts":[{"text":"{}"}]}}]:
        settings=Settings(_env_file=None,gemini_api_key="test-secret")
        with pytest.raises(AIUnavailable):
            asyncio.run(GeminiGateway(settings,httpx.MockTransport(lambda request:httpx.Response(200,json={"candidates":[candidate]}))).generate({}))

def test_missing_key_is_explicit_and_does_not_fabricate_ai(tmp_path,plan):
    app=create_app(Settings(_env_file=None,database_url="sqlite:///"+(tmp_path/"missing.db").as_posix(),gemini_api_key=""))
    with TestClient(app) as client:
        token=client.post("/api/workspaces",json={"plan":plan}).json()["token"]
        r=client.post("/api/chat",headers={"Authorization":"Bearer "+token},json={"message":"hello","version":1,"consent":True})
        assert r.status_code==503
        assert "GEMINI_API_KEY" in r.json()["detail"]
        assert client.get("/api/health").json()["aiConfigured"] is False



def test_provider_schema_is_inlined_and_local_validation_stays_strict():
    from backend.app.gemini import provider_schema
    from backend.app.schemas import AIOutput
    from pydantic import ValidationError
    schema = provider_schema()
    encoded = json.dumps(schema)
    assert "$ref" not in encoded
    assert "$defs" not in encoded
    assert "additionalProperties" not in encoded
    assert schema["properties"]["scenarios"]["items"]["type"] == "object"
    with pytest.raises(ValidationError):
        AIOutput.model_validate({"message": "x" * 2501, "scenarios": []})
    with pytest.raises(ValidationError):
        AIOutput.model_validate({"message": "Hello", "untrusted_action": "apply"})


def test_general_uses_separate_instructions():
    def handle(request):
        body = json.loads(request.content)
        prompt = body["systemInstruction"]["parts"][0]["text"]
        assert "financial education assistant" in prompt
        assert "[[capacity]]" not in prompt
        schema = body["generationConfig"]["responseFormat"]["text"]["schema"]
        assert "examples" in schema["required"]
        return httpx.Response(200, json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":json.dumps({"message":"A budget is a spending plan.","clarification":None,"scenarios":[],"examples":[]})}]}}]})
    result = asyncio.run(GeminiGateway(Settings(_env_file=None, gemini_api_key="test"), httpx.MockTransport(handle)).generate({"mode":"general"}))
    assert result.message == "A budget is a spending plan."


@pytest.mark.parametrize("status,expected_calls", [(503,2),(500,2),(429,1),(400,1),(403,1)])
def test_only_transient_errors_are_retried(status, expected_calls):
    calls = []
    def handle(request):
        calls.append(request)
        if len(calls) == 1:
            return httpx.Response(status, json={"error":{"message":"private"}})
        return httpx.Response(200,json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":json.dumps({"message":"A budget guides your spending.","examples":[],"clarification":None})}]}}]})
    gateway = GeminiGateway(Settings(_env_file=None,gemini_api_key="test"),httpx.MockTransport(handle))
    if expected_calls == 2:
        assert asyncio.run(gateway.generate({"mode":"general"})).message.startswith("A budget")
    else:
        with pytest.raises(AIUnavailable):
            asyncio.run(gateway.generate({"mode":"general"}))
    assert len(calls) == expected_calls


def test_repeated_service_failure_stops_after_two_requests():
    calls = []
    def handle(request):
        calls.append(request)
        return httpx.Response(503)
    with pytest.raises(AIUnavailable, match="temporarily unavailable"):
        asyncio.run(GeminiGateway(Settings(_env_file=None,gemini_api_key="test"),httpx.MockTransport(handle)).generate({"mode":"general"}))
    assert len(calls) == 2


def test_general_schema_excludes_plan_mutations():
    from backend.app.gemini import provider_schema
    schema = provider_schema(general=True)
    assert set(schema["properties"]) == {"message", "clarification", "examples"}
    assert "new_goals" not in json.dumps(schema)
