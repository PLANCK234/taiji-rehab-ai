"""Process health, database readiness and synthetic-only staff access."""

import os
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.api import router
from app.assessment_api import router as assessment_router
from app.clinical_api import router as clinical_router
from app.cycles_api import router as cycles_router
from app.demo_api import router as demo_router
from app.intake_api import router as intake_router
from app.manual_observations import router as manual_observations_router
from app.overview_api import router as overview_router
from app.patient_api import router as patient_router
from app.patient_reports_api import router as patient_reports_router
from app.patient_reviews_api import router as patient_reviews_router
from app.pose_api import router as pose_router
from app.research_api import router as research_router
from app.research_export_api import router as export_router
from app.runtime import require_demo
from app.sppb_api import router as sppb_router
from app.staff_admin_api import router as staff_admin_router
from app.token_api import router as token_router
from app.training_api import router as training_router

app = FastAPI(title="太极康复研究平台 API", version="0.1.0")
app.include_router(router)
app.include_router(token_router)
app.include_router(intake_router)
app.include_router(manual_observations_router)
app.include_router(assessment_router)
app.include_router(clinical_router)
app.include_router(cycles_router)
app.include_router(research_router)
app.include_router(staff_admin_router)
app.include_router(export_router)
app.include_router(training_router)
app.include_router(demo_router)
app.include_router(pose_router)
app.include_router(sppb_router)
app.include_router(patient_router)
app.include_router(patient_reports_router)
app.include_router(patient_reviews_router)
app.include_router(overview_router)


@app.middleware("http")
async def request_headers(request: Request, call_next):
    request.state.request_id = str(uuid.uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def error_response(
    request: Request, status: int, code: str, message: str, headers: dict | None = None
) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        headers=headers,
        content={
            "error": {
                "code": code,
                "message": message,
                "request_id": request.state.request_id,
                "details": {},
            }
        },
    )


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    mapping = {
        401: ("AUTH_REQUIRED", "身份验证失败"),
        403: ("FORBIDDEN", "没有访问权限"),
        404: ("NOT_FOUND", "资源不存在"),
        409: ("VERSION_CONFLICT", "请求与现有记录冲突"),
        422: ("INVALID_INPUT", "输入格式无效"),
        429: ("RATE_LIMITED", "尝试次数过多"),
        503: ("SERVICE_UNAVAILABLE", "服务暂不可用"),
    }
    code, message = mapping.get(exc.status_code, ("REQUEST_FAILED", "请求未完成"))
    return error_response(request, exc.status_code, code, message, exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    return error_response(request, 422, "INVALID_INPUT", "输入格式无效")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready")
def ready() -> dict[str, str]:
    require_demo()
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise HTTPException(status_code=503, detail="database not configured")
    try:
        engine = create_engine(database_url, pool_pre_ping=True)
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        engine.dispose()
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="database unavailable") from exc
    return {"status": "ready"}
