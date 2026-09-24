from pydantic import BaseModel, ConfigDict, field_validator


class ChamberModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)


class AgentFinding(ChamberModel):
    category: str
    finding_summary: str
    requires_attention: bool
    suggested_action: str


class ChamberVerdict(ChamberModel):
    monthly_summary: str
    trade_off_explanation: str
    suggested_whatif_scenario: str

    @field_validator("suggested_whatif_scenario")
    @classmethod
    def simulation_label(cls, value: str) -> str:
        value = value.strip()
        return value if value.upper().startswith("SIMULATE THIS:") else f"SIMULATE THIS: {value}"


class ChamberSynthesis(ChamberModel):
    findings: list[AgentFinding]
    verdict: ChamberVerdict


class ChamberAnalysis(ChamberModel):
    findings: list[AgentFinding]
    verdict: ChamberVerdict
    monthly_surplus: float
    goal_gap: float
    source_version: int
