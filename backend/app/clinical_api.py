"""Expert parameters → attributable AI decisions → frozen training and evaluation."""

import copy
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api import AuthContext, audit, authorized_participant, current_auth, require_csrf
from app.assessment import current_revision
from app.clinical_engine import (
    configuration_errors,
    decide,
    digest,
    evaluation,
    fit_regression,
    predict,
    score_pose,
)
from app.clinical_schemas import (
    ChangeWrite,
    DecisionWrite,
    EvaluateWrite,
    OverrideWrite,
    PolicyConfig,
    PolicyWrite,
    TrainWrite,
)
from app.db import get_db
from app.demo_api import require_demo_consent
from app.intake import reserve_write
from app.intake_api import READ_ROLES, idempotency_header
from app.models import (
    Assessment,
    AssessmentRevision,
    ClinicalChange,
    ClinicalDecision,
    ClinicalExperiment,
    ClinicalPolicy,
    Participant,
    PoseAnalysis,
    SppbMeasurement,
    Study,
    StudyAssignment,
    TrainingSession,
    utc_now,
)
from app.patient_reports_api import own_participant

router = APIRouter(prefix="/api/v1")
EXPERTS = {"clinician", "clinical_approver"}
PERFORMANCE_LIMIT = 100  # newest published reports; matches the workspace list caps


def study_scope(db, auth, study_id, *, write=False, expert=False):
    roles = EXPERTS if expert else READ_ROLES
    query = (
        select(Study)
        .join(StudyAssignment)
        .where(
            Study.id == study_id,
            StudyAssignment.user_id == auth.user.id,
        )
    )
    if write:
        query = query.with_for_update(of=Study)
    study = db.scalar(query) if auth.user.role in roles else None
    if study is None:
        audit(db, "access", "clinical_ai", "denied", auth.user.id, study_id)
        db.commit()
        raise HTTPException(403, "study access denied")
    return study


def participant_scope(db, auth, participant_id, *, write=False):
    participant = db.get(Participant, participant_id)
    if participant is None:
        audit(db, "access", "clinical_participant", "denied", auth.user.id, participant_id)
        db.commit()
        raise HTTPException(403, "participant access denied")
    study_scope(db, auth, participant.study_id, write=write)
    authorized_participant(
        db,
        auth,
        participant_id,
        allowed_roles=READ_ROLES,
        action="clinical_ai",
        audit_success=False,
        lock_for_write=write,
    )
    if not participant.study_code.startswith("SYN-"):
        raise HTTPException(403, "current runtime requires synthetic participants")
    if write:
        require_demo_consent(db, participant_id)
    return participant


def latest_change(db, study_id, **criteria):
    query = select(ClinicalChange).where(ClinicalChange.study_id == study_id)
    for key, value in criteria.items():
        column = getattr(ClinicalChange, key)
        query = query.where(column.is_not(None) if value == "any" else column == value)
    return db.scalar(query.order_by(ClinicalChange.revision_no.desc()).limit(1))


def change_revision(db, study_id):
    return (
        db.scalar(
            select(func.max(ClinicalChange.revision_no)).where(
                ClinicalChange.study_id == study_id,
            )
        )
        or 0
    )


def active_policy(db, study_id):
    event = latest_change(db, study_id, policy_id="any")
    return event.policy_id if event and event.operation == "activate" else None


def add_change(db, auth, study_id, operation, reason, *, record_id=None, **target):
    row = ClinicalChange(
        id=record_id or uuid.uuid4(),
        study_id=study_id,
        revision_no=change_revision(db, study_id) + 1,
        operation=operation,
        reason=reason,
        created_by=auth.user.id,
        **target,
    )
    db.add(row)
    db.flush()
    audit(db, operation, "clinical_ai", "allowed", auth.user.id, row.id)
    return row


