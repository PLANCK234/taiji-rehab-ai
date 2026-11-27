"""Versioned expert configuration, source-backed decisions, training and measured reports."""

import copy
import json
import subprocess
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.clinical_engine import (
    configuration_errors,
    decide,
    digest,
    evaluation,
    fit_regression,
    predict,
)
from app.clinical_schemas import DecisionWrite, PolicyConfig
from app.models import (
    Assessment,
    AssessmentRevision,
    ClinicalChange,
    ClinicalDecision,
    DemoPatientBinding,
    Participant,
    ParticipantAssignment,
    PoseAnalysis,
    User,
)
from app.security import password_hash
from tests.test_training_observations import consent, headers, login, training_api  # noqa: F401


def config():
    return {
        "title": "合成配置测试",
        "origin": "SIMULATION",
        "source_reference": "SYN-TEST",
        "mode": "automatic",
        "seed": 42,
        "score_type": "sppb_total",
        "bands": [
            {"grade": grade, "lower": lo, "upper": hi}
            for grade, lo, hi in [("I", 10, 12), ("II", 7, 9), ("III", 4, 6), ("IV", 0, 3)]
        ],
        "templates": [
            {
                "code": "SYN-A",
                "title": "合成动作A",
                "grades": ["I", "II", "III"],
                "actions": ["合成动作，仅验证软件"],
                "doses": {"duration": {"unit": "minutes", "lower": 0, "upper": 1, "value": 0.5}},
                "exclusion_flags": ["test_exclusion"],
            }
        ],
    }


def assessment(engine, pid, uid, value, at, kind="baseline"):
    with Session(engine) as db:
        row = Assessment(
            participant_id=pid, visit_kind=kind, protocol_version="SYN-CLINICAL-V1", created_by=uid
        )
        db.add(row)
        db.flush()
        revision = AssessmentRevision(
            assessment_id=row.id,
            revision_no=1,
            state="confirmed",
            metric_code="sppb_total",
            raw_value=value,
            unit="points",
            validity="valid",
            performed_at=at,
            source="manual_staff_entry",
            recorded_by=uid,
        )
        db.add(revision)
        db.flush()
        result = str(revision.id)
        db.commit()
        return result


def setup(api_fixture):
    client, engine, pid, uid = api_fixture
    login(client, "clinician")
    consent(engine, pid, uid)
    with Session(engine) as db:
        study_id = str(db.get(Participant, pid).study_id)
    return client, engine, pid, uid, study_id


