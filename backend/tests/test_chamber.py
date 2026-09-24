import asyncio
import json
from types import SimpleNamespace

import httpx

from backend.app.config import Settings
from backend.app.chamber_schemas import AgentFinding, ChamberAnalysis, ChamberSynthesis, ChamberVerdict
from backend.app.services import chamber as chamber_service
from backend.app.services.chamber import GeminiChamberClient, run_combined_chamber, run_orchestrator, run_sub_agent


class FakeGeminiClient:
    def __init__(self):
        self.calls = []

    async def parse(self, system_prompt, data, response_model):
        self.calls.append((system_prompt, data, response_model))
        if response_model is AgentFinding:
            return AgentFinding(
                category="temporary",
                finding_summary="This category is within the supplied monthly profile. Review it alongside your priorities before changing it.",
                requires_attention=False,
                suggested_action="Compare the total with next month's figure.",
            )
        verdict = ChamberVerdict(
            monthly_summary="Your categories leave some room for your goals.",
            trade_off_explanation="A small living-cost change could preserve wellbeing while reducing the supplied goal gap.",
            suggested_whatif_scenario="SIMULATE THIS: Reduce daily living by Rs 500 for one month.",
        )
        if response_model is ChamberSynthesis:
            findings = [
                AgentFinding(
                    category=name,
                    finding_summary="The supplied total is ready for a balanced review.",
                    requires_attention=False,
                    suggested_action="Compare this category next month.",
                )
                for name in ("Daily living", "Commitments", "Mobility", "Wellbeing & entertainment")
            ]
            return ChamberSynthesis(findings=findings, verdict=verdict)
        return verdict


