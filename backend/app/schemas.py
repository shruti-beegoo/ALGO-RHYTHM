from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

Money = Annotated[float, Field(ge=0, le=1_000_000_000, allow_inf_nan=False, strict=True)]
class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)

class Profile(StrictModel):
    income: Money
    living: Money
    commitments: Money
    mobility: Money
    wellbeing: Money
    reserve: Money

class Goal(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=80)
    category: Literal["Travel", "Vehicle", "Education", "Home", "Technology", "Other"]
    target: Annotated[float, Field(gt=0, le=1e9, allow_inf_nan=False, strict=True)]
    saved: Money
    months: int = Field(ge=1, le=600, strict=True)
    priority: int = Field(ge=1, le=30, strict=True)
    annualRate: float = Field(ge=0, le=30, allow_inf_nan=False)
    extras: Money

class Plan(StrictModel):
    profile: Profile
    goals: list[Goal] = Field(max_length=30)

    @model_validator(mode="after")
    def unique_goals(self):
        if len({g.id for g in self.goals}) != len(self.goals):
            raise ValueError("Goal IDs must be unique.")
        priorities = [g.priority for g in self.goals]
        if len(set(priorities)) != len(priorities):
            raise ValueError("Goal priorities must be unique.")
        return self

class PlanWrite(StrictModel):
    plan: Plan
    version: int = Field(ge=1)
    reason: str = Field(default="Plan edited", min_length=1, max_length=120)

class WorkspaceCreate(StrictModel):
    plan: Plan

class SignupRequest(StrictModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: str = Field(min_length=8, max_length=128)
    plan: Plan

class LoginRequest(StrictModel):
    email: str = Field(min_length=5, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: str = Field(min_length=1, max_length=128)

class Change(StrictModel):
    operation: Literal["set", "add", "subtract"] = "set"
    goal_id: str | None = None
    field: Literal["income", "living", "commitments", "mobility", "target", "months", "priority", "purchase"]
    value: Money

class Constraint(StrictModel):
    goal_id: str
    max_months: int = Field(ge=1, le=600)

class NewGoal(StrictModel):
    name: str = Field(min_length=1, max_length=80)
    category: Literal["Travel", "Vehicle", "Education", "Home", "Technology", "Other"] = "Other"
    target: Annotated[float, Field(gt=0, le=1e9, allow_inf_nan=False)]
    months: int = Field(ge=1, le=600)

class ExampleCalculation(StrictModel):
    kind: Literal["compound", "loan", "savings"]
    principal: Money
    annual_rate: float = Field(ge=0, le=30, allow_inf_nan=False)
    months: int = Field(ge=1, le=600)
    monthly: Money = 0

class Proposal(StrictModel):
    title: str = Field(min_length=1, max_length=100)
    rationale: str = Field(min_length=1, max_length=600)
    changes: list[Change] = Field(default_factory=list, max_length=6)
    new_goals: list[NewGoal] = Field(default_factory=list, max_length=1)
    constraints: list[Constraint] = Field(default_factory=list, max_length=30)

class AIOutput(StrictModel):
    message: str = Field(min_length=1, max_length=2500)
    clarification: str | None = Field(default=None, max_length=600)
    scenarios: list[Proposal] = Field(default_factory=list, max_length=3)
    examples: list[ExampleCalculation] = Field(default_factory=list, max_length=2)

class ChatRequest(StrictModel):
    message: str = Field(min_length=1, max_length=2000)
    version: int = Field(ge=1)
    goal_id: str | None = Field(default=None, max_length=80)
    mode: Literal["general", "coach", "chamber", "smartmatch"] = "general"
    consent: bool = False

class VersionRequest(StrictModel):
    version: int = Field(ge=1)


class CaptureRequest(StrictModel):
    text: str = Field(min_length=1, max_length=10_000)


class KidsCalculationRequest(StrictModel):
    target: Annotated[float, Field(gt=0, le=1e9, allow_inf_nan=False)]
    saved: Money
    weekly_allowance: Money
    save_percent: float = Field(ge=0, le=100, allow_inf_nan=False)
    share_percent: float = Field(ge=0, le=100, allow_inf_nan=False)

    @model_validator(mode="after")
    def valid_split(self):
        if self.save_percent + self.share_percent > 100:
            raise ValueError("Save and share percentages cannot exceed 100% together.")
        return self


class PreviewRequest(StrictModel):
    plan: Plan

