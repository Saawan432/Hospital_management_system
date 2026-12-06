"""Application configuration loaded from environment variables.

In Python, Pydantic's BaseSettings reads values from environment variables
and `.env` files, validates their types, and gives us a strongly-typed
`settings` object across the entire backend.
"""

from __future__ import annotations

from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from typing_extensions import Annotated


class Settings(BaseSettings):
    """Centralized configuration for development, testing, and production."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "Enterprise Hospital Management System"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"  # development | testing | production
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = (
        "postgresql+psycopg://hms_user:hms_password@localhost:5432/hms_db"
    )

    SECRET_KEY: str = "dev-only-change-me-in-production-use-openssl-rand-hex-32"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: Annotated[List[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    LOG_LEVEL: str = "INFO"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        """Allow CORS_ORIGINS to be set as a comma-separated string in .env."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin).strip() for origin in value]
        return []


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so `.env` is only parsed once."""
    return Settings()


settings = get_settings()
