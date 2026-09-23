import asyncio
import json
import httpx
import pytest
from backend.app.config import Settings
from backend.app.gemini import GeminiGateway, AIUnavailable
from backend.app.main import create_app
from fastapi.testclient import TestClient

def test_real_gateway_request_contract():
    def handle(request):
        assert request.url.host=="generativelanguage.googleapis.com"
        assert request.headers["x-goog-api-key"]=="test-secret"
        assert "test-secret" not in str(request.url)
        body=json.loads(request.content)
        assert body["generationConfig"]["responseFormat"]["text"]["mimeType"]=="application/json"
        assert "systemInstruction" in body
        return httpx.Response(200,json={"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":json.dumps({"message":"Your plan is ready to explore.","scenarios":[]})}]}}]})
    settings=Settings(_env_file=None,gemini_api_key="test-secret")
    result=asyncio.run(GeminiGateway(settings,httpx.MockTransport(handle)).generate({"question":"hello"}))
    assert result.scenarios==[]

@pytest.mark.parametrize("status",[403,404,429,500])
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