def test_gemini_chamber_request_uses_structured_schema_and_backend_key():
    def handle(request):
        assert request.headers["x-goog-api-key"] == "test-key"
        body = json.loads(request.content)
        schema = body["generationConfig"]["responseFormat"]["text"]["schema"]
        assert set(schema["properties"]) == {
            "category", "finding_summary", "requires_attention", "suggested_action"
        }
        payload = {
            "category": "Daily living",
            "finding_summary": "This total is part of the supplied profile. Review it without judgement.",
            "requires_attention": False,
            "suggested_action": "Compare it next month.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key", chamber_request_spacing=0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            client = GeminiChamberClient(settings, http_client)
            return await client.parse("Analyse safely.", {"monthly_total": 1000}, AgentFinding)

    assert asyncio.run(request()).category == "Daily living"


def test_gemini_chamber_retries_brief_provider_failure():
    calls = []

    def handle(request):
        calls.append(request)
        if len(calls) < 3:
            return httpx.Response(503)
        payload = {
            "category": "Mobility",
            "finding_summary": "The supplied total is available for review. No transaction trend is assumed.",
            "requires_attention": False,
            "suggested_action": "Compare this category next month.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key", chamber_request_spacing=0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            return await GeminiChamberClient(settings, http_client).parse(
                "Analyse safely.", {"monthly_total": 4500}, AgentFinding
            )

    assert asyncio.run(request()).category == "Mobility"
    assert len(calls) == 3


def test_gemini_chamber_honors_quota_retry_window():
    calls = []

    def handle(request):
        calls.append(request)
        if len(calls) == 1:
            return httpx.Response(429, json={"error": {"details": [
                {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "0s"}
            ]}})
        payload = {
            "category": "Daily living",
            "finding_summary": "The supplied total is ready for review.",
            "requires_attention": False,
            "suggested_action": "Compare the category next month.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key", chamber_request_spacing=0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            return await GeminiChamberClient(settings, http_client).parse(
                "Analyse safely.", {"monthly_total": 10000}, AgentFinding
            )

    assert asyncio.run(request()).category == "Daily living"
    assert len(calls) == 2


def test_gemini_chamber_uses_flash_lite_when_daily_model_quota_is_exhausted():
    models = []

    def handle(request):
        models.append(request.url.path)
        if "gemini-3.5-flash-lite" not in request.url.path:
            return httpx.Response(429, json={"error": {"details": [{
                "@type": "type.googleapis.com/google.rpc.QuotaFailure",
                "violations": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}],
            }]}})
        payload = {
            "category": "Mobility",
            "finding_summary": "The supplied total is ready for review.",
            "requires_attention": False,
            "suggested_action": "Compare this category next month.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key")
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            return await GeminiChamberClient(settings, http_client).parse(
                "Analyse safely.", {"monthly_total": 4500}, AgentFinding
            )

    assert asyncio.run(request()).category == "Mobility"
    assert "gemini-3.5-flash" in models[0]
    assert "gemini-3.5-flash-lite" in models[1]


def test_gemini_chamber_retries_truncated_structured_response_with_more_tokens():
    output_limits = []

    def handle(request):
        body = json.loads(request.content)
        output_limits.append(body["generationConfig"]["maxOutputTokens"])
        if len(output_limits) == 1:
            return httpx.Response(200, json={"candidates": [{
                "finishReason": "MAX_TOKENS", "content": {"parts": [{"text": "{"}]}
            }]})
        payload = {
            "category": "Commitments",
            "finding_summary": "The supplied total can be reviewed safely. No missing bill is assumed.",
            "requires_attention": False,
            "suggested_action": "Review upcoming renewals.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key", chamber_request_spacing=0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            return await GeminiChamberClient(settings, http_client).parse(
                "Analyse safely.", {"monthly_total": 16000}, AgentFinding
            )

    assert asyncio.run(request()).category == "Commitments"
    assert output_limits == [3500, 5000]


def test_gemini_chamber_repairs_invalid_structured_json_once():
    prompts = []

    def handle(request):
        body = json.loads(request.content)
        prompts.append(body["systemInstruction"]["parts"][0]["text"])
        payload = {} if len(prompts) == 1 else {
            "category": "Wellbeing",
            "finding_summary": "The supplied wellbeing total deserves balanced review.",
            "requires_attention": False,
            "suggested_action": "Protect essential wellbeing spending.",
        }
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": json.dumps(payload)}]}
        }]})

    async def request():
        settings = Settings(_env_file=None, gemini_api_key="test-key", chamber_request_spacing=0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http_client:
            return await GeminiChamberClient(settings, http_client).parse(
                "Analyse safely.", {"monthly_total": 2500}, AgentFinding
            )

    assert asyncio.run(request()).category == "Wellbeing"
    assert len(prompts) == 2
    assert "did not match" in prompts[1]


def test_specialist_uses_structured_gemini_response():
    client = FakeGeminiClient()
    result = asyncio.run(run_sub_agent("Mobility", "Analyse mobility.", {"monthly_total": 4500}, client))
    prompt, data, response_model = client.calls[0]
    assert result.category == "Mobility"
    assert "pre-calculated" in prompt
    assert data["verified_monthly_data"]["monthly_total"] == 4500
    assert response_model is AgentFinding


def test_agent_finding_accepts_concise_provider_summary():
    finding = AgentFinding(
        category="Mobility",
        finding_summary="The supplied mobility total appears manageable.",
        requires_attention=False,
        suggested_action="Compare it with next month.",
    )
    assert finding.category == "Mobility"


def test_orchestrator_uses_structured_gemini_response_and_verified_numbers():
    client = FakeGeminiClient()
    findings = [
        AgentFinding(
            category="Daily living",
            finding_summary="The supplied total is meaningful in this budget. It can be reviewed without judgement.",
            requires_attention=True,
            suggested_action="Review one flexible expense.",
        )
    ]
    result = asyncio.run(run_orchestrator(findings, 18000, 7562, client))
    prompt, data, response_model = client.calls[0]
    assert "do not perform arithmetic" in prompt
    assert response_model is ChamberVerdict
    assert data["verified_monthly_surplus"] == 18000
    assert result.suggested_whatif_scenario.startswith("SIMULATE THIS:")


def test_combined_chamber_returns_four_perspectives_in_one_call():
    client = FakeGeminiClient()
    categories = [{"category": name, "monthly_total": 1000} for name in (
        "Daily living", "Commitments", "Mobility", "Wellbeing & entertainment"
    )]
    result = asyncio.run(run_combined_chamber(categories, 18000, 7562, client))
    assert len(client.calls) == 1
    assert len(result.findings) == 4
    assert client.calls[0][2] is ChamberSynthesis


def test_chamber_endpoint_requires_workspace(client):
    response = client.post("/api/chamber/analyze", json={})
    assert response.status_code == 401


def test_chamber_endpoint_reports_missing_gemini_key(client, access, monkeypatch):
    monkeypatch.setattr(
        chamber_service,
        "Settings",
        lambda: SimpleNamespace(gemini_api_key="", chamber_timeout=90),
    )
    response = client.post("/api/chamber/analyze", headers=access, json={})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_chamber_endpoint_returns_injected_analysis(app, client, access):
    async def processor(workspace_id, session):
        assert workspace_id
        assert session is not None
        finding = AgentFinding(
            category="Commitments",
            finding_summary="The recurring total is stable in the supplied profile. Review renewals before they repeat.",
            requires_attention=False,
            suggested_action="Review the next renewal date.",
        )
        return ChamberAnalysis(
            findings=[finding],
            verdict=ChamberVerdict(
                monthly_summary="Your plan has a clear place to begin.",
                trade_off_explanation="Reviewing commitments could make room for a goal.",
                suggested_whatif_scenario="SIMULATE THIS: Pause one optional renewal.",
            ),
            monthly_surplus=18000,
            goal_gap=7562,
            source_version=1,
        )

    app.state.chamber_processor = processor
    response = client.post("/api/chamber/analyze", headers=access, json={})
    assert response.status_code == 200, response.text
    assert response.json()["verdict"]["suggested_whatif_scenario"].startswith("SIMULATE THIS:")
