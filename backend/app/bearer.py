"""Opaque Bearer access/refresh tokens for non-browser clients (ADR-0032).

Only SHA-256 digests are persisted. Refresh tokens rotate on every use; presenting
an already-rotated refresh token is treated as theft and revokes the whole family.
"""

import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import ApiToken, LoginSession, User
from app.security import aware, digest

ACCESS_TTL = timedelta(hours=1)
REFRESH_TTL = timedelta(days=14)
ACCESS_PREFIX = "tja_"
REFRESH_PREFIX = "tjr_"


@dataclass(frozen=True)
class TokenPair:
    access_token: str
    refresh_token: str
    access_row: ApiToken
    refresh_row: ApiToken


def _now() -> datetime:
    return datetime.now(timezone.utc)


def issue_token_pair(db: Session, user: User, family_id: uuid.UUID | None = None) -> TokenPair:
    family = family_id or uuid.uuid4()
    now = _now()
    access = ACCESS_PREFIX + secrets.token_urlsafe(32)
    refresh = REFRESH_PREFIX + secrets.token_urlsafe(32)
    access_row = ApiToken(
        user_id=user.id, family_id=family, kind="access", token_hash=digest(access),
        created_at=now, expires_at=now + ACCESS_TTL,
    )
    refresh_row = ApiToken(
        user_id=user.id, family_id=family, kind="refresh", token_hash=digest(refresh),
        created_at=now, expires_at=now + REFRESH_TTL,
    )
    db.add_all([access_row, refresh_row])
    db.flush()
    return TokenPair(access, refresh, access_row, refresh_row)


def lookup_access(db: Session, token: str) -> tuple[ApiToken, User] | None:
    if not token.startswith(ACCESS_PREFIX):
        return None
    row = db.scalar(select(ApiToken).where(ApiToken.token_hash == digest(token)))
    if (
        row is None
        or row.kind != "access"
        or row.revoked_at is not None
        or aware(row.expires_at) <= _now()
    ):
        return None
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        return None
    return row, user


RefreshOutcome = Literal["rotated", "unknown", "expired", "revoked", "reuse_detected", "inactive"]


def find_refresh(db: Session, token: str, *, lock: bool = False) -> ApiToken | None:
    if not token.startswith(REFRESH_PREFIX):
        return None
    statement = select(ApiToken).where(
        ApiToken.token_hash == digest(token), ApiToken.kind == "refresh"
    )
    if lock:
        statement = statement.with_for_update()
    return db.scalar(statement)


def rotate_refresh(
    db: Session, token: str
) -> tuple[RefreshOutcome, ApiToken | None, TokenPair | None]:
    row = find_refresh(db, token, lock=True)
    if row is None:
        return "unknown", None, None
    if row.revoked_at is not None:
        return "revoked", row, None
    if row.rotated_at is not None:
        revoke_family(db, row.family_id)
        return "reuse_detected", row, None
    if aware(row.expires_at) <= _now():
        return "expired", row, None
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        revoke_family(db, row.family_id)
        return "inactive", row, None
    row.rotated_at = _now()
    return "rotated", row, issue_token_pair(db, user, row.family_id)


def revoke_family(db: Session, family_id: uuid.UUID) -> None:
    db.execute(
        update(ApiToken)
        .where(ApiToken.family_id == family_id, ApiToken.revoked_at.is_(None))
        .values(revoked_at=_now())
    )


def revoke_user_credentials(db: Session, user_id: uuid.UUID) -> None:
    """Revoke every cookie session and Bearer token of one user (binding/role/password change)."""
    now = _now()
    for session in db.scalars(
        select(LoginSession).where(
            LoginSession.user_id == user_id, LoginSession.revoked_at.is_(None)
        )
    ):
        session.revoked_at = now
    db.execute(
        update(ApiToken)
        .where(ApiToken.user_id == user_id, ApiToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )
