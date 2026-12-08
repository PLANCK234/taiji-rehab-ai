"""Bearer tokens for the mini-program and the aggregate phone overview (ADR-0032)."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app
from app.models import (
    ApiToken,
    AuditEvent,
    ConsentRecord,
    DemoPatientBinding,
    DemoPatientPublication,
    DemoPatientReportRevision,
    Participant,
    ParticipantAssignment,
    Study,
    StudyAssignment,
    User,
)
from app.security import digest, password_hash

PASSWORD = "synthetic-password-123"
ORIGIN = {"Origin": "http://localhost:3000"}


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("ALLOW_SYNTHETIC_ONLY", "true")
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("SESSION_SECRET", "synthetic-test-only-secret-with-32-characters")
    monkeypatch.setenv("APP_PUBLIC_URL", "http://localhost:3000")
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        study = Study(code="SYN-BEARER")
        users = {
            name: User(email=f"{name}@example.org", password_hash=password_hash.hash(PASSWORD),
                       role=role)
            for name, role in [
                ("clinician", "clinician"), ("analyst", "analyst"),
                ("patient", "patient"), ("other-patient", "patient"),
            ]
        }
        db.add(study)
        db.add_all(users.values())
        db.flush()
        own = Participant(study_id=study.id, study_code="SYN-B01")
        other = Participant(study_id=study.id, study_code="SYN-B02")
        db.add_all([own, other])
        db.flush()
        db.add_all([
            StudyAssignment(user_id=users["clinician"].id, study_id=study.id),
            ParticipantAssignment(user_id=users["clinician"].id, participant_id=own.id),
            DemoPatientBinding(user_id=users["patient"].id, participant_id=own.id),
            DemoPatientBinding(user_id=users["other-patient"].id, participant_id=other.id),
        ])
        for participant in (own, other):
            db.add(ConsentRecord(
                participant_id=participant.id, document_version="SYN-V1",
                purpose_code="SYN-DEMO", decision="granted", recorded_by=users["clinician"].id,
            ))
        db.add(DemoPatientPublication(
            participant_id=own.id, version=1, state="published",
            marker="SYNTHETIC_PROCESS_ONLY", card_code=None, card_title="简化24式太极拳动作演示",
            actions=[{"code": "SYN-24-01", "title": "01 起势"}],
            recorded_by=users["clinician"].id,
        ))
        db.commit()
        ids = {"own": own.id, "other": other.id, "patient": users["patient"].id}

    def override_db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        yield client, engine, ids
    app.dependency_overrides.clear()
    engine.dispose()


def issue(client: TestClient, name: str = "patient", password: str = PASSWORD):
    return client.post(
        "/api/v1/auth/token", json={"email": f"{name}@example.org", "password": password}
    )


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def report_body(**extra) -> dict:
    return {
        "expected_revision": 0,
        "publication_version": 1,
        "observed_at": datetime.now(timezone.utc).isoformat(),
        "activity_state": "performed",
        "actual_minutes": 12,
        "discomfort_state": "none",
        **extra,
    }


def test_bearer_happy_path_without_cookie_or_csrf(api) -> None:
    client, engine, ids = api
    response = issue(client)
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer" and body["expires_in"] == 3600
    assert body["refresh_expires_in"] == 14 * 24 * 3600
    assert body["user"]["role"] == "patient"
    assert "set-cookie" not in response.headers
    assert client.cookies.get("taiji_session") is None
    me = client.get("/api/v1/auth/me", headers=bearer(body["access_token"]))
    assert me.status_code == 200 and me.json()["email"] == "patient@example.org"
    # Writes work with Bearer alone: no Origin, no CSRF header, idempotency still required.
    path = "/api/v1/patient/reports"
    headers = {**bearer(body["access_token"]), "Idempotency-Key": "bearer-report-key-0001"}
    assert client.post(path, json=report_body(rpe=11), headers=bearer(body["access_token"])
                       ).status_code == 422
    payload = report_body(rpe=11, difficulty="suitable")
    created = client.post(path, json=payload, headers=headers)
    assert created.status_code == 201, created.text
    assert created.json()["rpe"] == 11 and created.json()["difficulty"] == "suitable"
    replay = client.post(path, json=payload, headers=headers)
    assert replay.status_code == 201 and replay.json()["id"] == created.json()["id"]
    # A foreign Origin is irrelevant for Bearer (no ambient credential to abuse).
    hostile = {**headers, "Origin": "https://evil.example",
               "Idempotency-Key": "bearer-hostile-key-0002"}
    assert client.post(path, json=report_body(), headers=hostile).status_code == 201
    with Session(engine) as db:
        stored = db.scalars(select(ApiToken)).all()
        assert {row.kind for row in stored} == {"access", "refresh"}
        assert all(len(row.token_hash) == 64 for row in stored)
        assert body["access_token"] not in {row.token_hash for row in stored}
        assert db.scalar(select(ApiToken).where(
            ApiToken.token_hash == digest(body["access_token"]))) is not None
        actions = [(e.action, e.outcome) for e in db.scalars(select(AuditEvent))]
        assert ("token_issue", "allowed") in actions
        assert ("create", "allowed") in actions


def test_effort_ratings_require_performed_activity(api) -> None:
    client, _, _ = api
    token = issue(client).json()["access_token"]
    headers = {**bearer(token), "Idempotency-Key": "effort-shape-key-0001"}
    body = report_body(activity_state="not_performed", actual_minutes=None, rpe=9)
    assert client.post("/api/v1/patient/reports", json=body, headers=headers).status_code == 422
    for bad in (5, 21):
        assert client.post(
            "/api/v1/patient/reports", json=report_body(rpe=bad), headers=headers
        ).status_code == 422


def test_bad_credentials_invalid_and_expired_tokens(api) -> None:
    client, engine, _ = api
    assert issue(client, password="wrong-password").status_code == 401
    for header in ("Bearer", "Bearer ", "Basic abc", "Bearer tja_not-a-real-token",
                   "Bearer tjr_refresh-is-not-access"):
        denied = client.get("/api/v1/auth/me", headers={"Authorization": header})
        assert denied.status_code == 401
        assert denied.headers["www-authenticate"].startswith("Bearer")
    token = issue(client).json()["access_token"]
    with Session(engine) as db:
        row = db.scalar(select(ApiToken).where(ApiToken.token_hash == digest(token)))
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    assert client.get("/api/v1/auth/me", headers=bearer(token)).status_code == 401


def test_token_issue_shares_login_rate_limit(api) -> None:
    client, engine, _ = api
    for _ in range(5):
        assert issue(client, password="wrong-password").status_code == 401
    assert issue(client).status_code == 429
    with Session(engine) as db:
        assert db.scalar(select(AuditEvent).where(
            AuditEvent.action == "token_issue", AuditEvent.outcome == "rate_limited"
        )) is not None


def test_refresh_rotation_and_reuse_detection(api) -> None:
    client, engine, _ = api
    first = issue(client).json()
    rotated = client.post("/api/v1/auth/token/refresh",
                          json={"refresh_token": first["refresh_token"]})
    assert rotated.status_code == 200
    second = rotated.json()
    assert second["refresh_token"] != first["refresh_token"]
    assert second["access_token"] != first["access_token"]
    assert client.get("/api/v1/auth/me", headers=bearer(second["access_token"])).status_code == 200
    # Replaying the rotated refresh token is treated as theft: the whole family dies.
    reuse = client.post("/api/v1/auth/token/refresh",
                        json={"refresh_token": first["refresh_token"]})
    assert reuse.status_code == 401
    assert client.get("/api/v1/auth/me", headers=bearer(second["access_token"])).status_code == 401
    assert client.post("/api/v1/auth/token/refresh",
                       json={"refresh_token": second["refresh_token"]}).status_code == 401
    # Access tokens are never accepted as refresh tokens.
    third = issue(client).json()
    assert client.post("/api/v1/auth/token/refresh",
                       json={"refresh_token": third["access_token"]}).status_code == 401
    assert client.get("/api/v1/auth/me", headers=bearer(third["access_token"])).status_code == 200
    with Session(engine) as db:
        outcomes = [e.outcome for e in db.scalars(
            select(AuditEvent).where(AuditEvent.action == "token_refresh"))]
        assert outcomes.count("allowed") == 1 and "reuse_detected" in outcomes


def test_expired_refresh_and_revoke(api) -> None:
    client, engine, _ = api
    pair = issue(client).json()
    with Session(engine) as db:
        row = db.scalar(
            select(ApiToken).where(ApiToken.token_hash == digest(pair["refresh_token"]))
        )
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    assert client.post("/api/v1/auth/token/refresh",
                       json={"refresh_token": pair["refresh_token"]}).status_code == 401
    live = issue(client).json()
    assert client.post("/api/v1/auth/token/revoke",
                       json={"refresh_token": live["refresh_token"]}).status_code == 204
    assert client.get("/api/v1/auth/me", headers=bearer(live["access_token"])).status_code == 401
    assert client.post("/api/v1/auth/token/refresh",
                       json={"refresh_token": live["refresh_token"]}).status_code == 401
    # Unknown tokens are not disclosed.
    assert client.post("/api/v1/auth/token/revoke",
                       json={"refresh_token": "tjr_unknown-token-value"}).status_code == 204
    # Logout with Bearer revokes the family; no CSRF needed.
    other = issue(client).json()
    assert client.post("/api/v1/auth/logout", headers=bearer(other["access_token"])
                       ).status_code == 204
    assert client.get("/api/v1/auth/me", headers=bearer(other["access_token"])).status_code == 401


def test_binding_revoke_and_deactivation_kill_bearer_tokens(api) -> None:
    client, _, ids = api
    patient = issue(client).json()
    with TestClient(app) as staff:
        assert staff.post("/api/v1/auth/login", json={
            "email": "clinician@example.org", "password": PASSWORD}, headers=ORIGIN
        ).status_code == 200
        assert staff.post(
            f"/api/v1/participants/{ids['own']}/demo-patient-binding/revoke",
            headers={**ORIGIN, "X-CSRF-Token": staff.cookies.get("taiji_csrf")},
        ).status_code == 204
    assert client.get("/api/v1/auth/me", headers=bearer(patient["access_token"])).status_code == 401
    assert client.post("/api/v1/auth/token/refresh",
                       json={"refresh_token": patient["refresh_token"]}).status_code == 401


def test_bearer_cannot_reach_another_participant(api) -> None:
    client, _, ids = api
    patient = issue(client).json()["access_token"]
    for path in (f"/api/v1/participants/{ids['other']}",
                 f"/api/v1/participants/{ids['own']}/demo-plan",
                 f"/api/v1/participants/{ids['other']}/patient-reports",
                 "/api/v1/participants"):
        assert client.get(path, headers=bearer(patient)).status_code == 403
    staff = issue(client, "clinician").json()["access_token"]
    assert client.get(f"/api/v1/participants/{ids['own']}", headers=bearer(staff)
                      ).status_code == 200
    assert client.get(f"/api/v1/participants/{ids['other']}", headers=bearer(staff)
                      ).status_code == 403
    analyst = issue(client, "analyst").json()["access_token"]
    assert client.get("/api/v1/me/overview", headers=bearer(analyst)).status_code == 403


def test_cookie_requests_still_require_csrf(api) -> None:
    client, _, ids = api
    assert client.post("/api/v1/auth/login", json={
        "email": "patient@example.org", "password": PASSWORD}, headers=ORIGIN).status_code == 200
    path = "/api/v1/patient/reports"
    key = {"Idempotency-Key": "cookie-report-key-0001"}
    assert client.post(path, json=report_body(), headers={**ORIGIN, **key}).status_code == 403
    assert client.post(path, json=report_body(), headers={
        "Origin": "https://evil.example", "X-CSRF-Token": client.cookies.get("taiji_csrf"), **key
    }).status_code == 403
    ok = client.post(path, json=report_body(), headers={
        **ORIGIN, "X-CSRF-Token": client.cookies.get("taiji_csrf"), **key})
    assert ok.status_code == 201
    # An invalid Authorization header never falls back to the ambient cookie.
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tja_forged"}
                      ).status_code == 401
    assert client.get("/api/v1/auth/me").status_code == 200


def test_patient_overview_aggregates_without_inventing(api) -> None:
    client, engine, ids = api
    token = issue(client).json()["access_token"]
    first = client.get("/api/v1/me/overview", headers=bearer(token))
    assert first.status_code == 200, first.text
    body = first.json()
    assert body["kind"] == "patient" and body["study_code"] == "SYN-B01"
    assert body["consent_current"] is True
    assert body["publication"]["version"] == 1
    assert body["publication"]["actions"] == [{"code": "SYN-24-01", "title": "01 起势"}]
    assert body["clinical_plan_state"] == "unavailable" and body["clinical_plan"] is None
    assert body["teaching_video"] == {"available": False, "status": "awaiting_review"}
    assert body["feedback_state"] == "not_recorded" and body["latest_report"] is None
    assert body["recent"] == {"window_days": 7, "reports": 0, "performed": 0}
    assert client.post("/api/v1/patient/reports", json=report_body(), headers={
        **bearer(token), "Idempotency-Key": "overview-report-key-01"}).status_code == 201
    after = client.get("/api/v1/me/overview", headers=bearer(token)).json()
    assert after["feedback_state"] == "recorded"
    assert after["latest_report"]["rpe"] is None  # missing stays missing
    assert after["recent"] == {"window_days": 7, "reports": 1, "performed": 1}
    with Session(engine) as db:
        reads = db.scalars(select(AuditEvent).where(AuditEvent.resource_type == "overview")).all()
        assert len(reads) == 2 and all(e.resource_id == ids["own"] for e in reads)
        assert db.scalar(select(DemoPatientReportRevision)) is not None
        db.add(ConsentRecord(
            participant_id=ids["own"], document_version="SYN-V1", purpose_code="SYN-DEMO",
            decision="withdrawn", change_reason="SYN-WITHDRAW",
            recorded_by=db.scalar(select(User.id).where(User.role == "clinician")),
        ))
        db.commit()
    withdrawn = client.get("/api/v1/me/overview", headers=bearer(token)).json()
    assert withdrawn["consent_current"] is False and withdrawn["publication"] is None
    assert withdrawn["feedback_state"] == "no_task"


def test_staff_overview_lists_only_scoped_participants(api) -> None:
    client, engine, ids = api
    token = issue(client, "clinician").json()["access_token"]
    response = client.get("/api/v1/me/overview", headers=bearer(token))
    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "staff" and body["role"] == "clinician"
    assert body["participants"] == [{
        "id": str(ids["own"]), "study_code": "SYN-B01", "grade": None,
        "grade_rule_version": None, "run_status": None, "run_started_at": None,
    }]
    with Session(engine) as db:
        reads = db.scalars(select(AuditEvent).where(AuditEvent.resource_type == "overview")).all()
        assert [(e.outcome, e.resource_id) for e in reads] == [("allowed", None)]
