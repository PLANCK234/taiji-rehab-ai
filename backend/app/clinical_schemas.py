"""Expert-editable configuration, immutable decisions and reproducible experiments."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, str_strip_whitespace=True)


Grade = Literal["I", "II", "III", "IV"]


class Band(Contract):
    grade: Grade
    lower: float | None = Field(default=None, ge=0, le=100)
    upper: float | None = Field(default=None, ge=0, le=100)
    stage: str | None = Field(default=None, max_length=80)


class Dose(Contract):
    unit: Literal["minutes", "seconds", "degrees", "degrees_per_second", "repetitions", "per_week"]
    lower: float | None = Field(default=None, ge=0, le=1_000_000)
    upper: float | None = Field(default=None, ge=0, le=1_000_000)
    value: float | None = Field(default=None, ge=0, le=1_000_000)

    @model_validator(mode="after")
    def order(self):
        if self.lower is not None and self.upper is not None and self.lower > self.upper:
            raise ValueError("dose lower exceeds upper")
        if self.value is not None and (
            (self.lower is not None and self.value < self.lower)
            or (self.upper is not None and self.value > self.upper)
        ):
            raise ValueError("dose value is outside bounds")
        return self


class PlanTemplate(Contract):
    code: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    title: str = Field(min_length=1, max_length=120)
    grades: list[Grade] = Field(min_length=1, max_length=4)
    actions: list[str] = Field(min_length=1, max_length=24)
    doses: dict[str, Dose] = Field(max_length=12)
    exclusion_flags: list[str] = Field(default_factory=list, max_length=30)

    @model_validator(mode="after")
    def action_text(self):
        if any(not action.strip() or len(action) > 500 for action in self.actions):
            raise ValueError("action text must contain 1..500 characters")
        return self


class PoseTerm(Contract):
    joint: Literal[
        "left_elbow", "right_elbow", "left_shoulder", "right_shoulder", "left_knee", "right_knee"
    ]
    metric: Literal["median_deg", "range_p05_p95_deg"]
    weight: float = Field(ge=-1_000_000, le=1_000_000)


class PolicyConfig(Contract):
    title: str = Field(min_length=1, max_length=120)
    origin: Literal["SIMULATION", "EXPERT_CONFIGURED"] = "EXPERT_CONFIGURED"
    source_reference: str = Field(min_length=1, max_length=500)
    mode: Literal["automatic", "staff_confirmation"] = "staff_confirmation"
    seed: int = Field(default=42, ge=0, le=2**31 - 1)
    score_type: Literal["sppb_total", "taiji_quality"] = "sppb_total"
    bands: list[Band] = Field(default_factory=list, max_length=4)
    templates: list[PlanTemplate] = Field(default_factory=list, max_length=30)
    pose_intercept: float | None = Field(default=None, ge=-1_000_000, le=1_000_000)
    pose_terms: list[PoseTerm] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def unique(self):
        for values in (
            [b.grade for b in self.bands],
            [p.code for p in self.templates],
            [(p.joint, p.metric) for p in self.pose_terms],
        ):
            if len(values) != len(set(values)):
                raise ValueError("duplicate configuration key")
        return self


class PolicyWrite(Contract):
    expected_revision: int = Field(strict=True, ge=0)
    config: PolicyConfig
    reason: str = Field(min_length=1, max_length=1000)


class ChangeWrite(Contract):
    expected_revision: int = Field(strict=True, ge=0)
    operation: Literal["activate", "withdraw", "publish"]
    policy_id: uuid.UUID | None = None
    decision_id: uuid.UUID | None = None
    experiment_id: uuid.UUID | None = None
    reason: str = Field(min_length=1, max_length=1000)

    @model_validator(mode="after")
    def target(self):
        if sum(x is not None for x in (self.policy_id, self.decision_id, self.experiment_id)) != 1:
            raise ValueError("one change target is required")
        if self.policy_id is not None and self.operation == "publish":
            raise ValueError("activate policy, publish decision or evaluation")
        return self


class DecisionWrite(Contract):
    policy_id: uuid.UUID
    assessment_revision_id: uuid.UUID | None = None
    pose_analysis_id: uuid.UUID | None = None
    experiment_id: uuid.UUID | None = None
    model_mode: Literal["shadow", "rank"] = "shadow"
    flags: dict[str, StrictBool | None] = Field(default_factory=dict, max_length=40)

    @model_validator(mode="after")
    def source(self):
        if (self.assessment_revision_id is None) == (self.pose_analysis_id is None):
            raise ValueError("choose one score source")
        return self


class OverrideWrite(Contract):
    template_code: str = Field(min_length=1, max_length=64)
    doses: dict[str, float] = Field(max_length=12)
    reason: str = Field(min_length=1, max_length=1000)


class OutcomePair(Contract):
    baseline_revision_id: uuid.UUID
    followup_revision_id: uuid.UUID
    decision_id: uuid.UUID | None = None
    training_session_id: uuid.UUID | None = None


class TrainWrite(Contract):
    pairs: list[OutcomePair] = Field(min_length=3, max_length=300)
    seed: int = Field(default=42, ge=0, le=2**31 - 1)
    alpha: float = Field(default=0.1, gt=0, le=1000)
    split: Literal["grouped", "grouped_temporal"] = "grouped"
    horizon_days: float = Field(gt=0, le=36500)
    tolerance_days: float = Field(default=0, ge=0, le=36500)


class ReferenceDose(Contract):
    unit: Literal["minutes", "seconds", "degrees", "degrees_per_second", "repetitions", "per_week"]
    value: float = Field(ge=0, le=1_000_000)


class Reference(Contract):
    decision_id: uuid.UUID | None = None
    measurement_id: uuid.UUID | None = None
    grade: Grade | None = None
    seconds: float | None = Field(default=None, strict=True, ge=0, le=300)
    template_code: str | None = Field(default=None, min_length=1, max_length=64)
    doses: dict[str, ReferenceDose] | None = Field(default=None, min_length=1, max_length=12)
    scenario: Literal["front", "side", "seated", "assisted", "occluded", "unknown"] = "unknown"

    @model_validator(mode="after")
    def reference(self):
        grading = self.decision_id is not None and self.grade is not None
        timing = self.measurement_id is not None and self.seconds is not None
        plan = (
            self.decision_id is not None
            and self.template_code is not None
            and self.doses is not None
        )
        if sum((grading, timing, plan)) != 1:
            raise ValueError("one complete reference is required")
        if grading and (self.measurement_id is not None or self.seconds is not None):
            raise ValueError("mixed reference types")
        if timing and (self.decision_id is not None or self.grade is not None):
            raise ValueError("mixed reference types")
        if (not plan and (self.template_code is not None or self.doses is not None)) or (
            plan
            and (
                self.grade is not None
                or self.seconds is not None
                or self.measurement_id is not None
            )
        ):
            raise ValueError("mixed plan reference types")
        return self


class EvaluateWrite(Contract):
    title: str = Field(min_length=1, max_length=120)
    reference_method: Literal["independent_stopwatch", "independent_expert_annotation"]
    items: list[Reference] = Field(min_length=1, max_length=300)
