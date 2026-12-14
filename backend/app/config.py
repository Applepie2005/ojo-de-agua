from datetime import date, datetime
from functools import lru_cache
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./agrointeligente.db"
    jwt_secret: str = "dev-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 480
    service_key: str = "dev-service-key"
    n8n_analysis_webhook_url: str = "http://n8n:5678/webhook/analisis"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    app_timezone: str = "America/Panama"
    cors_origins: str = "http://localhost:5173,http://localhost:8080"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


def business_today() -> date:
    return datetime.now(ZoneInfo(get_settings().app_timezone)).date()