def view(row, *, private=False):
    fields = {"id": row.id, "created_by": row.created_by, "created_at": row.created_at}
    if isinstance(row, ClinicalPolicy):
        fields.update(
            study_id=row.study_id,
            revision_no=row.revision_no,
            config=row.config,
            reason=row.reason,
            configuration_errors=configuration_errors(PolicyConfig(**row.config)),
        )
    elif isinstance(row, ClinicalDecision):
        fields.update(
            participant_id=row.participant_id,
            policy_id=row.policy_id,
            parent_id=row.parent_id,
            input_data=row.input_data,
            result=row.result,
        )
    elif isinstance(row, ClinicalChange):
        fields.update(
            study_id=row.study_id,
            revision_no=row.revision_no,
            operation=row.operation,
            policy_id=row.policy_id,
            decision_id=row.decision_id,
            experiment_id=row.experiment_id,
            reason=row.reason,
        )
    else:
        result = copy.deepcopy(row.result)
        if "split_groups" in result and not private:
            result["split_groups"] = {k: len(v) for k, v in result["split_groups"].items()}
        fields.update(study_id=row.study_id, kind=row.kind, result=result)
        if private:
            fields["input_data"] = row.input_data
    return fields


def replay(db, model, record_id):
    """Return the stored result of an idempotent retry.

    An authorization denial deep inside a write commits its audit row, and with it the
    already-reserved receipt. Such a key points at no resource; never answer it with a 500.
    """
    row = db.get(model, record_id)
    if row is None:
        raise HTTPException(409, "idempotency key belongs to a rejected request; use a new key")
    return view(row)


def current_assessment(db, auth, revision_id, *, participant_id=None):
    row = db.get(AssessmentRevision, revision_id)
    assessment = db.get(Assessment, row.assessment_id) if row else None
    if assessment is None or (participant_id and assessment.participant_id != participant_id):
        raise HTTPException(403, "assessment source denied")
    participant_scope(db, auth, assessment.participant_id)
    if (
        row.state != "confirmed"
        or row.validity != "valid"
        or current_revision(db, assessment.id).id != row.id
    ):
        raise HTTPException(422, "source must be the current valid confirmed assessment")
    return row, assessment


def check_decision_source(db, auth, row):
    source = row.input_data.get("assessment_revision_id")
    if source:
        current_assessment(db, auth, uuid.UUID(source), participant_id=row.participant_id)
    model_id = row.input_data.get("experiment_id")
    if model_id:
        policy = db.get(ClinicalPolicy, row.policy_id)
        event = latest_change(db, policy.study_id, experiment_id=uuid.UUID(model_id))
        if event is None or event.operation != "activate":
            raise HTTPException(409, "model was withdrawn; generate a fresh decision")


@router.get("/studies/{study_id}/clinical-ai")
def workspace(
    study_id: uuid.UUID, auth: AuthContext = Depends(current_auth), db: Session = Depends(get_db)
) -> dict:
    study = study_scope(db, auth, study_id)
    policies = list(
        db.scalars(
            select(ClinicalPolicy)
            .where(
                ClinicalPolicy.study_id == study_id,
            )
            .order_by(ClinicalPolicy.revision_no.desc())
        )
    )
    experiments = list(
        db.scalars(
            select(ClinicalExperiment)
            .where(
                ClinicalExperiment.study_id == study_id,
            )
            .order_by(ClinicalExperiment.created_at.desc())
            .limit(100)
        )
    )
    events = list(
        db.scalars(
            select(ClinicalChange)
            .where(
                ClinicalChange.study_id == study_id,
                ClinicalChange.decision_id.is_(None),
            )
            .order_by(ClinicalChange.revision_no.desc())
            .limit(100)
        )
    )
    result = {
        "study_id": study_id,
        "study_code": study.code,
        "active_policy_id": active_policy(db, study_id),
        "change_revision": change_revision(db, study_id),
        "policies": [view(r) for r in policies],
        "experiments": [view(r) for r in experiments],
        "changes": [view(r) for r in events],
    }
    audit(db, "read", "clinical_ai", "allowed", auth.user.id, study_id)
    db.commit()
    return result


