"""One-request phone overview: one authorization decision and one audit row (ADR-0032).

Aggregates existing services only; unknown values stay null and nothing is inferred
(no completion rate, no RPE ceiling, no default grade).
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api import AuthContext, audit, current_auth
from app.clinical_api import published_patient_plan
from app.db import get_db
from app.demo_api import latest_grade
from app.intake_api import READ_ROLES
from app.models import (
    DemoPatientReportRevision,
    DemoRun,
    Participant,
    ParticipantAssignment,
    StudyAssignment,
)
from app.patient_api import PublicationView, publication_view
from app.patient_publication import VIDEO_STATUS, latest_publication
from app.patient_reports_api import PatientReportView, own_participant, report_history
from app.runtime import require_demo
from app.security import aware
from app.training import has_current_synthetic_consent

router = APIRouter(prefix="/api/v1", dependencies=[Depends(require_demo)])
RECENT_DAYS = 7


class PatientPlanSnapshot(BaseModel):
    decision_id: uuid.UUID
    policy_id: uuid.UUID
    publication_revision: int
    marker: Literal["DEMO_ONLY"]
    origin: str
    evidence_type: str
    selected_plan: dict
    functional_level: str | None
    quality_grade: str | None


class TeachingVideoView(BaseModel):
    """No reviewed teaching video is served by the backend yet."""

    available: bool
    status: Literal["awaiting_review"]


class RecentActivityView(BaseModel):
    """Observed counts of the patient's own reports; deliberately not a completion rate."""

    window_days: int
    reports: int
    performed: int


class PatientOverview(BaseModel):
    kind: Literal["patient"] = "patient"
    study_code: str
    consent_current: bool
    publication: PublicationView | None
    clinical_plan_state: Literal["published", "unavailable"]
    clinical_plan: PatientPlanSnapshot | None
    teaching_video: TeachingVideoView
    feedback_state: Literal["no_task", "not_recorded", "recorded"]
    latest_report: PatientReportView | None
    recent: RecentActivityView


class StaffParticipantSummary(BaseModel):
    id: uuid.UUID
    study_code: str
    grade: Literal["I", "II", "III", "IV", "UNASSESSED"] | None
    grade_rule_version: str | None
    run_status: (
        Literal["in_progress", "paused", "awaiting_feedback", "completed", "stopped"] | None
    )
    run_started_at: datetime | None


class StaffOverview(BaseModel):
    kind: Literal["staff"] = "staff"
    role: str
    participants: list[StaffParticipantSummary]


Overview = Annotated[PatientOverview | StaffOverview, Field(discriminator="kind")]


def patient_overview(db: Session, auth: AuthContext) -> PatientOverview:
    participant = own_participant(db, auth)
    consent = has_current_synthetic_consent(db, participant.id)
    latest = latest_publication(db, participant.id)
    publication = (
        publication_view(latest)
        if consent and latest is not None and latest.state == "published"
        else None
    )
    plan = published_patient_plan(db, participant) if consent else {"state": "unavailable"}
    revisions = report_history(db, participant.id)
    current: dict[uuid.UUID, DemoPatientReportRevision] = {}
    for row in revisions:  # newest first: the first revision seen per report is current
        current.setdefault(row.report_id, row)
    cutoff = datetime.now(timezone.utc) - timedelta(days=RECENT_DAYS)
    recent = [row for row in current.values() if aware(row.observed_at) >= cutoff]
    if publication is None:
        feedback_state = "no_task"
    elif any(row.publication_version == publication.version for row in current.values()):
        feedback_state = "recorded"
    else:
        feedback_state = "not_recorded"
    audit(db, "read", "overview", "allowed", auth.user.id, participant.id)
    db.commit()
    return PatientOverview(
        study_code=participant.study_code,
        consent_current=consent,
        publication=publication,
        clinical_plan_state=plan["state"],
        clinical_plan=plan.get("plan"),
        teaching_video=TeachingVideoView(available=False, status=VIDEO_STATUS),
        feedback_state=feedback_state,
        latest_report=revisions[0] if revisions else None,
        recent=RecentActivityView(
            window_days=RECENT_DAYS,
            reports=len(recent),
            performed=sum(row.activity_state == "performed" for row in recent),
        ),
    )


def staff_overview(db: Session, auth: AuthContext) -> StaffOverview:
    rows = db.scalars(
        select(Participant)
        .join(StudyAssignment, StudyAssignment.study_id == Participant.study_id)
        .join(ParticipantAssignment, ParticipantAssignment.participant_id == Participant.id)
        .where(
            StudyAssignment.user_id == auth.user.id,
            ParticipantAssignment.user_id == auth.user.id,
        )
        .order_by(Participant.study_code)
    ).all()
    summaries = []
    for row in rows:
        grade = latest_grade(db, row.id)
        run = db.scalar(
            select(DemoRun)
            .where(DemoRun.participant_id == row.id)
            .order_by(DemoRun.started_at.desc(), DemoRun.id.desc())
            .limit(1)
        )
        summaries.append(
            StaffParticipantSummary(
                id=row.id,
                study_code=row.study_code,
                grade=grade.functional_grade if grade else None,
                grade_rule_version=grade.rule_version if grade else None,
                run_status=run.status if run else None,
                run_started_at=aware(run.started_at) if run else None,
            )
        )
    audit(db, "read", "overview", "allowed", auth.user.id)
    db.commit()
    return StaffOverview(role=auth.user.role, participants=summaries)


@router.get("/me/overview", response_model=Overview)
def my_overview(
    auth: AuthContext = Depends(current_auth), db: Session = Depends(get_db)
) -> PatientOverview | StaffOverview:
    if auth.user.role == "patient":
        return patient_overview(db, auth)
    if auth.user.role in READ_ROLES:
        return staff_overview(db, auth)
    audit(db, "read", "overview", "denied", auth.user.id)
    db.commit()
    raise HTTPException(status_code=403, detail="access denied")