def activate(client, sid, **target):
    revision = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()["change_revision"]
    response = client.post(
        f"/api/v1/studies/{sid}/clinical-changes",
        headers=headers(client),
        json={
            "expected_revision": revision,
            "operation": "activate",
            "reason": "合成专家版本测试",
            **target,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def policy(client, sid):
    response = client.post(
        f"/api/v1/studies/{sid}/clinical-policies",
        headers=headers(client),
        json={"expected_revision": 0, "config": config(), "reason": "测试配置"},
    )
    assert response.status_code == 201, response.text
    activate(client, sid, policy_id=response.json()["id"])
    return response.json()


def test_rule_unknown_zero_conflicts_and_source_separation():
    configuration = PolicyConfig(**config())
    assert configuration_errors(configuration) == []
    assert decide(configuration, None, {})["score"] is None
    assert decide(configuration, 0, {})["functional_level"] == "IV"
    assert decide(configuration, 8, {})["status"] == "unknown"
    assert decide(configuration, 8, {"test_exclusion": True})["status"] == "blocked"
    result = decide(configuration, 8, {"test_exclusion": False})
    assert result["status"] == "generated" and result["functional_level"] == "II"
    assert result["rule_evidence_type"] == "DEMO_RULE"
    configuration.bands[0].lower = None
    assert configuration_errors(configuration)


def test_regression_reproducible_groups_time_and_train_only_preprocessing():
    rows = [
        {
            "participant_id": str(i),
            "features": [3 + i, None],
            "target": 1.0,
            "feature_at": f"2026-0{i + 1}-01",
            "outcome_at": f"2026-0{i + 1}-08",
        }
        for i in range(5)
    ]
    a = fit_regression(rows, 7, 0.1, "grouped_temporal")
    assert a == fit_regression(rows, 7, 0.1, "grouped_temporal")
    assert a["means"][0] == 4
    assert set(a["split_groups"]["train"]).isdisjoint(a["split_groups"]["test"])
    assert predict(a, [4, 0]) == predict(a, [4, 100])  # no learned dose evidence
    broken = copy.deepcopy(rows)
    broken[0]["outcome_at"] = "2026-12-31"
    with pytest.raises(ValueError, match="时间队列重叠"):
        fit_regression(broken, 7, 0.1, "grouped_temporal")


def test_actual_metrics_do_not_treat_unknown_as_success():
    items = [
        {"reference": "I", "prediction": "I", "scenario": "front"},
        {"reference": "II", "prediction": "III", "scenario": "side"},
        {"reference": "I", "prediction": None, "scenario": "occluded"},
    ]
    report = evaluation(items)
    assert report["metrics"]["accuracy"] == 0.5
    assert report["assessable_rate"] == pytest.approx(2 / 3)
    assert report["subgroups"]["occluded"]["metrics"] is None
    assert report["metrics"]["accuracy_ci95"][0] < 0.5 < report["metrics"]["accuracy_ci95"][1]


def test_independent_plan_agreement_preserves_units_and_unknown():
    reference = {"code": "A", "doses": {"duration": {"unit": "minutes", "value": 0}}}
    prediction = {"code": "A", "doses": {"duration": {"unit": "minutes", "value": 0.5}}}
    items = [
        {
            "reference": reference,
            "prediction": prediction,
            "scenario": "front",
            "rule_violations": [],
        },
        {"reference": reference, "prediction": None, "scenario": "occluded"},
    ]
    report = evaluation(items)
    assert report["assessable_rate"] == 0.5
    assert report["metrics"]["template_agreement"] == 1
    assert report["metrics"]["exact_plan_agreement"] == 0
    assert report["metrics"]["dose_errors"] == [
        {"name": "duration", "unit": "minutes", "n": 1, "mae": 0.5}
    ]
    items[0]["prediction"]["doses"]["duration"]["unit"] = "seconds"
    report = evaluation(items)
    assert report["metrics"]["dose_missing_or_incompatible"] == 1
    assert report["metrics"]["dose_errors"] == []


@pytest.mark.parametrize("flag", [0, 1, "false", "true", "unknown"])
def test_flags_require_explicit_boolean_or_unknown(flag):
    with pytest.raises(ValidationError):
        DecisionWrite(
            policy_id=uuid.uuid4(), assessment_revision_id=uuid.uuid4(), flags={"x": flag}
        )


def test_train_only_preprocessing_and_cli_snapshot_integrity(tmp_path):
    rows = [
        {
            "participant_id": str(i),
            "features": [3 + i, i],
            "target": float(i),
            "feature_at": f"2026-0{i + 1}-01",
            "outcome_at": f"2026-0{i + 1}-08",
        }
        for i in range(5)
    ]
    model = fit_regression(rows, 7, 0.1, "grouped_temporal")
    perturbed = copy.deepcopy(rows)
    perturbed[-1]["features"] = [10000, 20000]
    perturbed[-1]["target"] = -10000
    changed = fit_regression(perturbed, 7, 0.1, "grouped_temporal")
    assert changed["weights"] == model["weights"]
    assert changed["means"] == model["means"]
    source, output = tmp_path / "snapshot.json", tmp_path / "model.json"
    document = {
        "input_data": {
            "snapshot": rows,
            "request": {"seed": 7, "alpha": 0.1, "split": "grouped_temporal", "horizon_days": 7},
        },
        "result": {"snapshot_sha256": digest(rows)},
    }
    source.write_text(json.dumps(document), encoding="utf-8")
    command = [sys.executable, "-m", "ml.clinical_train", str(source), str(output)]
    root = Path(__file__).resolve().parents[2]
    replay = subprocess.run(command, cwd=root, capture_output=True, text=True)
    assert replay.returncode == 0, replay.stderr
    assert json.loads(output.read_text(encoding="utf-8"))["weights"] == model["weights"]
    document["input_data"]["snapshot"][0]["target"] = 11
    source.write_text(json.dumps(document), encoding="utf-8")
    rejected = subprocess.run(command, cwd=root, capture_output=True, text=True)
    assert rejected.returncode != 0 and "snapshot hash mismatch" in rejected.stderr


def test_new_conflicting_evaluation_suspends_old_publication(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    configured = policy(client, sid)
    baseline = assessment(engine, pid, uid, 8, datetime(2026, 1, 1, tzinfo=timezone.utc))
    path = f"/api/v1/participants/{pid}/clinical-decisions"
    payload = {
        "policy_id": configured["id"],
        "assessment_revision_id": baseline,
        "flags": {"test_exclusion": False},
    }
    first = client.post(path, headers=headers(client), json=payload)
    assert first.status_code == 201, first.text
    blocked = client.post(
        path, headers=headers(client), json={**payload, "flags": {"test_exclusion": True}}
    )
    assert blocked.status_code == 201 and blocked.json()["result"]["status"] == "blocked"
    with Session(engine) as db:
        event = db.scalar(select(ClinicalChange).order_by(ClinicalChange.revision_no.desc()))
        assert event.operation == "withdraw" and str(event.decision_id) == blocked.json()["id"]
    fresh = client.post(path, headers=headers(client), json=payload)
    assert fresh.status_code == 201 and fresh.json()["id"] != first.json()["id"]
    # Correcting the source invalidates old results, including explicit republication.
    with Session(engine) as db:
        original = db.get(AssessmentRevision, uuid.UUID(baseline))
        db.add(
            AssessmentRevision(
                assessment_id=original.assessment_id,
                revision_no=2,
                state="confirmed",
                metric_code="sppb_total",
                raw_value=6,
                unit="points",
                validity="valid",
                performed_at=original.performed_at,
                source="manual_staff_entry",
                recorded_by=uid,
            )
        )
        db.commit()
    revision = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()["change_revision"]
    republish = client.post(
        f"/api/v1/studies/{sid}/clinical-changes",
        headers=headers(client),
        json={
            "expected_revision": revision,
            "operation": "publish",
            "decision_id": fresh.json()["id"],
            "reason": "旧来源不应重新发布",
        },
    )
    assert republish.status_code == 422


def test_stored_pose_drives_linear_quality_without_fabricating_sppb(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    configured = config()
    configured["score_type"] = "taiji_quality"
    configured["pose_intercept"] = 0
    configured["pose_terms"] = [{"joint": "left_knee", "metric": "range_p05_p95_deg", "weight": 2}]
    configured["bands"] = [
        {"grade": grade, "lower": lo, "upper": hi, "stage": "合成测试阶段"}
        for grade, lo, hi in [("I", 75, 100), ("II", 50, 75), ("III", 25, 50), ("IV", 0, 25)]
    ]
    saved = client.post(
        f"/api/v1/studies/{sid}/clinical-policies",
        headers=headers(client),
        json={"expected_revision": 0, "config": configured, "reason": "合成动作质量测试"},
    )
    assert saved.status_code == 201, saved.text
    activate(client, sid, policy_id=saved.json()["id"])
    with Session(engine) as db:
        pose = PoseAnalysis(
            participant_id=pid,
            input_data={"source": "synthetic_fixture"},
            input_sha256="0" * 64,
            algorithm_version="pose-geometry-v3",
            result={"metrics": {"left_knee": {"range_p05_p95_deg": 30}}},
            created_by=uid,
        )
        unknown = PoseAnalysis(
            participant_id=pid,
            input_data={"source": "synthetic_unknown"},
            input_sha256="1" * 64,
            algorithm_version="pose-geometry-v3",
            result={"metrics": {"left_knee": {"range_p05_p95_deg": None}}},
            created_by=uid,
        )
        db.add_all([pose, unknown])
        db.flush()
        pose_id, unknown_id = str(pose.id), str(unknown.id)
        db.commit()
    payload = {
        "policy_id": saved.json()["id"],
        "pose_analysis_id": pose_id,
        "flags": {"test_exclusion": False},
    }
    path = f"/api/v1/participants/{pid}/clinical-decisions"
    measured = client.post(path, headers=headers(client), json=payload)
    assert measured.status_code == 201, measured.text
    result = measured.json()["result"]
    assert result["score"] == 60 and result["quality_grade"] == "II"
    assert result["functional_level"] is None and result["stage"] == "合成测试阶段"
    missing = client.post(
        path, headers=headers(client), json={**payload, "pose_analysis_id": unknown_id}
    )
    assert missing.status_code == 201 and missing.json()["result"]["score"] is None
    assert missing.json()["result"]["status"] == "unknown"


def test_policy_decision_override_patient_withdraw_and_history(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    configured = policy(client, sid)
    baseline = assessment(engine, pid, uid, 8, datetime(2026, 1, 1, tzinfo=timezone.utc))
    path = f"/api/v1/participants/{pid}/clinical-decisions"
    payload = {
        "policy_id": configured["id"],
        "assessment_revision_id": baseline,
        "flags": {"test_exclusion": False},
    }
    key = str(uuid.uuid4())
    saved = client.post(path, headers=headers(client, key), json=payload)
    assert saved.status_code == 201, saved.text
    original = saved.json()
    assert original["result"]["selected_plan"]["doses"]["duration"]["value"] == 0.5
    assert (
        client.post(path, headers=headers(client, key), json=payload).json()["id"] == original["id"]
    )
    changed = client.post(
        f"/api/v1/clinical-decisions/{original['id']}/overrides",
        headers=headers(client),
        json={"template_code": "SYN-A", "doses": {"duration": 0}, "reason": "明确零值覆盖测试"},
    )
    assert changed.status_code == 201, changed.text
    assert changed.json()["result"]["evidence_type"] == "HUMAN_CONFIRMATION"
    assert client.get(path).json()["items"][1]["result"] == original["result"]
    bad = client.post(
        f"/api/v1/clinical-decisions/{original['id']}/overrides",
        headers=headers(client),
        json={"template_code": "SYN-A", "doses": {"duration": 2}, "reason": "越界测试"},
    )
    assert bad.status_code == 422
    with Session(engine) as db:
        patient = User(
            email="training-patient@example.org",
            role="patient",
            password_hash=password_hash.hash("synthetic-training-password"),
        )
        db.add(patient)
        db.flush()
        db.add(DemoPatientBinding(user_id=patient.id, participant_id=pid))
        db.commit()
    login(client, "patient")
    portal = client.get("/api/v1/patient/clinical-plan")
    assert portal.status_code == 200, portal.text
    assert portal.json()["plan"]["selected_plan"]["doses"]["duration"]["value"] == 0
    assert client.get(f"/api/v1/studies/{sid}/clinical-ai").status_code == 403
    login(client, "clinician")
    revision = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()["change_revision"]
    withdrawn = client.post(
        f"/api/v1/studies/{sid}/clinical-changes",
        headers=headers(client),
        json={
            "expected_revision": revision,
            "policy_id": configured["id"],
            "operation": "withdraw",
            "reason": "撤回测试",
        },
    )
    assert withdrawn.status_code == 201, withdrawn.text
    login(client, "patient")
    assert client.get("/api/v1/patient/clinical-plan").json()["plan"] is None
    with Session(engine) as db:
        assert len(list(db.scalars(select(ClinicalDecision)))) == 2


def test_training_and_independent_evaluation_persist_actual_sources(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    configured = policy(client, sid)
    pairs = []
    decisions = []
    for i in range(4):
        with Session(engine) as db:
            participant = Participant(study_id=uuid.UUID(sid), study_code=f"SYN-ML-{i}")
            db.add(participant)
            db.flush()
            other_id = participant.id
            db.add(ParticipantAssignment(user_id=uid, participant_id=other_id))
            db.commit()
        consent(engine, other_id, uid)
        start = datetime(2026, 1, 1, tzinfo=timezone.utc) + timedelta(days=30 * i)
        before = assessment(engine, other_id, uid, 8, start)
        after = assessment(engine, other_id, uid, 9, start + timedelta(days=7), "revisit")
        pairs.append({"baseline_revision_id": before, "followup_revision_id": after})
        response = client.post(
            f"/api/v1/participants/{other_id}/clinical-decisions",
            headers=headers(client),
            json={
                "policy_id": configured["id"],
                "assessment_revision_id": before,
                "flags": {"test_exclusion": False},
            },
        )
        assert response.status_code == 201, response.text
        decisions.append(response.json()["id"])
    request = {"pairs": pairs, "horizon_days": 7, "seed": 42, "split": "grouped_temporal"}
    trained = client.post(
        f"/api/v1/studies/{sid}/clinical-models", headers=headers(client), json=request
    )
    assert trained.status_code == 201, trained.text
    assert trained.json()["result"]["metrics"]["test"]["n"] == 1
    assert trained.json()["result"]["horizon_days"] == 7
    activate(client, sid, experiment_id=trained.json()["id"])
    assert (
        client.get(f"/api/v1/studies/{sid}/clinical-performance").json()["status"] == "unverified"
    )
    evaluated = client.post(
        f"/api/v1/studies/{sid}/clinical-evaluations",
        headers=headers(client),
        json={
            "title": "合成独立标签测试",
            "reference_method": "independent_expert_annotation",
            "items": [{"decision_id": d, "grade": "II", "scenario": "front"} for d in decisions],
        },
    )
    assert evaluated.status_code == 201, evaluated.text
    assert evaluated.json()["result"]["metrics"]["accuracy"] == 1
    version = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()["change_revision"]
    publication = client.post(
        f"/api/v1/studies/{sid}/clinical-changes",
        headers=headers(client),
        json={
            "expected_revision": version,
            "operation": "publish",
            "experiment_id": evaluated.json()["id"],
            "reason": "发布合成报告测试",
        },
    )
    assert publication.status_code == 201, publication.text
    report = client.get(f"/api/v1/studies/{sid}/clinical-performance").json()
    assert report["status"] == "measured_synthetic"
    assert "snapshot" not in str(report)


def test_permissions_stale_revision_missing_configuration_and_consent(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    empty = config()
    empty["bands"][0]["lower"] = None
    write = {"expected_revision": 0, "config": empty, "reason": "空参数草稿"}
    path = f"/api/v1/studies/{sid}/clinical-policies"
    assert (
        client.post(path, json=write, headers={"Idempotency-Key": str(uuid.uuid4())}).status_code
        == 403
    )
    draft = client.post(path, json=write, headers=headers(client))
    assert draft.status_code == 201
    assert (
        client.post(
            f"/api/v1/studies/{sid}/clinical-changes",
            headers=headers(client),
            json={
                "expected_revision": 0,
                "operation": "activate",
                "policy_id": draft.json()["id"],
                "reason": "空参数不能生效",
            },
        ).status_code
        == 422
    )
    assert client.post(path, json=write, headers=headers(client)).status_code == 409
    with Session(engine) as db:
        db.get(User, uid).role = "research_assistant"
        db.commit()
    assert client.post(path, json=write, headers=headers(client)).status_code == 403
    login(client, "outsider")
    # Same study but no participant assignment cannot inspect/create that object's decision.
    assert client.get(f"/api/v1/participants/{pid}/clinical-decisions").status_code == 403
    login(client, "clinician")
    with Session(engine) as db:
        db.get(User, uid).role = "clinician"
        db.commit()
    consent(engine, pid, uid, decision="withdrawn")
    assert (
        client.post(
            f"/api/v1/participants/{pid}/clinical-decisions",
            headers=headers(client),
            json={"policy_id": draft.json()["id"], "assessment_revision_id": str(uuid.uuid4())},
        ).status_code
        == 403
    )
    with Session(engine) as db:
        assert len(list(db.scalars(select(ClinicalChange)))) == 0