@router.post("/studies/{study_id}/clinical-policies", status_code=201)
def create_policy(
    study_id: uuid.UUID,
    payload: PolicyWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "create", "clinical_policy", study_id)
    study_scope(db, auth, study_id, write=True, expert=True)
    record_id, fresh = reserve_write(db, auth.user.id, f"clinical_policy:{study_id}", key, payload)
    if not fresh:
        return replay(db, ClinicalPolicy, record_id)
    prior = (
        db.scalar(
            select(func.max(ClinicalPolicy.revision_no)).where(
                ClinicalPolicy.study_id == study_id,
            )
        )
        or 0
    )
    if prior != payload.expected_revision:
        raise HTTPException(409, "stale policy revision")
    row = ClinicalPolicy(
        id=record_id,
        study_id=study_id,
        revision_no=prior + 1,
        config=payload.config.model_dump(mode="json"),
        reason=payload.reason,
        created_by=auth.user.id,
    )
    db.add(row)
    audit(db, "create", "clinical_policy", "allowed", auth.user.id, row.id)
    db.commit()
    return view(row)


@router.post("/studies/{study_id}/clinical-changes", status_code=201)
def change(
    study_id: uuid.UUID,
    payload: ChangeWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "change", "clinical_ai", study_id)
    study_scope(db, auth, study_id, write=True, expert=True)
    # Reauthorize object-scoped targets before even replaying an old receipt.
    if payload.decision_id:
        source = db.get(ClinicalDecision, payload.decision_id)
        if source is None:
            raise HTTPException(403, "decision denied")
        participant = participant_scope(db, auth, source.participant_id, write=True)
        if participant.study_id != study_id:
            raise HTTPException(403, "decision scope denied")
    record_id, fresh = reserve_write(db, auth.user.id, f"clinical_change:{study_id}", key, payload)
    if not fresh:
        return replay(db, ClinicalChange, record_id)
    if payload.expected_revision != change_revision(db, study_id):
        raise HTTPException(409, "stale change revision")
    if payload.policy_id:
        row = db.get(ClinicalPolicy, payload.policy_id)
        if row is None or row.study_id != study_id:
            raise HTTPException(403, "policy scope denied")
        if payload.operation == "activate":
            errors = configuration_errors(PolicyConfig(**row.config))
            if errors:
                raise HTTPException(422, "; ".join(errors))
        elif active_policy(db, study_id) != row.id:
            raise HTTPException(409, "only the current active policy can be withdrawn")
    elif payload.decision_id:
        row = db.get(ClinicalDecision, payload.decision_id)
        if row is None:
            raise HTTPException(403, "decision denied")
        participant = participant_scope(db, auth, row.participant_id, write=True)
        if participant.study_id != study_id or payload.operation == "activate":
            raise HTTPException(403, "decision scope denied")
        if payload.operation == "publish" and (
            row.result["status"] != "generated" or active_policy(db, study_id) != row.policy_id
        ):
            raise HTTPException(422, "decision is unknown, blocked or uses an inactive policy")
        if payload.operation == "publish":
            check_decision_source(db, auth, row)
        elif payload.operation == "withdraw":
            latest = db.scalar(
                select(ClinicalChange)
                .join(ClinicalDecision)
                .where(
                    ClinicalDecision.participant_id == row.participant_id,
                )
                .order_by(ClinicalChange.revision_no.desc())
                .limit(1)
            )
            if latest and latest.decision_id != row.id:
                raise HTTPException(409, "a newer published decision exists; reload history")
    else:
        row = db.get(ClinicalExperiment, payload.experiment_id)
        if row is None or row.study_id != study_id:
            raise HTTPException(403, "experiment scope denied")
        if (row.kind == "model" and payload.operation == "publish") or (
            row.kind == "evaluation" and payload.operation == "activate"
        ):
            raise HTTPException(422, "activate models; publish evaluation reports")
        if (
            row.kind == "evaluation"
            and payload.operation == "publish"
            and (row.result.get("metrics") is None)
        ):
            raise HTTPException(422, "no measured metric to publish")
    event = add_change(
        db,
        auth,
        study_id,
        payload.operation,
        payload.reason,
        record_id=record_id,
        policy_id=payload.policy_id,
        decision_id=payload.decision_id,
        experiment_id=payload.experiment_id,
    )
    db.flush()
    db.commit()
    return view(event)


