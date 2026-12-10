import os
from typing import List
from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "IntelliCost"
    API_V1_STR: str = "/api/v1"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "True").lower() in ("true", "1")

    # Database: Supports PostgreSQL or local SQLite fallback
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:///./intellicost.db",
    )

    # Redis (optional caching / worker coordination)
    REDIS_URL: str = os.getenv("REDIS_URL", "")

    # JWT Authentication
    JWT_SECRET: str = os.getenv(
        "JWT_SECRET",
        "intellicost-super-secret-key-finops-production-2026",
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    RESET_TOKEN_EXPIRE_MINUTES: int = 30

    # Rate Limiting
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = int(
        os.getenv("RATE_LIMIT_REQUESTS_PER_MINUTE", "240")
    )

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
    ]

    # AWS Configuration
    AWS_DEFAULT_REGION: str = os.getenv("AWS_DEFAULT_REGION", "us-east-1")
    AWS_STS_EXTERNAL_ID: str = os.getenv(
        "AWS_STS_EXTERNAL_ID", "intellicost-finops-auth-v1"
    )
    DEFAULT_DRY_RUN: bool = True  # Safe default: always dry-run unless authorized
    ALLOW_LIVE_REMEDIATION: bool = (
        os.getenv("ALLOW_LIVE_REMEDIATION", "False").lower() in ("true", "1")
    )
    ENABLE_BACKGROUND_WORKERS: bool = (
        os.getenv("ENABLE_BACKGROUND_WORKERS", "True").lower() in ("true", "1")
    )

    # ML Anomaly Detection Defaults
    IQR_MULTIPLIER: float = 2.0
    ISOLATION_FOREST_CONTAMINATION: float = 0.05
    ARIMA_ORDER: tuple = (1, 1, 1)
    MODEL_ARTIFACTS_DIR: str = os.getenv("MODEL_ARTIFACTS_DIR", "./model_artifacts")

    model_config = ConfigDict(case_sensitive=True, extra="allow")


settings = Settings()
