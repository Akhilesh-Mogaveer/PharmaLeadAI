from functools import lru_cache
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "PharmaLead AI Central Backend"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    API_V1_STR: str = "/api/v1"

    DATABASE_URL: str = "postgresql+psycopg://pharmalead_user:change_me_local_dev_only@localhost:5432/pharmalead_db"
    JWT_SECRET_KEY: str = "dev_only_fallback_secret_change_via_env_in_production_pharmalead_ai_2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    MAX_UPLOAD_SIZE_MB: int = 10
    UPLOAD_STORAGE_DIR: str = "./uploads"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_secret_in_production(cls, v: str, info) -> str:
        env = info.data.get("APP_ENV", "development")
        if env == "production" and (len(v) < 32 or "fallback" in v or "replace" in v):
            raise ValueError("JWT_SECRET_KEY must be a strong ≥32-char secret in production.")
        return v

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