@router.post("/participants/{participant_id}/clinical-decisions", status_code=201)
def create_decision(
    participant_id: uuid.UUID,
    payload: DecisionWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "create", "clinical_decision", participant_id)
    participant = participant_scope(db, auth, participant_id, write=True)
    record_id, fresh = reserve_write(
        db, auth.user.id, f"clinical_decision:{participant_id}", key, payload
    )
    if not fresh:
        return replay(db, ClinicalDecision, record_id)
    policy = db.get(ClinicalPolicy, payload.policy_id)
    if (
        policy is None
        or policy.study_id != participant.study_id
        or active_policy(db, participant.study_id) != policy.id
    ):
        raise HTTPException(422, "select an active policy in this study")
    config = PolicyConfig(**policy.config)
    baseline = None
    if payload.assessment_revision_id:
        revision, _ = current_assessment(
            db, auth, payload.assessment_revision_id, participant_id=participant_id
        )
        if config.score_type != "sppb_total":
            raise HTTPException(422, "this policy requires pose evidence")
        score = baseline = revision.raw_value
    else:
        pose = db.get(PoseAnalysis, payload.pose_analysis_id)
        if pose is None or pose.participant_id != participant_id:
            raise HTTPException(403, "pose source denied")
        if config.score_type != "taiji_quality":
            raise HTTPException(422, "pose quality cannot be substituted for SPPB total")
        score = score_pose(config, pose.result)
    result = decide(config, score, payload.flags)
    if payload.experiment_id:
        model = db.get(ClinicalExperiment, payload.experiment_id)
        event = latest_change(db, participant.study_id, experiment_id=payload.experiment_id)
        if (
            model is None
            or model.study_id != participant.study_id
            or model.kind != "model"
            or event is None
            or event.operation != "activate"
        ):
            raise HTTPException(422, "model must be activated in this study")
        if baseline is None:
            raise HTTPException(422, "outcome model requires a confirmed SPPB baseline")
        for plan in result["plans"]:
            dose = plan["doses"].get("duration")
            minutes = dose["value"] if dose and dose["unit"] == "minutes" else None
            plan["predicted_sppb_delta"] = predict(model.result, [baseline, minutes])
        ranked = sorted(result["plans"], key=lambda p: p["predicted_sppb_delta"], reverse=True)
        result["model_comparison"] = {
            "model_id": str(model.id),
            "mode": payload.model_mode,
            "expert_default": result["plans"][0]["code"] if result["plans"] else None,
            "candidate_first": ranked[0]["code"] if ranked else None,
            "horizon_days": model.result["horizon_days"],
            "baseline_prediction": model.result["baseline_prediction"],
        }
        if payload.model_mode == "rank":
            result["plans"] = ranked
    result["selected_plan"] = result["plans"][0] if result["plans"] else None
    row = ClinicalDecision(
        id=record_id,
        participant_id=participant_id,
        policy_id=policy.id,
        input_data=payload.model_dump(mode="json"),
        result=result,
        created_by=auth.user.id,
    )
    db.add(row)
    db.flush()
    if config.mode == "automatic" and result["status"] == "generated":
        add_change(
            db, auth, participant.study_id, "publish", "生效自动策略生成并推送", decision_id=row.id
        )
    elif result["status"] != "generated":
        add_change(
            db,
            auth,
            participant.study_id,
            "withdraw",
            "新评估条件冲突或未知，暂停已有方案",
            decision_id=row.id,
        )
    audit(db, "create", "clinical_decision", "allowed", auth.user.id, row.id)
    db.commit()
    return view(row)


