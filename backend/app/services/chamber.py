import asyncio
import json
import re

import httpx
from pydantic import BaseModel, ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..chamber_schemas import AgentFinding, ChamberAnalysis, ChamberSynthesis, ChamberVerdict
from ..config import Settings
from ..database import Workspace
from ..engine import calculate
from ..gemini import structured_schema
from ..schemas import Plan


DAILY_LIVING_PROMPT = """You are Trustline's Daily Living Specialist. Analyse only the supplied
aggregate food, grocery, dining-out and daily-living data. Identify discretionary pressure without
shaming the user. The data may contain only a category total, so never invent transactions, trends,
merchants or causes. Return exactly two or three concise sentences and one practical action."""

COMMITMENTS_PROMPT = """You are Trustline's Commitments Specialist. Analyse only the supplied
aggregate recurring fixed bills, utilities, memberships and subscriptions data. Distinguish fixed
commitments from costs the user could review, without assuming a bill exists when it is not listed.
The data may contain only a category total, so never invent transactions or trends."""

MOBILITY_PROMPT = """You are Trustline's Mobility Specialist. Analyse only the supplied aggregate
transport, fuel, taxi and public-transit data. Explain possible budget pressure neutrally and suggest
a realistic review step. Never invent journeys, transport modes, transactions or trends that are not
present in the data."""

WELLBEING_PROMPT = """You are Trustline's Wellbeing & Entertainment Specialist. Analyse only the
supplied aggregate health, leisure and personal-care data. Treat wellbeing as valuable rather than an
automatic cut target, and suggest a balanced review action. Never invent purchases, habits or trends."""

SPECIALISTS = (
    ("Daily living", DAILY_LIVING_PROMPT, "living"),
    ("Commitments", COMMITMENTS_PROMPT, "commitments"),
    ("Mobility", MOBILITY_PROMPT, "mobility"),
    ("Wellbeing & entertainment", WELLBEING_PROMPT, "wellbeing"),
)


class ChamberConfigurationError(RuntimeError):
    pass


class ChamberDataError(RuntimeError):
    pass


class ChamberDatabaseError(RuntimeError):
    pass


class ChamberProviderError(RuntimeError):
    pass


class GeminiChamberClient:
    def __init__(self, settings: Settings, client: httpx.AsyncClient):
        self.settings = settings
        self.client = client

    async def parse(self, system_prompt: str, data: dict, response_model: type[BaseModel]):
        model_name = self.settings.gemini_model
        def endpoint(model):
            return f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        url = endpoint(model_name)
        body = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [
                {"role": "user", "parts": [{"text": json.dumps(data, ensure_ascii=False)}]}
            ],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 3500,
                "responseFormat": {
                    "text": {
                        "mimeType": "APPLICATION_JSON",
                        "schema": structured_schema(response_model),
                    }
                },
            },
        }
        transient_statuses = (500, 502, 503, 504)
        for attempt in range(3):
            response = await self.client.post(
                url,
                headers={"x-goog-api-key": self.settings.gemini_api_key},
                json=body,
            )
            retryable = response.status_code in transient_statuses
            if response.status_code == 429:
                retryable = attempt == 0
                retry_seconds = 15.0
                try:
                    details = response.json().get("error", {}).get("details", [])
                    violations = [
                        violation
                        for item in details
                        for violation in item.get("violations", [])
                    ]
                    daily_exhausted = any(
                        "RequestsPerDayPerProjectPerModel" in violation.get("quotaId", "")
                        for violation in violations
                    )
                    fallback = self.settings.chamber_fallback_model
                    if daily_exhausted and fallback and fallback != model_name:
                        model_name = fallback
                        url = endpoint(model_name)
                        retryable = True
                        retry_seconds = 0
                    delay = next((item.get("retryDelay") for item in details if item.get("retryDelay")), None)
                    match = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?)s", delay or "")
                    if match and retry_seconds:
                        retry_seconds = min(60.0, max(1.0, float(match.group(1))))
                except (ValueError, TypeError):
                    pass
            if response.status_code == 200:
                candidates = response.json().get("candidates", [])
                finish_reason = candidates[0].get("finishReason") if candidates else None
                if finish_reason == "MAX_TOKENS":
                    retryable = True
                    body["generationConfig"]["maxOutputTokens"] = min(
                        6500,
                        body["generationConfig"]["maxOutputTokens"] + 1500,
                    )
            if not retryable or attempt == 2:
                break
            await asyncio.sleep(
                retry_seconds if response.status_code == 429 else 0.75 * (2 ** attempt)
            )
        if response.status_code == 429:
            raise ChamberProviderError(
                "Gemini's free quota is exhausted for both Chamber models. Try again after the daily quota resets."
            )
        if response.status_code in (401, 403):
            raise ChamberConfigurationError(
                "Gemini could not authorize the Chamber request. Check GEMINI_API_KEY."
            )
        if response.status_code == 404:
            raise ChamberConfigurationError(
                "The configured Gemini model is unavailable. Check GEMINI_MODEL in backend/.env."
            )
        if response.status_code == 400:
            raise ChamberProviderError(
                "Gemini rejected the Chamber request configuration. Your plan is unchanged."
            )
        if response.status_code >= 500:
            raise ChamberProviderError(
                "Gemini is temporarily unavailable. Your plan is unchanged; please try again shortly."
            )
        response.raise_for_status()
        if len(response.content) > 131072:
            raise ChamberProviderError("Gemini returned an unexpectedly large Chamber response.")
        candidates = response.json().get("candidates", [])
        if not candidates or candidates[0].get("finishReason") not in (None, "STOP"):
            raise ChamberProviderError("Gemini did not finish a complete Chamber response.")
        text = "".join(
            part.get("text", "")
            for part in candidates[0].get("content", {}).get("parts", [])
            if not part.get("thought")
        )
        try:
            return response_model.model_validate_json(text)
        except ValidationError:
            correction = dict(body)
            correction["systemInstruction"] = {
                "parts": [{
                    "text": system_prompt
                    + " Your previous response did not match the required JSON schema. Return only complete JSON with every required field."
                }]
            }
            response = await self.client.post(
                url,
                headers={"x-goog-api-key": self.settings.gemini_api_key},
                json=correction,
            )
            if response.status_code != 200:
                raise ChamberProviderError(
                    "Gemini could not repair an incomplete Chamber response. Please retry."
                )
            candidates = response.json().get("candidates", [])
            if not candidates or candidates[0].get("finishReason") not in (None, "STOP"):
                raise ChamberProviderError(
                    "Gemini could not repair an incomplete Chamber response. Please retry."
                )
            repaired_text = "".join(
                part.get("text", "")
                for part in candidates[0].get("content", {}).get("parts", [])
                if not part.get("thought")
            )
            return response_model.model_validate_json(repaired_text)


async def run_sub_agent(
    category_name: str,
    system_prompt: str,
    category_data: dict,
    client: GeminiChamberClient,
) -> AgentFinding:
    finding = await client.parse(
        system_prompt
        + " Do not calculate new figures. Treat every supplied number as pre-calculated data.",
        {"category": category_name, "verified_monthly_data": category_data},
        AgentFinding,
    )
    return finding.model_copy(update={"category": category_name})


async def run_orchestrator(
    agent_findings: list[AgentFinding],
    monthly_surplus: float,
    goal_gap: float,
    client: GeminiChamberClient,
) -> ChamberVerdict:
    system_prompt = """You are the Trustline Chamber Orchestrator. Synthesize the four specialist
findings into one empathetic monthly verdict. Interpret the pre-calculated monthly surplus and goal
gap exactly as supplied; do not perform arithmetic, derive new amounts or invent transactions.
Explain a concrete trade-off only when supported by the findings. The what-if recommendation must be
one clear, reversible scenario prefixed with 'SIMULATE THIS:' and must protect wellbeing and the
safety buffer. Do not claim that any change has been applied."""
    return await client.parse(
        system_prompt,
        {
            "specialist_findings": [item.model_dump() for item in agent_findings],
            "verified_monthly_surplus": monthly_surplus,
            "verified_goal_gap": goal_gap,
        },
        ChamberVerdict,
    )


async def run_combined_chamber(
    category_data: list[dict],
    monthly_surplus: float,
    goal_gap: float,
    client: GeminiChamberClient,
) -> ChamberSynthesis:
    system_prompt = """You are the Trustline AI Chamber. Internally consider four distinct expert
perspectives: Daily living; Commitments; Mobility; and Wellbeing & entertainment. Produce exactly
one finding for each perspective, in that order, then synthesize them into one empathetic verdict.
Each finding must use its exact supplied category name, contain a concise spending assessment,
an attention flag and one practical action. Analyse only aggregate totals. Never invent transactions,
merchants, trends or causes. Do not shame the user or treat wellbeing as an automatic cut target.
Interpret monthly surplus and goal gap exactly as supplied; do not calculate or derive new amounts.
The what-if recommendation must be one reversible scenario prefixed with 'SIMULATE THIS:'. Do not
claim that a change has been applied. Return only the required structured JSON."""
    return await client.parse(
        system_prompt,
        {
            "specialist_categories": category_data,
            "verified_monthly_surplus": monthly_surplus,
            "verified_goal_gap": goal_gap,
            "required_category_order": [item["category"] for item in category_data],
        },
        ChamberSynthesis,
    )


async def process_monthly_chamber(user_id: str, db: Session) -> ChamberAnalysis:
    settings = Settings()
    if not settings.gemini_api_key:
        raise ChamberConfigurationError(
            "Add GEMINI_API_KEY to backend/.env and restart the backend to enable AI Chamber analysis."
        )
    try:
        workspace = db.get(Workspace, user_id)
    except SQLAlchemyError as exc:
        raise ChamberDatabaseError(
            "The financial workspace database is temporarily unavailable."
        ) from exc
    if workspace is None:
        raise ChamberDataError("The saved financial workspace could not be found.")

    try:
        plan = Plan.model_validate(workspace.plan)
    except ValidationError as exc:
        raise ChamberDataError(
            "The saved financial profile is incomplete or invalid. Review it before running the Chamber."
        ) from exc
    facts = calculate(plan)
    total_expenses = facts["expenses"]
    category_totals = {
        "living": plan.profile.living,
        "commitments": plan.profile.commitments,
        "mobility": plan.profile.mobility,
        "wellbeing": plan.profile.wellbeing,
    }
    timeout = httpx.Timeout(settings.chamber_timeout, connect=min(15, settings.chamber_timeout))
    try:
        async with asyncio.timeout(settings.chamber_timeout):
            async with httpx.AsyncClient(timeout=timeout) as http_client:
                client = GeminiChamberClient(settings, http_client)
                categories = [
                    {
                        "category": category_name,
                        "focus": prompt,
                        "monthly_total": category_totals[key],
                        "total_monthly_expenses": total_expenses,
                        "share_of_expenses_percent": round(
                            category_totals[key] / total_expenses * 100, 1
                        ) if total_expenses else 0,
                        "data_scope": "Aggregate profile totals; no transaction history is available.",
                    }
                    for category_name, prompt, key in SPECIALISTS
                ]
                synthesis = await run_combined_chamber(
                    categories,
                    facts["summary"]["capacity"],
                    facts["summary"]["shortfall"],
                    client,
                )
                findings = synthesis.findings
                verdict = synthesis.verdict
    except ChamberConfigurationError:
        raise
    except ChamberProviderError:
        raise
    except (httpx.TimeoutException, TimeoutError) as exc:
        raise ChamberProviderError(
            "The Chamber took too long to respond. Your financial plan is unchanged."
        ) from exc
    except (httpx.HTTPError, ValueError, KeyError, ValidationError) as exc:
        raise ChamberProviderError(
            "A Chamber agent returned an invalid response. Please try again."
        ) from exc

    return ChamberAnalysis(
        findings=findings,
        verdict=verdict,
        monthly_surplus=facts["summary"]["capacity"],
        goal_gap=facts["summary"]["shortfall"],
        source_version=workspace.version,
    )
