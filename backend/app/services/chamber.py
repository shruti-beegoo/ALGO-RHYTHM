import asyncio
import json
import os

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    AuthenticationError,
    RateLimitError,
)
from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..chamber_schemas import AgentFinding, ChamberAnalysis, ChamberVerdict
from ..config import Settings
from ..database import Workspace
from ..engine import calculate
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


def _parsed_message(completion, label: str):
    message = completion.choices[0].message
    if getattr(message, "refusal", None):
        raise ChamberProviderError(f"The {label} could not complete this analysis.")
    if message.parsed is None:
        raise ChamberProviderError(f"The {label} returned no structured result.")
    return message.parsed


async def run_sub_agent(
    category_name: str,
    system_prompt: str,
    category_data: dict,
    client: AsyncOpenAI,
) -> AgentFinding:
    completion = await client.beta.chat.completions.parse(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "system",
                "content": system_prompt
                + " Do not calculate new figures. Treat every supplied number as pre-calculated data.",
            },
            {
                "role": "user",
                "content": json.dumps(
                    {"category": category_name, "verified_monthly_data": category_data},
                    ensure_ascii=False,
                ),
            },
        ],
        response_format=AgentFinding,
        store=False,
    )
    finding = _parsed_message(completion, f"{category_name} specialist")
    return finding.model_copy(update={"category": category_name})


async def run_orchestrator(
    agent_findings: list[AgentFinding],
    monthly_surplus: float,
    goal_gap: float,
    client: AsyncOpenAI,
) -> ChamberVerdict:
    system_prompt = """You are the Trustline Chamber Orchestrator. Synthesize the four specialist
findings into one empathetic monthly verdict. Interpret the pre-calculated monthly surplus and goal
gap exactly as supplied; do not perform arithmetic, derive new amounts or invent transactions.
Explain a concrete trade-off only when supported by the findings. The what-if recommendation must be
one clear, reversible scenario prefixed with 'SIMULATE THIS:' and must protect wellbeing and the
safety buffer. Do not claim that any change has been applied."""
    completion = await client.beta.chat.completions.parse(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": system_prompt},
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "specialist_findings": [item.model_dump() for item in agent_findings],
                        "verified_monthly_surplus": monthly_surplus,
                        "verified_goal_gap": goal_gap,
                    },
                    ensure_ascii=False,
                ),
            },
        ],
        response_format=ChamberVerdict,
        store=False,
    )
    return _parsed_message(completion, "Chamber orchestrator")


async def process_monthly_chamber(user_id: str, db: Session) -> ChamberAnalysis:
    settings = Settings()
    api_key = os.getenv("OPENAI_API_KEY") or settings.openai_api_key
    if not api_key:
        raise ChamberConfigurationError(
            "Add OPENAI_API_KEY to backend/.env and restart the backend to enable AI Chamber analysis."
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
    client = AsyncOpenAI(
        api_key=api_key,
        timeout=settings.chamber_timeout,
        max_retries=1,
    )
    tasks = [
        run_sub_agent(
            category_name,
            prompt,
            {
                "monthly_total": category_totals[key],
                "total_monthly_expenses": total_expenses,
                "share_of_expenses_percent": round(
                    category_totals[key] / total_expenses * 100, 1
                )
                if total_expenses
                else 0,
                "data_scope": "Aggregate profile totals; no transaction history is available.",
            },
            client,
        )
        for category_name, prompt, key in SPECIALISTS
    ]
    try:
        findings = list(await asyncio.gather(*tasks))
        verdict = await run_orchestrator(
            findings,
            facts["summary"]["capacity"],
            facts["summary"]["shortfall"],
            client,
        )
    except AuthenticationError as exc:
        raise ChamberConfigurationError(
            "OpenAI could not authorize the Chamber request. Check OPENAI_API_KEY."
        ) from exc
    except RateLimitError as exc:
        raise ChamberProviderError(
            "OpenAI rate limits are temporarily preventing a Chamber analysis. Please try again shortly."
        ) from exc
    except (APITimeoutError, APIConnectionError) as exc:
        raise ChamberProviderError(
            "The Chamber agents could not reach OpenAI in time. Your financial plan is unchanged."
        ) from exc
    except APIStatusError as exc:
        raise ChamberProviderError(
            "OpenAI could not complete the Chamber analysis. Your financial plan is unchanged."
        ) from exc
    except (ValueError, IndexError, AttributeError) as exc:
        raise ChamberProviderError(
            "A Chamber agent returned an invalid structured response. Please try again."
        ) from exc
    finally:
        await client.close()

    return ChamberAnalysis(
        findings=findings,
        verdict=verdict,
        monthly_surplus=facts["summary"]["capacity"],
        goal_gap=facts["summary"]["shortfall"],
        source_version=workspace.version,
    )
