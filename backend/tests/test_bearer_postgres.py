"""Real PostgreSQL refresh-rotation locking and the 0026 rollback guard (ADR-0032)."""

import os
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.db import get_engine
from app.main import app
from app.models import (
    ApiToken,
    DemoPatientReportRevision,
    Participant,
    Study,
    User,
)
from app.security import password_hash

pytestmark = pytest.mark.skipif(
    os.environ.get("ENG04_INTEGRATION") != "1", reason="disposable PostgreSQL only",
)
PASSWORD = "synthetic-bearer-pg-password"


def test_concurrent_refresh_rotates_once_and_revokes_family():
    engine = get_engine()
    with engine.connect() as connection:
        assert connection.scalar(text("select current_database()")) == "taiji_eng04"
    email = f"bearer-{uuid.uuid4().hex[:10]}@example.org"
    with Session(engine) as db:
        db.add(User(email=email, role="clinician", password_hash=password_hash.hash(PASSWORD)))
        db.commit()
    with TestClient(app) as client:
        issued = client.post("/api/v1/auth/token", json={"email": email, "password": PASSWORD})
        assert issued.status_code == 200, issued.text
        refresh = issued.json()["refresh_token"]
    barrier = Barrier(2)

    def attempt(client):
        barrier.wait(timeout=10)
        return client.post("/api/v1/auth/token/refresh", json={"refresh_token": refresh})

    with TestClient(app) as a, TestClient(app) as b:
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(attempt, (a, b)))
    # Row lock serializes the race: one rotation, the loser is a replay of a rotated token.
    assert sorted(r.status_code for r in responses) == [200, 401]
    winner = next(r for r in responses if r.status_code == 200).json()
    with TestClient(app) as client:
        me = client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {winner['access_token']}"}
        )
        assert me.status_code == 401
    with Session(engine) as db:
        user_id = db.scalar(select(User.id).where(User.email == email))
        rows = db.scalars(select(ApiToken).where(ApiToken.user_id == user_id)).all()
        assert len(rows) == 4 and all(row.revoked_at is not None for row in rows)


def test_0026_rollback_refuses_patient_effort_reports():
    with get_engine().connect() as connection:
        assert connection.scalar(text("select current_database()")) == "taiji_eng04"
    name = f"taiji_bearer_upgrade_{uuid.uuid4().hex[:10]}"
    original_url = make_url(os.environ["DATABASE_URL"])
    admin = create_engine(original_url, isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.exec_driver_sql(f'CREATE DATABASE "{name}"')
    admin.dispose()
    url = original_url.set(database=name)
    env = {**os.environ, "DATABASE_URL": url.render_as_string(hide_password=False)}

    def migrate(*args):
        return subprocess.run([sys.executable, "-m", "alembic", *args], env=env,
                              cwd=Path(__file__).resolve().parents[1], capture_output=True,
                              text=True, encoding="utf-8", errors="replace", check=False)

    assert migrate("upgrade", "head").returncode == 0
    engine = create_engine(url)
    try:
        # Empty tables: reversible, tokens are only credentials.
        empty = migrate("downgrade", "0025_clinical_ai")
        assert empty.returncode == 0, empty.stderr
        assert migrate("upgrade", "head").returncode == 0
        with Session(engine) as db:
            user = User(email="pg-effort@example.org", role="patient",
                        password_hash=password_hash.hash(PASSWORD))
            study = Study(code="SYN-PG-EFFORT")
            db.add_all([user, study])
            db.flush()
            participant = Participant(study_id=study.id, study_code="SYN-PG-E01")
            db.add(participant)
            db.flush()
            db.add(DemoPatientReportRevision(
                report_id=uuid.uuid4(), participant_id=participant.id, revision_no=1,
                observed_at=datetime.now(timezone.utc), activity_state="performed",
                actual_minutes=10, discomfort_state="none", rpe=12, difficulty="suitable",
                recorded_by=user.id,
            ))
            db.commit()
        refused = migrate("downgrade", "0025_clinical_ai")
        assert refused.returncode != 0
        assert "patient effort reports exist; downgrade refused" in refused.stderr
        with engine.connect() as connection:
            assert connection.scalar(text("SELECT version_num FROM alembic_version")) == (
                "0026_api_bearer_tokens"
            )
            assert connection.scalar(
                text("SELECT rpe FROM demo_patient_report_revisions")
            ) == 12
    finally:
        engine.dispose()
