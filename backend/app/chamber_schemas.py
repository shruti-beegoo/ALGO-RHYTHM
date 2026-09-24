import re

from pydantic import BaseModel, ConfigDict, field_validator


class ChamberModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)


class AgentFinding(ChamberModel):
    category: str
    finding_summary: str
    requires_attention: bool
    suggested_action: str

    @field_validator("finding_summary")
    @classmethod
    def two_or_three_sentences(cls, value: str) -> str:
        sentences = [part for part in re.split(r"(?<=[.!?])\s+", value.strip()) if part]
        if not 2 <= len(sentences) <= 3:
            raise ValueError("finding_summary must contain two or three sentences")
        return value


class ChamberVerdict(ChamberModel):
    monthly_summary: str
    trade_off_explanation: str
    suggested_whatif_scenario: str

    @field_validator("suggested_whatif_scenario")
    @classmethod
    def simulation_label(cls, value: str) -> str:
        value = value.strip()
        return value if value.upper().startswith("SIMULATE THIS:") else f"SIMULATE THIS: {value}"


class ChamberAnalysis(ChamberModel):
    findings: list[AgentFinding]
    verdict: ChamberVerdict
    monthly_surplus: float
    goal_gap: float
    source_version: int
