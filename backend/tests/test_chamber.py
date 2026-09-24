import asyncio
from types import SimpleNamespace

import pytest

from backend.app.chamber_schemas import AgentFinding, ChamberAnalysis, ChamberVerdict
from backend.app.services import chamber as chamber_service
from backend.app.services.chamber import run_orchestrator, run_sub_agent


class FakeCompletions:
    def __init__(self):
        self.calls = []

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        model = kwargs["response_format"]
        if model is AgentFinding:
            parsed = AgentFinding(
                category="temporary",
                finding_summary="This category is within the supplied monthly profile. Review it alongside your priorities before changing it.",
                requires_attention=False,
                suggested_action="Compare the total with next month's figure.",
            )
        else:
            parsed = ChamberVerdict(
                monthly_summary="Your categories leave some room for your goals.",
                trade_off_explanation="A small living-cost change could preserve wellbeing while reducing the supplied goal gap.",
                suggested_whatif_scenario="SIMULATE THIS: Reduce daily living by Rs 500 for one month.",
            )
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(parsed=parsed, refusal=None))])


class FakeOpenAI:
    def __init__(self):
        self.completions = FakeCompletions()
        self.beta = SimpleNamespace(chat=SimpleNamespace(completions=self.completions))


def test_specialist_uses_structured_mini_model():
    client = FakeOpenAI()
    result = asyncio.run(run_sub_agent("Mobility", "Analyse mobility.", {"monthly_total": 4500}, client))
    call = client.completions.calls[0]
    assert result.category == "Mobility"
    assert call["model"] == "gpt-4o-mini"
    assert call["response_format"] is AgentFinding
    assert call["store"] is False


def test_orchestrator_uses_structured_gpt4o_and_verified_numbers():
    client = FakeOpenAI()
    findings = [
        AgentFinding(
            category="Daily living",
            finding_summary="The supplied total is meaningful in this budget. It can be reviewed without judgement.",
            requires_attention=True,
            suggested_action="Review one flexible expense.",
        )
    ]
    result = asyncio.run(run_orchestrator(findings, 18000, 7562, client))
    call = client.completions.calls[0]
    assert call["model"] == "gpt-4o"
    assert call["response_format"] is ChamberVerdict
    assert "18000" in call["messages"][1]["content"]
    assert result.suggested_whatif_scenario.startswith("SIMULATE THIS:")


def test_chamber_endpoint_requires_workspace(client):
    response = client.post("/api/chamber/analyze", json={})
    assert response.status_code == 401


def test_chamber_endpoint_reports_missing_openai_key(client, access, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setattr(
        chamber_service,
        "Settings",
        lambda: SimpleNamespace(openai_api_key="", chamber_timeout=90),
    )
    response = client.post("/api/chamber/analyze", headers=access, json={})
    assert response.status_code == 503
    assert "OPENAI_API_KEY" in response.json()["detail"]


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