@router.get("/participants/{participant_id}/clinical-decisions")
def decisions(
    participant_id: uuid.UUID,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
) -> dict:
    participant = participant_scope(db, auth, participant_id)
    rows = list(
        db.scalars(
            select(ClinicalDecision)
            .where(
                ClinicalDecision.participant_id == participant_id,
            )
            .order_by(ClinicalDecision.created_at.desc())
            .limit(100)
        )
    )
    ids = [row.id for row in rows]
    events = (
        list(
            db.scalars(
                select(ClinicalChange)
                .where(
                    ClinicalChange.decision_id.in_(ids),
                )
                .order_by(ClinicalChange.revision_no)
            )
        )
        if ids
        else []
    )
    result = {
        "items": [view(row) for row in rows],
        "changes": [view(row) for row in events],
        "change_revision": change_revision(db, participant.study_id),
    }
    audit(db, "read", "clinical_decision", "allowed", auth.user.id, participant_id)
    db.commit()
    return result


@router.post("/clinical-decisions/{decision_id}/overrides", status_code=201)
def override(
    decision_id: uuid.UUID,
    payload: OverrideWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "override", "clinical_decision", decision_id)
    old = db.get(ClinicalDecision, decision_id)
    if old is None:
        raise HTTPException(403, "decision denied")
    participant = participant_scope(db, auth, old.participant_id, write=True)
    study_scope(db, auth, participant.study_id, expert=True)
    policy = db.get(ClinicalPolicy, old.policy_id)
    record_id, fresh = reserve_write(
        db, auth.user.id, f"clinical_override:{decision_id}", key, payload
    )
    if not fresh:
        return replay(db, ClinicalDecision, record_id)
    if active_policy(db, participant.study_id) != policy.id:
        raise HTTPException(409, "policy has changed; generate a fresh decision")
    check_decision_source(db, auth, old)
    plan = next((p for p in old.result["plans"] if p["code"] == payload.template_code), None)
    if plan is None or set(payload.doses) != set(plan["doses"]):
        raise HTTPException(422, "override must select an eligible plan and provide all doses")
    result = copy.deepcopy(old.result)
    selected = copy.deepcopy(plan)
    for name, value in payload.doses.items():
        dose = selected["doses"][name]
        if not dose["lower"] <= value <= dose["upper"]:
            raise HTTPException(422, "override exceeds configured bounds")
        dose["value"] = value
    selected.pop("predicted_sppb_delta", None)
    result.update(
        evidence_type="HUMAN_CONFIRMATION", selected_plan=selected, override_reason=payload.reason
    )
    row = ClinicalDecision(
        id=record_id,
        participant_id=old.participant_id,
        policy_id=old.policy_id,
        parent_id=old.id,
        input_data=old.input_data,
        result=result,
        created_by=auth.user.id,
    )
    db.add(row)
    db.flush()
    add_change(db, auth, participant.study_id, "publish", payload.reason, decision_id=row.id)
    db.commit()
    return view(row)


