"""Actual PostgreSQL row locking, immutable policy history and rollback guard."""

import os
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_engine
from app.main import app
from app.models import Participant
from tests.test_clinical_ai import config
from tests.test_sppb_postgres import seed

pytestmark = pytest.mark.skipif(
    os.environ.get("ENG04_INTEGRATION") != "1",
    reason="disposable PostgreSQL only",
)


def test_clinical_policy_postgres_race_history_and_refused_rollback():
    engine = get_engine()
    with engine.connect() as connection:
        assert connection.scalar(text("select current_database()")) == "taiji_eng04"
    pid, _, email, _ = seed(engine, authorized=True)
    with Session(engine) as db:
        sid = str(db.get(Participant, uuid.UUID(pid)).study_id)
    path = f"/api/v1/studies/{sid}/clinical-policies"

    def login(client):
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": email, "password": "synthetic-sppb-pg-password"},
            ).status_code
            == 200
        )

    def headers(client):
        return {"X-CSRF-Token": client.cookies["taiji_csrf"], "Idempotency-Key": str(uuid.uuid4())}

    with TestClient(app) as client:
        login(client)
        first = client.post(
            path,
            headers=headers(client),
            json={
                "expected_revision": 0,
                "config": config(),
                "reason": "原始参数",
            },
        )
        assert first.status_code == 201, first.text
        original = first.json()
    with TestClient(app) as a, TestClient(app) as b:
        login(a)
        login(b)
        barrier = Barrier(2)

        def submit(client):
            barrier.wait(timeout=10)
            return client.post(
                path,
                headers=headers(client),
                json={
                    "expected_revision": 1,
                    "config": config(),
                    "reason": "并发修改参数",
                },
            )

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(submit, client) for client in (a, b)]
            assert sorted(f.result(timeout=30).status_code for f in futures) == [201, 409]
    with TestClient(app) as client:
        login(client)
        saved = client.get(f"/api/v1/studies/{sid}/clinical-ai").json()
        assert len(saved["policies"]) == 2
        assert saved["policies"][1]["config"] == original["config"]
    rollback = subprocess.run(
        [sys.executable, "-m", "alembic", "downgrade", "0024_sppb_measurements"],
        cwd=Path(__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    assert rollback.returncode != 0
    assert "clinical AI evidence exists; downgrade refused" in rollback.stderr
    with engine.connect() as connection:
        assert connection.scalar(text("select version_num from alembic_version")) == (
            "0026_api_bearer_tokens"
        )
