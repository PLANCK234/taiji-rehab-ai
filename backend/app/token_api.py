"""Bearer token issue/refresh/revoke for the WeChat mini-program (ADR-0032).

These endpoints never read cookies, so they need no Origin/CSRF check: possession of
the password or refresh token is the whole credential.
"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api import audit
from app.bearer import (
    ACCESS_TTL,
    REFRESH_TTL,
    TokenPair,
    find_refresh,
    issue_token_pair,
    revoke_family,
    rotate_refresh,
)
from app.db import get_db
from app.models import User
from app.schemas import LoginRequest, UserView
from app.security import (
    RATE_FAILURES,
    clear_login_failures,
    rate_key,
    record_login_attempt,
    verify_password,
)

router = APIRouter(prefix="/api/v1")
INVALID_TOKEN = {"WWW-Authenticate": 'Bearer error="invalid_token"'}


class TokenView(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    refresh_token: str
    refresh_expires_in: int
    user: UserView


class RefreshRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: str = Field(min_length=8, max_length=256)


def token_view(pair: TokenPair, user: User) -> TokenView:
    return TokenView(
        access_token=pair.access_token,
        expires_in=int(ACCESS_TTL.total_seconds()),
        refresh_token=pair.refresh_token,
        refresh_expires_in=int(REFRESH_TTL.total_seconds()),
        user=UserView(id=user.id, email=user.email, role=user.role),
    )


@router.post("/auth/token", response_model=TokenView)
def issue_token(
    payload: LoginRequest, request: Request, db: Session = Depends(get_db)
) -> TokenView:
    email = str(payload.email).lower()
    client_host = request.client.host if request.client else "unknown"
    key = rate_key(email, client_host)
    # Shares the cookie login counter so switching endpoints cannot double the attempts.
    if record_login_attempt(db, key) > RATE_FAILURES:
        audit(db, "token_issue", "api_token", "rate_limited")
        db.commit()
        raise HTTPException(status_code=429, detail="too many attempts")
    user = db.scalar(select(User).where(User.email == email))
    if not verify_password(payload.password, user) or user is None or not user.is_active:
        audit(db, "token_issue", "api_token", "denied")
        db.commit()
        raise HTTPException(status_code=401, detail="invalid credentials")
    clear_login_failures(db, key)
    pair = issue_token_pair(db, user)
    audit(db, "token_issue", "api_token", "allowed", user.id, pair.access_row.family_id)
    db.commit()
    return token_view(pair, user)


@router.post("/auth/token/refresh", response_model=TokenView)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)) -> TokenView:
    outcome, row, pair = rotate_refresh(db, payload.refresh_token)
    actor = row.user_id if row else None
    family = row.family_id if row else None
    if pair is None:
        audit(
            db, "token_refresh", "api_token",
            "reuse_detected" if outcome == "reuse_detected" else "denied", actor, family,
        )
        db.commit()
        raise HTTPException(status_code=401, detail="invalid refresh token", headers=INVALID_TOKEN)
    user = db.get(User, row.user_id)
    audit(db, "token_refresh", "api_token", "allowed", actor, family)
    db.commit()
    return token_view(pair, user)


@router.post("/auth/token/revoke", status_code=204)
def revoke_token(payload: RefreshRequest, db: Session = Depends(get_db)) -> None:
    """Sign a device out; unknown tokens also return 204 so validity is not disclosed."""
    row = find_refresh(db, payload.refresh_token, lock=True)
    if row is None:
        audit(db, "token_revoke", "api_token", "denied")
        db.commit()
        return
    revoke_family(db, row.family_id)
    audit(db, "token_revoke", "api_token", "allowed", row.user_id, row.family_id)
    db.commit()