@router.post("/studies/{study_id}/clinical-models", status_code=201)
def train(
    study_id: uuid.UUID,
    payload: TrainWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "train", "clinical_model", study_id)
    study_scope(db, auth, study_id, write=True, expert=True)
    record_id, fresh = reserve_write(db, auth.user.id, f"clinical_train:{study_id}", key, payload)
    if not fresh:
        return replay(db, ClinicalExperiment, record_id)
    rows, pair_ids = [], set()
    for pair in payload.pairs:
        baseline, a = current_assessment(db, auth, pair.baseline_revision_id)
        followup, b = current_assessment(db, auth, pair.followup_revision_id)
        participant_scope(db, auth, a.participant_id, write=True)
        if (
            db.get(Participant, a.participant_id).study_id != study_id
            or a.participant_id != b.participant_id
            or pair.followup_revision_id in pair_ids
        ):
            raise HTTPException(422, "outcome pairs must be unique and from this study/object")
        pair_ids.add(pair.followup_revision_id)
        start = (
            baseline.performed_at.replace(tzinfo=timezone.utc)
            if (baseline.performed_at.tzinfo is None)
            else baseline.performed_at
        )
        end = (
            followup.performed_at.replace(tzinfo=timezone.utc)
            if (followup.performed_at.tzinfo is None)
            else followup.performed_at
        )
        if not start < end <= utc_now():
            raise HTTPException(422, "followup must occur after baseline and not in the future")
        if abs((end - start).total_seconds() / 86400 - payload.horizon_days) > (
            payload.tolerance_days
        ):
            raise HTTPException(422, "outcome is outside the specified followup window")
        minutes = None
        if pair.decision_id:
            decision = db.get(ClinicalDecision, pair.decision_id)
            if decision is None or decision.participant_id != a.participant_id:
                raise HTTPException(403, "training decision source denied")
            created = (
                decision.created_at.replace(tzinfo=timezone.utc)
                if (decision.created_at.tzinfo is None)
                else decision.created_at
            )
            if (
                decision.input_data.get("assessment_revision_id") != str(baseline.id)
                or created >= end
            ):
                raise HTTPException(422, "plan must reference this baseline and precede outcome")
            plan = decision.result.get("selected_plan")
            dose = plan["doses"].get("duration") if plan else None
            minutes = dose["value"] if dose and dose["unit"] == "minutes" else None
            start = max(start, created)
        actual_minutes = None
        if pair.training_session_id:
            session = db.get(TrainingSession, pair.training_session_id)
            if session is None or session.participant_id != a.participant_id:
                raise HTTPException(403, "training observation source denied")
            session_at = (
                session.session_at.replace(tzinfo=timezone.utc)
                if (session.session_at.tzinfo is None)
                else session.session_at
            )
            if not start <= session_at <= end:
                raise HTTPException(422, "training observation is outside this outcome window")
            actual_minutes = session.actual_minutes
        rows.append(
            {
                "participant_id": str(a.participant_id),
                "baseline_revision_id": str(baseline.id),
                "followup_revision_id": str(followup.id),
                "feature_at": start.isoformat(),
                "outcome_at": end.isoformat(),
                "features": [baseline.raw_value, minutes],
                "target": followup.raw_value - baseline.raw_value,
                "actual_minutes": actual_minutes,
                "training_session_id": str(pair.training_session_id)
                if pair.training_session_id
                else None,
            }
        )
    try:
        result = fit_regression(rows, payload.seed, payload.alpha, payload.split)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    result.update(horizon_days=payload.horizon_days, tolerance_days=payload.tolerance_days)
    result["model_sha256"] = digest(result)
    row = ClinicalExperiment(
        id=record_id,
        study_id=study_id,
        kind="model",
        input_data={
            "request": payload.model_dump(mode="json"),
            "snapshot": rows,
            "frozen_at": datetime.now(timezone.utc).isoformat(),
        },
        result=result,
        created_by=auth.user.id,
    )
    db.add(row)
    audit(db, "train", "clinical_model", "allowed", auth.user.id, row.id)
    db.commit()
    return view(row)


