from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import ensure_schema_compatibility, SessionLocal
from app.core.middleware import RateLimitMiddleware, register_exception_handlers
from app.synthetic.generator import SyntheticDataGenerator
from app.workers.scheduler import worker_manager

# Import all API v1 routers
from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.accounts import router as accounts_router
from app.api.v1.aws import router as aws_router
from app.api.v1.costs import router as costs_router
from app.api.v1.resources import router as resources_router
from app.api.v1.metrics import router as metrics_router
from app.api.v1.anomalies import router as anomalies_router
from app.api.v1.root_cause import router as root_cause_router
from app.api.v1.recommendations import router as recommendations_router
from app.api.v1.approvals import router as approvals_router
from app.api.v1.remediation import router as remediation_router
from app.api.v1.savings import router as savings_router
from app.api.v1.reports import router as reports_router
from app.api.v1.settings import router as settings_router
from app.api.v1.simulation import router as simulation_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_schema_compatibility()
    db = SessionLocal()
    try:
        generator = SyntheticDataGenerator(seed=42, days=90)
        generator.generate_all(db)
    finally:
        db.close()

    if settings.ENABLE_BACKGROUND_WORKERS:
        worker_manager.start()
    yield
    if settings.ENABLE_BACKGROUND_WORKERS:
        await worker_manager.stop()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "Enterprise FinOps API for Cloud Cost Anomaly Detection, "
        "SHAP Root Cause Diagnosis, Human-Approved Governance, and Safe Boto3 Remediation."
    ),
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Middleware & Global Exception Handlers
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(
    RateLimitMiddleware,
    max_requests_per_minute=settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
)
register_exception_handlers(app)


# Health Endpoints
@app.get("/health", tags=["Health"])
@app.get(f"{settings.API_V1_STR}/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


# Register all API v1 Routers
for router in (
    auth_router,
    users_router,
    accounts_router,
    aws_router,
    costs_router,
    resources_router,
    metrics_router,
    anomalies_router,
    root_cause_router,
    recommendations_router,
    approvals_router,
    remediation_router,
    savings_router,
    reports_router,
    settings_router,
    simulation_router,
):
    app.include_router(router, prefix=settings.API_V1_STR)
