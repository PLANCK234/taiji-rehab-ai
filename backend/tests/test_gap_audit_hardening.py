"""2026-12-08 gap audit: regression tests for previously untested or fragile paths."""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import event, select
from sqlalchemy.orm import Session

from app.models import (
    AuditEvent,
    ClinicalChange,
    ClinicalExperiment,
    Participant,
    Study,
    User,
)
from app.security import password_hash
from tests.test_auth_scope import login as admin_login
from tests.test_auth_scope import seeded_api  # noqa: F401
from tests.test_clinical_ai import assessment, setup
from tests.test_training_observations import consent, headers, training_api  # noqa: F401


def unassigned_participant(engine, study_id, uid, code):
    """Same study, but the clinician has no participant assignment."""
    with Session(engine) as db:
        row = Participant(study_id=uuid.UUID(study_id), study_code=code)
        db.add(row)
        db.flush()
        pid = row.id
        db.commit()
    consent(engine, pid, uid)
    return pid


def test_rejected_training_key_replays_as_409_not_500(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    hidden = unassigned_participant(engine, sid, uid, "SYN-HIDDEN-1")
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    pair = {
        "baseline_revision_id": assessment(engine, hidden, uid, 8, start),
        "followup_revision_id": assessment(
            engine, hidden, uid, 9, start + timedelta(days=7), "revisit"
        ),
    }
    request = {"pairs": [pair] * 3, "horizon_days": 7}
    key = str(uuid.uuid4())
    path = f"/api/v1/studies/{sid}/clinical-models"
    denied = client.post(path, headers=headers(client, key), json=request)
    assert denied.status_code == 403
    # The denial audit commits the reserved receipt; a retry must not crash on a missing row.
    retry = client.post(path, headers=headers(client, key), json=request)
    assert retry.status_code == 409
    assert retry.json()["error"]["code"] == "VERSION_CONFLICT"
    with Session(engine) as db:
        assert db.scalars(select(ClinicalExperiment)).all() == []


def _report(db, sid, uid, title):
    row = ClinicalExperiment(
        study_id=uuid.UUID(sid),
        kind="evaluation",
        input_data={"snapshot": []},
        result={"title": title, "n": 1, "assessable": 1, "metrics": {"mae_seconds": 0.0}},
        created_by=uid,
    )
    db.add(row)
    db.flush()
    return row.id


def test_performance_lists_only_currently_published_reports_in_constant_queries(
    training_api,  # noqa: F811
):
    client, engine, pid, uid, sid = setup(training_api)
    with Session(engine) as db:
        ids = [_report(db, sid, uid, f"合成报告{i}") for i in range(6)]
        operations = [
            (ids[0], "publish"),
            (ids[1], "publish"),
            (ids[1], "withdraw"),  # withdrawn after publication
            (ids[2], "withdraw"),
            (ids[2], "publish"),  # republished
            (ids[3], "publish"),
        ]
        for number, (experiment_id, operation) in enumerate(operations, start=1):
            db.add(
                ClinicalChange(
                    study_id=uuid.UUID(sid),
                    revision_no=number,
                    operation=operation,
                    experiment_id=experiment_id,
                    reason="合成发布状态",
                    created_by=uid,
                )
            )
        db.commit()

    statements = []
    bind = engine

    def count(conn, cursor, statement, *args):
        if "clinical_changes" in statement:
            statements.append(statement)

    event.listen(bind, "before_cursor_execute", count)
    try:
        report = client.get(f"/api/v1/studies/{sid}/clinical-performance").json()
    finally:
        event.remove(bind, "before_cursor_execute", count)
    published = {row["report_id"]: row["publication_revision"] for row in report["reports"]}
    assert published == {str(ids[0]): 1, str(ids[2]): 5, str(ids[3]): 6}
    assert report["status"] == "measured_synthetic"
    # Previously one latest-change query per report (N+1); now a single join.
    assert len(statements) == 1


def test_experiment_detail_requires_scope_for_every_snapshot_participant(
    training_api,  # noqa: F811
):
    client, engine, pid, uid, sid = setup(training_api)
    hidden = unassigned_participant(engine, sid, uid, "SYN-HIDDEN-2")
    with Session(engine) as db:
        visible = ClinicalExperiment(
            study_id=uuid.UUID(sid),
            kind="model",
            input_data={"snapshot": [{"participant_id": str(pid)}], "request": {}},
            result={"split_groups": {"train": [str(pid)], "validation": [], "test": []}},
            created_by=uid,
        )
        mixed = ClinicalExperiment(
            study_id=uuid.UUID(sid),
            kind="model",
            input_data={
                "snapshot": [{"participant_id": str(pid)}, {"participant_id": str(hidden)}],
                "request": {},
            },
            result={"split_groups": {"train": [str(pid)], "validation": [], "test": []}},
            created_by=uid,
        )
        db.add_all([visible, mixed])
        db.commit()
        visible_id, mixed_id = visible.id, mixed.id
    detail = client.get(f"/api/v1/clinical-experiments/{visible_id}")
    assert detail.status_code == 200, detail.text
    assert detail.json()["input_data"]["snapshot"] == [{"participant_id": str(pid)}]
    assert detail.json()["result"]["split_groups"]["train"] == [str(pid)]
    # Workspace summaries never expose participant ids, only group sizes.
    summary = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()["experiments"]
    assert all(item["result"]["split_groups"]["train"] == 1 for item in summary)
    assert client.get(f"/api/v1/clinical-experiments/{mixed_id}").status_code == 403
    assert client.get(f"/api/v1/clinical-experiments/{uuid.uuid4()}").status_code == 403


def test_demo_action_catalogue_role_denial_is_audited(training_api):  # noqa: F811
    client, engine, pid, uid, sid = setup(training_api)
    assert client.get("/api/v1/demo-actions").status_code == 200
    with Session(engine) as db:
        db.get(User, uid).role = "analyst"
        db.commit()
    assert client.get("/api/v1/demo-actions").status_code == 403
    with Session(engine) as db:
        denied = db.scalars(
            select(AuditEvent).where(
                AuditEvent.resource_type == "demo_action", AuditEvent.outcome == "denied"
            )
        ).all()
        assert len(denied) == 1 and denied[0].actor_id == uid


def test_admin_scope_is_admin_only_and_synthetic_only(seeded_api):  # noqa: F811
    client, engine, ids = seeded_api
    with Session(engine) as db:
        db.add(
            User(
                email="demo-admin@example.org",
                password_hash=password_hash.hash("synthetic-password-123"),
                role="admin",
            )
        )
        real = Study(code="REAL-STUDY")
        db.add(real)
        db.flush()
        db.add(Participant(study_id=real.id, study_code="REAL-001"))
        db.commit()
    assert admin_login(client).status_code == 200
    assert client.get("/api/v1/admin/scope").status_code == 403
    assert admin_login(client, "demo-admin@example.org").status_code == 200
    scope = client.get("/api/v1/admin/scope")
    assert scope.status_code == 200
    body = scope.json()
    assert {row["code"] for row in body["studies"]} == {"SYN-A", "SYN-B"}
    assert all(row["code"].startswith("SYN-") for row in body["participants"])
    assert len(body["participants"]) == 3