@router.post("/studies/{study_id}/clinical-evaluations", status_code=201)
def evaluate(
    study_id: uuid.UUID,
    payload: EvaluateWrite,
    request: Request,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
    key: str = Depends(idempotency_header),
) -> dict:
    require_csrf(request, auth, db, "evaluate", "clinical_evaluation", study_id)
    study_scope(db, auth, study_id, write=True, expert=True)
    record_id, fresh = reserve_write(db, auth.user.id, f"clinical_eval:{study_id}", key, payload)
    if not fresh:
        return replay(db, ClinicalExperiment, record_id)
    items, seen, kinds, policies, models, score_types = [], set(), set(), set(), set(), set()
    for item in payload.items:
        violations = []
        if item.decision_id:
            row = db.get(ClinicalDecision, item.decision_id)
            if row is None:
                raise HTTPException(403, "decision reference denied")
            participant = participant_scope(db, auth, row.participant_id, write=True)
            policies.add(str(row.policy_id))
            if item.template_code is not None:
                prediction = row.result.get("selected_plan")
                reference = {
                    "code": item.template_code,
                    "doses": {name: dose.model_dump() for name, dose in item.doses.items()},
                }
                kinds.add("plan")
                if prediction:
                    config = PolicyConfig(**db.get(ClinicalPolicy, row.policy_id).config)
                    allowed = decide(config, row.result["score"], row.input_data["flags"])["plans"]
                    template = next((p for p in allowed if p["code"] == prediction["code"]), None)
                    if template is None:
                        violations.append("template_or_exclusion")
                    else:
                        if template["doses"].keys() != prediction["doses"].keys():
                            violations.append("dose_keys")
                        for name, dose in prediction["doses"].items():
                            bound = template["doses"].get(name)
                            if (
                                bound is None
                                or dose["unit"] != bound["unit"]
                                or not (bound["lower"] <= dose["value"] <= bound["upper"])
                            ):
                                violations.append("dose_bounds")
            else:
                prediction = row.result.get("functional_level") or row.result.get("quality_grade")
                reference = item.grade
                kinds.add("grading")
                score_types.add(row.result["score_type"])
            if row.result["evidence_type"] == "HUMAN_CONFIRMATION":
                raise HTTPException(422, "evaluate original AI decisions, not human overrides")
            model_id = row.input_data.get("experiment_id")
            if model_id:
                models.add(model_id)
                model = db.get(ClinicalExperiment, uuid.UUID(model_id))
                training = model.result["split_groups"]
                if str(participant.id) in training["train"] + training["validation"]:
                    raise HTTPException(422, "evaluation participant was used for model fitting")
        else:
            row = db.get(SppbMeasurement, item.measurement_id)
            pose = db.get(PoseAnalysis, row.source_analysis_id) if row else None
            if pose is None:
                raise HTTPException(403, "measurement reference denied")
            participant = participant_scope(db, auth, pose.participant_id, write=True)
            prediction, reference = row.result["elapsed_seconds"], item.seconds
            kinds.add("timing")
        if participant.study_id != study_id or participant.id in seen:
            raise HTTPException(422, "one independent reference per study participant is required")
        seen.add(participant.id)
        items.append(
            {
                "participant_id": str(participant.id),
                "prediction": prediction,
                "reference": reference,
                "scenario": item.scenario,
                "rule_violations": violations,
            }
        )
    if (
        len(kinds) != 1
        or len(score_types) > 1
        or (
            ("grading" in kinds or "plan" in kinds)
            and payload.reference_method != "independent_expert_annotation"
        )
    ):
        raise HTTPException(422, "use one evaluation task and matching independent reference")
    result = evaluation(items)
    result.update(
        title=payload.title, reference_method=payload.reference_method, task=next(iter(kinds))
    )
    result.update(
        algorithm_version="clinical-evaluation-v1",
        dataset_sha256=digest(items),
        policy_versions=sorted(policies),
        model_versions=sorted(models),
        metric_denominator="assessable_only",
    )
    row = ClinicalExperiment(
        id=record_id,
        study_id=study_id,
        kind="evaluation",
        input_data={"request": payload.model_dump(mode="json"), "snapshot": items},
        result=result,
        created_by=auth.user.id,
    )
    db.add(row)
    audit(db, "evaluate", "clinical_evaluation", "allowed", auth.user.id, row.id)
    db.commit()
    return view(row)


