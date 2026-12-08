"""Synthetic staff, coded participants, and append-only intake records."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.db import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PoseAnalysis(Base):
    __tablename__ = "pose_analyses"
    __table_args__ = (
        CheckConstraint(
            "algorithm_version IN ('pose-geometry-v1','pose-geometry-v2','pose-geometry-v3')",
            name="ck_pose_algorithm",
        ),
        Index("ix_pose_participant_created", "participant_id", "created_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("participants.id"))
    input_data: Mapped[dict] = mapped_column(JSON, nullable=False)
    input_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    algorithm_version: Mapped[str] = mapped_column(String(64), nullable=False)
    result: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class PoseReview(Base):
    __tablename__ = "pose_reviews"
    __table_args__ = (
        UniqueConstraint("analysis_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_pose_review_revision"),
        CheckConstraint(
            "decision IN ('accepted_observations','modified_observations',"
            "'needs_retake','rejected')",
            name="ck_pose_review_decision",
        ),
        CheckConstraint(
            "(decision = 'modified_observations' AND json_array_length(corrections) > 0) OR "
            "(decision <> 'modified_observations' AND json_array_length(corrections) = 0)",
            name="ck_pose_review_corrections",
        ),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    analysis_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("pose_analyses.id"))
    revision_no: Mapped[int] = mapped_column(nullable=False)
    decision: Mapped[str] = mapped_column(String(32), nullable=False)
    reason: Mapped[str] = mapped_column(String(1000), nullable=False)
    corrections: Mapped[list] = mapped_column(
        JSON, nullable=False, default=list, server_default=text("'[]'"),
    )
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SppbMeasurement(Base):
    __tablename__ = "sppb_measurements"
    __table_args__ = (
        CheckConstraint("algorithm_version = 'sppb-measure-v1'", name="ck_sppb_algorithm"),
        Index("ix_sppb_source_created", "source_analysis_id", "created_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    source_analysis_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("pose_analyses.id"))
    algorithm_version: Mapped[str] = mapped_column(String(64), nullable=False)
    result: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SppbReview(Base):
    __tablename__ = "sppb_reviews"
    __table_args__ = (
        UniqueConstraint("measurement_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_sppb_review_revision"),
        CheckConstraint(
            "decision IN ('accepted_timing','modified_timing','needs_retake','rejected')",
            name="ck_sppb_review_decision",
        ),
        CheckConstraint(
            "(decision = 'modified_timing' AND start_ms IS NOT NULL "
            "AND fifth_stand_ms IS NOT NULL AND start_ms >= 0 "
            "AND fifth_stand_ms > start_ms AND fifth_stand_ms <= 300000) OR "
            "(decision <> 'modified_timing' AND start_ms IS NULL AND fifth_stand_ms IS NULL)",
            name="ck_sppb_review_timing",
        ),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    measurement_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("sppb_measurements.id"))
    revision_no: Mapped[int] = mapped_column(nullable=False)
    decision: Mapped[str] = mapped_column(String(32), nullable=False)
    start_ms: Mapped[float | None] = mapped_column(nullable=True)
    fifth_stand_ms: Mapped[float | None] = mapped_column(nullable=True)
    reason: Mapped[str] = mapped_column(String(1000), nullable=False)
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ClinicalPolicy(Base):
    __tablename__ = "clinical_policies"
    __table_args__ = (UniqueConstraint("study_id", "revision_no"),
                      CheckConstraint("revision_no > 0", name="ck_clinical_policy_revision"))
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    study_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("studies.id"))
    revision_no: Mapped[int] = mapped_column()
    config: Mapped[dict] = mapped_column(JSON)
    reason: Mapped[str] = mapped_column(String(1000))
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ClinicalExperiment(Base):
    __tablename__ = "clinical_experiments"
    __table_args__ = (CheckConstraint("kind IN ('model','evaluation')",
                                      name="ck_clinical_experiment_kind"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    study_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("studies.id"))
    kind: Mapped[str] = mapped_column(String(20))
    input_data: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ClinicalDecision(Base):
    __tablename__ = "clinical_decisions"
    __table_args__ = (Index("ix_clinical_decision_participant", "participant_id", "created_at"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("participants.id"))
    policy_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("clinical_policies.id"))
    parent_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("clinical_decisions.id"))
    input_data: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ClinicalChange(Base):
    __tablename__ = "clinical_changes"
    __table_args__ = (
        UniqueConstraint("study_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_clinical_change_revision"),
        CheckConstraint("operation IN ('activate','publish','withdraw')",
                        name="ck_clinical_change_operation"),
        CheckConstraint("(CASE WHEN policy_id IS NULL THEN 0 ELSE 1 END + "
                        "CASE WHEN decision_id IS NULL THEN 0 ELSE 1 END + "
                        "CASE WHEN experiment_id IS NULL THEN 0 ELSE 1 END) = 1",
                        name="ck_clinical_change_target"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    study_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("studies.id"))
    revision_no: Mapped[int] = mapped_column()
    operation: Mapped[str] = mapped_column(String(20))
    policy_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("clinical_policies.id"))
    decision_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("clinical_decisions.id"))
    experiment_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("clinical_experiments.id"),
    )
    reason: Mapped[str] = mapped_column(String(1000))
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "role IN ('clinician','clinical_approver','research_assistant',"
            "'analyst','admin','patient')",
            name="ck_users_role",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False)
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SyntheticStaffChange(Base):
    """Append-only synthetic staff and authorization administration history."""

    __tablename__ = "synthetic_staff_changes"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    target_user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    scope_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    value: Mapped[str | None] = mapped_column(String(40))
    actor_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Study(Base):
    __tablename__ = "studies"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)


class ManualObservationRevision(Base):
    __tablename__ = "manual_observation_revisions"
    __table_args__ = (
        UniqueConstraint("observation_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_manual_observation_revision"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    observation_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    participant_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("participants.id"))
    revision_no: Mapped[int] = mapped_column(nullable=False)
    snapshot: Mapped[dict] = mapped_column(JSON, nullable=False)
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudyAssignment(Base):
    __tablename__ = "study_assignments"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), primary_key=True)
    study_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("studies.id"), primary_key=True)


class Participant(Base):
    __tablename__ = "participants"
    __table_args__ = (
        UniqueConstraint("study_id", "study_code"),
        Index("ix_participants_study_id", "study_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    study_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("studies.id"), nullable=False)
    study_code: Mapped[str] = mapped_column(String(64), nullable=False)


class ParticipantAssignment(Base):
    __tablename__ = "participant_assignments"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), primary_key=True)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), primary_key=True
    )


class DemoPatientBinding(Base):
    """One synthetic patient account per coded participant; revoked rows stay for audit."""

    __tablename__ = "demo_patient_bindings"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), primary_key=True)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), unique=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DemoPatientPublication(Base):
    """Append-only synthetic publication test events, without actionable plan content."""

    __tablename__ = "demo_patient_publications"
    __table_args__ = (
        UniqueConstraint("participant_id", "version"),
        CheckConstraint(
            "state IN ('published','withdrawn')", name="ck_demo_patient_publication_state"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    version: Mapped[int] = mapped_column(nullable=False)
    state: Mapped[str] = mapped_column(String(20), nullable=False)
    marker: Mapped[str] = mapped_column(String(40), nullable=False)
    card_code: Mapped[str | None] = mapped_column(String(40))
    card_title: Mapped[str | None] = mapped_column(String(100))
    actions: Mapped[list[dict[str, str]] | None] = mapped_column(JSON(none_as_null=True))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DemoPatientReportReview(Base):
    """Append-only staff review of an exact patient-authored revision."""

    __tablename__ = "demo_patient_report_reviews"
    __table_args__ = (
        UniqueConstraint("report_revision_id", "review_no"),
        CheckConstraint("review_no > 0", name="ck_report_review_no"),
        CheckConstraint("result IN ('reviewed','unable')", name="ck_report_review_result"),
        CheckConstraint("length(trim(note)) BETWEEN 1 AND 500", name="ck_report_review_note"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    report_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("demo_patient_report_revisions.id"), nullable=False
    )
    review_no: Mapped[int] = mapped_column(nullable=False)
    result: Mapped[str] = mapped_column(String(20), nullable=False)
    note: Mapped[str] = mapped_column(String(500), nullable=False)
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DemoPatientReportRevision(Base):
    """Patient-authored synthetic fact snapshots; revisions are append-only."""

    __tablename__ = "demo_patient_report_revisions"
    __table_args__ = (
        UniqueConstraint("report_id", "revision_no"),
        ForeignKeyConstraint(
            ["participant_id", "publication_version"],
            ["demo_patient_publications.participant_id", "demo_patient_publications.version"],
            name="fk_demo_report_publication",
        ),
        Index("ix_demo_patient_report_participant", "participant_id", "recorded_at"),
        CheckConstraint("revision_no > 0", name="ck_patient_report_revision_positive"),
        CheckConstraint(
            "activity_state IN ('performed','not_performed','unknown')",
            name="ck_patient_report_activity_state",
        ),
        CheckConstraint(
            "discomfort_state IN ('reported','none','unknown')",
            name="ck_patient_report_discomfort_state",
        ),
        CheckConstraint(
            "actual_minutes IS NULL OR actual_minutes >= 0",
            name="ck_patient_report_minutes",
        ),
        CheckConstraint(
            "(activity_state = 'performed' OR actual_minutes IS NULL)",
            name="ck_patient_report_minutes_shape",
        ),
        CheckConstraint(
            "(discomfort_state = 'reported' AND discomfort_note IS NOT NULL) OR "
            "(discomfort_state != 'reported' AND discomfort_note IS NULL)",
            name="ck_patient_report_discomfort_shape",
        ),
        CheckConstraint(
            "rpe IS NULL OR (rpe >= 6 AND rpe <= 20)", name="ck_patient_report_rpe"
        ),
        CheckConstraint(
            "difficulty IS NULL OR difficulty IN ('too_easy','suitable','too_hard')",
            name="ck_patient_report_difficulty",
        ),
        CheckConstraint(
            "activity_state = 'performed' OR (rpe IS NULL AND difficulty IS NULL)",
            name="ck_patient_report_effort_shape",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    report_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    revision_no: Mapped[int] = mapped_column(nullable=False)
    publication_version: Mapped[int | None] = mapped_column()
    pose_summary: Mapped[dict[str, int] | None] = mapped_column(JSON(none_as_null=True))
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    activity_state: Mapped[str] = mapped_column(String(20), nullable=False)
    actual_minutes: Mapped[int | None] = mapped_column()
    discomfort_state: Mapped[str] = mapped_column(String(20), nullable=False)
    discomfort_note: Mapped[str | None] = mapped_column(String(500))
    # Patient self-reported Borg RPE (6-20) and coarse difficulty; NULL means unknown/missing.
    rpe: Mapped[int | None] = mapped_column()
    difficulty: Mapped[str | None] = mapped_column(String(20))
    change_reason: Mapped[str | None] = mapped_column(String(500))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DemoParticipantProfile(Base):
    """Synthetic display metadata; never a real identity mapping."""

    __tablename__ = "demo_participant_profiles"
    __table_args__ = (
        CheckConstraint("age IS NULL OR age BETWEEN 0 AND 120", name="ck_demo_profile_age"),
        CheckConstraint(
            "sex IS NULL OR sex IN ('female','male','other','unknown')", name="ck_demo_profile_sex"
        ),
    )

    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), primary_key=True
    )
    age: Mapped[int | None] = mapped_column()
    sex: Mapped[str | None] = mapped_column(String(16))
    needs_assistance: Mapped[bool | None] = mapped_column()
    note: Mapped[str | None] = mapped_column(String(500))


class DemoProfileRevision(Base):
    """Append-only synthetic display profile snapshots; the old profile row stays intact."""

    __tablename__ = "demo_profile_revisions"
    __table_args__ = (
        UniqueConstraint("participant_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_demo_profile_revision_positive"),
        CheckConstraint(
            "age IS NULL OR age BETWEEN 0 AND 120", name="ck_demo_profile_revision_age"
        ),
        CheckConstraint(
            "sex IS NULL OR sex IN ('female','male','other','unknown')",
            name="ck_demo_profile_revision_sex",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    revision_no: Mapped[int] = mapped_column(nullable=False)
    age: Mapped[int | None] = mapped_column()
    sex: Mapped[str | None] = mapped_column(String(16))
    needs_assistance: Mapped[bool | None] = mapped_column()
    note: Mapped[str | None] = mapped_column(String(500))
    change_reason: Mapped[str | None] = mapped_column(String(64))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DemoGradeResult(Base):
    """Immutable, versioned display mapping for a confirmed assessment revision."""

    __tablename__ = "demo_grade_results"
    __table_args__ = (
        UniqueConstraint("assessment_revision_id"),
        CheckConstraint(
            "functional_grade IN ('I','II','III','IV','UNASSESSED')", name="ck_demo_grade"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    assessment_revision_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("assessment_revisions.id"), nullable=False
    )
    rule_version: Mapped[str] = mapped_column(String(40), nullable=False)
    functional_grade: Mapped[str] = mapped_column(String(16), nullable=False)
    demo_training_mode: Mapped[str | None] = mapped_column(String(40))
    evidence: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DemoAction(Base):
    __tablename__ = "demo_actions"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    demo_grade: Mapped[str] = mapped_column(String(8), nullable=False)
    explanation: Mapped[str] = mapped_column(String(1000), nullable=False)
    steps: Mapped[list] = mapped_column(JSON, nullable=False)
    display_order: Mapped[int] = mapped_column(nullable=False)
    enabled: Mapped[bool] = mapped_column(default=True, nullable=False)
    marker: Mapped[str] = mapped_column(String(20), default="DEMO_ONLY", nullable=False)


class DemoRun(Base):
    __tablename__ = "demo_runs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('in_progress','paused','awaiting_feedback','completed','stopped')",
            name="ck_demo_run_status",
        ),
        CheckConstraint("current_index >= 0", name="ck_demo_run_index"),
        Index("ix_demo_runs_participant_started", "participant_id", "started_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    grade_result_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("demo_grade_results.id"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    action_ids: Mapped[list] = mapped_column(JSON, nullable=False)
    completed_action_ids: Mapped[list | None] = mapped_column(JSON)
    current_index: Mapped[int] = mapped_column(default=0, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    training_session_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("training_sessions.id")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)


class WriteReceipt(Base):
    __tablename__ = "write_receipts"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), primary_key=True)
    route_key: Mapped[str] = mapped_column(String(80), primary_key=True)
    key: Mapped[str] = mapped_column(String(128), primary_key=True)
    payload_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    resource_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ConsentRecord(Base):
    __tablename__ = "consent_records"
    __table_args__ = (
        CheckConstraint(
            "decision IN ('granted','refused','withdrawn')", name="ck_consent_decision"
        ),
        CheckConstraint("NOT photo_scope OR decision = 'granted'", name="ck_consent_photo_scope"),
        Index("ix_consent_participant_time", "participant_id", "recorded_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    document_version: Mapped[str] = mapped_column(String(64), nullable=False)
    purpose_code: Mapped[str] = mapped_column(String(64), nullable=False)
    decision: Mapped[str] = mapped_column(String(20), nullable=False)
    photo_scope: Mapped[bool] = mapped_column(default=False, nullable=False)
    change_reason: Mapped[str | None] = mapped_column(String(240))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ScreeningRecord(Base):
    __tablename__ = "screening_records"
    __table_args__ = (
        CheckConstraint("answer IN ('yes','no','unknown')", name="ck_screening_answer"),
        Index("ix_screening_participant_time", "participant_id", "recorded_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    item_code: Mapped[str] = mapped_column(String(64), nullable=False)
    answer: Mapped[str] = mapped_column(String(10), nullable=False)
    change_reason: Mapped[str | None] = mapped_column(String(240))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Assessment(Base):
    __tablename__ = "assessments"
    __table_args__ = (
        CheckConstraint("visit_kind IN ('baseline','revisit')", name="ck_assessment_visit_kind"),
        Index("ix_assessments_participant_created", "participant_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    visit_kind: Mapped[str] = mapped_column(String(16), nullable=False)
    protocol_version: Mapped[str] = mapped_column(String(64), nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class AssessmentRevision(Base):
    __tablename__ = "assessment_revisions"
    __table_args__ = (
        UniqueConstraint("assessment_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_assessment_revision_positive"),
        CheckConstraint("state IN ('draft','confirmed')", name="ck_assessment_revision_state"),
        CheckConstraint("metric_code = 'sppb_total'", name="ck_assessment_metric"),
        CheckConstraint("unit = 'points'", name="ck_assessment_unit"),
        CheckConstraint("source = 'manual_staff_entry'", name="ck_assessment_source"),
        CheckConstraint(
            "missing_reason IS NULL OR missing_reason IN "
            "('not_scheduled','not_attempted','declined','unsafe_to_attempt',"
            "'technical_failure','lost_followup','unknown')",
            name="ck_assessment_missing_reason",
        ),
        CheckConstraint(
            "(validity = 'unrecorded' AND raw_value IS NULL AND missing_reason IS NULL "
            "AND performed_at IS NULL AND state = 'draft') OR "
            "(validity = 'valid' AND raw_value BETWEEN 0 AND 12 "
            "AND missing_reason IS NULL AND performed_at IS NOT NULL) OR "
            "(validity = 'missing' AND raw_value IS NULL AND missing_reason IS NOT NULL "
            "AND performed_at IS NULL) OR "
            "(validity = 'invalid' AND missing_reason IS NOT NULL)",
            name="ck_assessment_value_state",
        ),
        Index("ix_assessment_revisions_assessment_no", "assessment_id", "revision_no"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    assessment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("assessments.id"), nullable=False
    )
    revision_no: Mapped[int] = mapped_column(nullable=False)
    state: Mapped[str] = mapped_column(String(16), nullable=False)
    metric_code: Mapped[str] = mapped_column(String(32), nullable=False)
    raw_value: Mapped[int | None] = mapped_column()
    unit: Mapped[str] = mapped_column(String(16), nullable=False)
    validity: Mapped[str] = mapped_column(String(16), nullable=False)
    missing_reason: Mapped[str | None] = mapped_column(String(32))
    performed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    change_reason: Mapped[str | None] = mapped_column(String(240))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class TrainingSession(Base):
    """Recorded activity, never a training prescription."""

    __tablename__ = "training_sessions"
    __table_args__ = (
        Index("ix_training_sessions_participant_time", "participant_id", "session_at"),
        CheckConstraint(
            "completion_status IN ('completed','partial','interrupted','not_started')",
            name="ck_training_completion_status",
        ),
        CheckConstraint(
            "actual_minutes IS NULL OR actual_minutes >= 0",
            name="ck_training_actual_minutes",
        ),
        CheckConstraint("source = 'manual_staff_entry'", name="ck_training_source"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    session_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    action_label: Mapped[str] = mapped_column(String(120), nullable=False)
    actual_minutes: Mapped[int | None] = mapped_column()
    completion_status: Mapped[str] = mapped_column(String(16), nullable=False)
    notes: Mapped[str | None] = mapped_column(String(1000))
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SyntheticCycle(Base):
    """Manually named nonclinical grouping, without a protocol schedule."""

    __tablename__ = "synthetic_cycles"
    __table_args__ = (UniqueConstraint("participant_id", "label"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SyntheticVisitRevision(Base):
    """Append-only visit status and links to preexisting factual records."""

    __tablename__ = "synthetic_visit_revisions"
    __table_args__ = (
        UniqueConstraint("visit_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_synthetic_visit_revision_positive"),
        CheckConstraint(
            "attendance IN ('unknown','attended','not_attended')",
            name="ck_synthetic_visit_attendance",
        ),
        CheckConstraint(
            "assessment_state IN ('unknown','recorded','declined','not_measured')",
            name="ck_synthetic_visit_assessment_state",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    visit_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    cycle_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("synthetic_cycles.id"), nullable=False
    )
    revision_no: Mapped[int] = mapped_column(nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    attendance: Mapped[str] = mapped_column(String(20), nullable=False)
    assessment_state: Mapped[str] = mapped_column(String(20), nullable=False)
    assessment_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("assessments.id"))
    training_session_ids: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    change_reason: Mapped[str | None] = mapped_column(String(500))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class TrainingFeedbackRevision(Base):
    __tablename__ = "training_feedback_revisions"
    __table_args__ = (
        UniqueConstraint("session_id", "revision_no"),
        CheckConstraint("revision_no > 0", name="ck_training_feedback_revision_positive"),
        CheckConstraint("state IN ('recorded','missing')", name="ck_training_feedback_state"),
        CheckConstraint("rpe IS NULL OR rpe BETWEEN 6 AND 20", name="ck_training_feedback_rpe"),
        CheckConstraint(
            "missing_reason IS NULL OR missing_reason IN "
            "('declined','interrupted','technical_failure','unknown')",
            name="ck_training_feedback_missing_reason",
        ),
        CheckConstraint(
            "(state = 'missing' AND missing_reason IS NOT NULL AND rpe IS NULL "
            "AND difficulty IS NULL AND support IS NULL AND fatigue IS NULL "
            "AND discomfort IS NULL AND notes IS NULL) OR "
            "(state = 'recorded' AND missing_reason IS NULL AND "
            "(rpe IS NOT NULL OR difficulty IS NOT NULL OR support IS NOT NULL "
            "OR fatigue IS NOT NULL OR discomfort IS NOT NULL OR notes IS NOT NULL))",
            name="ck_training_feedback_shape",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("training_sessions.id"), nullable=False
    )
    revision_no: Mapped[int] = mapped_column(nullable=False)
    state: Mapped[str] = mapped_column(String(16), nullable=False)
    missing_reason: Mapped[str | None] = mapped_column(String(32))
    rpe: Mapped[int | None] = mapped_column()
    difficulty: Mapped[str | None] = mapped_column(String(500))
    support: Mapped[str | None] = mapped_column(String(500))
    fatigue: Mapped[str | None] = mapped_column(String(500))
    discomfort: Mapped[str | None] = mapped_column(String(500))
    notes: Mapped[str | None] = mapped_column(String(1000))
    change_reason: Mapped[str | None] = mapped_column(String(500))
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class SafetyEvent(Base):
    """Unclassified observation; clinical review policy is not encoded here."""

    __tablename__ = "safety_events"
    __table_args__ = (Index("ix_safety_events_participant_time", "participant_id", "event_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id"), nullable=False
    )
    session_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("training_sessions.id"))
    event_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    description: Mapped[str] = mapped_column(String(2000), nullable=False)
    recorded_by: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class LoginSession(Base):
    __tablename__ = "login_sessions"
    __table_args__ = (Index("ix_login_sessions_user_id", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    csrf_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ApiToken(Base):
    """Bearer access/refresh credentials for non-browser clients; only SHA-256 hashes stored."""

    __tablename__ = "api_tokens"
    __table_args__ = (
        CheckConstraint("kind IN ('access','refresh')", name="ck_api_token_kind"),
        Index("ix_api_tokens_user_id", "user_id"),
        Index("ix_api_tokens_family_id", "family_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    family_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    rotated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LoginRateLimit(Base):
    __tablename__ = "login_rate_limits"
    __table_args__ = (CheckConstraint("failures >= 0", name="ck_login_rate_failures"),)

    key_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    failures: Mapped[int] = mapped_column(default=0, nullable=False)
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class AuditEvent(Base):
    __tablename__ = "audit_events"
    __table_args__ = (Index("ix_audit_events_actor_time", "actor_id", "occurred_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(40), nullable=False)
    resource_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    outcome: Mapped[str] = mapped_column(String(20), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