@router.get("/studies/{study_id}/clinical-performance")
def performance(
    study_id: uuid.UUID, auth: AuthContext = Depends(current_auth), db: Session = Depends(get_db)
) -> dict:
    study_scope(db, auth, study_id)
    # One query: each report's latest change event (revision_no is unique per study).
    latest = (
        select(
            ClinicalChange.experiment_id.label("experiment_id"),
            func.max(ClinicalChange.revision_no).label("revision_no"),
        )
        .where(
            ClinicalChange.study_id == study_id,
            ClinicalChange.experiment_id.is_not(None),
        )
        .group_by(ClinicalChange.experiment_id)
        .subquery()
    )
    rows = db.execute(
        select(ClinicalExperiment, ClinicalChange.revision_no)
        .join(latest, latest.c.experiment_id == ClinicalExperiment.id)
        .join(
            ClinicalChange,
            (ClinicalChange.study_id == study_id)
            & (ClinicalChange.revision_no == latest.c.revision_no),
        )
        .where(
            ClinicalExperiment.study_id == study_id,
            ClinicalExperiment.kind == "evaluation",
            ClinicalChange.operation == "publish",
        )
        .order_by(ClinicalExperiment.created_at.desc(), ClinicalExperiment.id)
        .limit(PERFORMANCE_LIMIT)
    ).all()
    published = [
        {
            "report_id": row.id,
            "created_at": row.created_at,
            "result": row.result,
            "publication_revision": revision_no,
        }
        for row, revision_no in rows
    ]
    audit(db, "read", "clinical_performance", "allowed", auth.user.id, study_id)
    db.commit()
    return {"status": "measured_synthetic" if published else "unverified", "reports": published}


@router.get("/clinical-experiments/{experiment_id}")
def experiment_detail(
    experiment_id: uuid.UUID,
    auth: AuthContext = Depends(current_auth),
    db: Session = Depends(get_db),
) -> dict:
    row = db.get(ClinicalExperiment, experiment_id)
    if row is None:
        raise HTTPException(403, "experiment denied")
    study_scope(db, auth, row.study_id)
    for item in row.input_data["snapshot"]:
        participant_scope(db, auth, uuid.UUID(item["participant_id"]))
    audit(db, "read", "clinical_experiment", "allowed", auth.user.id, row.id)
    result = view(row, private=True)
    db.commit()
    return result


def published_patient_plan(db: Session, participant: Participant) -> dict:
    """Current usable published plan snapshot for one participant; no audit or commit."""
    event = db.scalar(
        select(ClinicalChange)
        .join(ClinicalDecision)
        .where(
            ClinicalDecision.participant_id == participant.id,
        )
        .order_by(ClinicalChange.revision_no.desc())
        .limit(1)
    )
    row = db.get(ClinicalDecision, event.decision_id) if event else None
    usable = (
        row
        and event.operation == "publish"
        and active_policy(db, participant.study_id) == row.policy_id
    )
    if usable and row.input_data.get("experiment_id"):
        model_event = latest_change(
            db, participant.study_id, experiment_id=uuid.UUID(row.input_data["experiment_id"])
        )
        usable = model_event is not None and model_event.operation == "activate"
    if usable and row.input_data.get("assessment_revision_id"):
        revision = db.get(AssessmentRevision, uuid.UUID(row.input_data["assessment_revision_id"]))
        usable = (
            revision is not None
            and revision.validity == "valid"
            and current_revision(db, revision.assessment_id).id == revision.id
        )
    result = {"state": "published" if usable else "unavailable", "plan": None}
    if usable:
        result["plan"] = {
            "decision_id": row.id,
            "policy_id": row.policy_id,
            "publication_revision": event.revision_no,
            "marker": "DEMO_ONLY",
            "origin": row.result["origin"],
            "evidence_type": row.result["evidence_type"],
            "selected_plan": row.result["selected_plan"],
            "functional_level": row.result["functional_level"],
            "quality_grade": row.result["quality_grade"],
        }
    return result


@router.get("/patient/clinical-plan")
def patient_plan(auth: AuthContext = Depends(current_auth), db: Session = Depends(get_db)) -> dict:
    if auth.user.role != "patient":
        raise HTTPException(403, "patient scope required")
    participant = own_participant(db, auth)
    require_demo_consent(db, participant.id)
    result = published_patient_plan(db, participant)
    audit(db, "read", "patient_clinical_plan", "allowed", auth.user.id, participant.id)
    db.commit()
    return result
