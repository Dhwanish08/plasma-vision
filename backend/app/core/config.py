import json
from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "PlasmaVision API"
    app_version: str = "0.1.0"
    environment: str = "development"
    api_prefix: str = "/api"
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )
    telemetry_ws_path: str = "/ws/telemetry"

    # Synthetic telemetry simulation settings (not a physical plasma model)
    simulation_frequency_hz: float = Field(default=2.0, gt=0.0, le=60.0)
    simulation_history_size: int = Field(default=300, ge=1, le=10_000)
    simulation_seed: int = 42
    simulation_autostart: bool = False
    ws_client_queue_size: int = Field(default=32, ge=1, le=1_000)

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        """Accept either a JSON array string or a comma-separated list of origins."""
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS JSON value must be an array of origin strings.")
                items = [str(origin).strip().rstrip("/") for origin in parsed]
            else:
                items = [origin.strip().rstrip("/") for origin in raw.split(",")]
            return [origin for origin in items if origin]

        if isinstance(value, list):
            return [str(origin).strip().rstrip("/") for origin in value if str(origin).strip()]

        raise ValueError("CORS_ORIGINS must be a list, JSON array, or comma-separated string.")

    @model_validator(mode="after")
    def validate_paths_and_cors(self) -> "Settings":
        prefix = self.api_prefix.strip().rstrip("/")
        if prefix and not prefix.startswith("/"):
            raise ValueError("API_PREFIX must start with '/'.")
        self.api_prefix = prefix

        ws_path = self.telemetry_ws_path.strip()
        if not ws_path.startswith("/"):
            raise ValueError("TELEMETRY_WS_PATH must start with '/'.")
        self.telemetry_ws_path = ws_path

        if self.environment.lower() == "production" and "*" in self.cors_origins:
            raise ValueError(
                "Wildcard '*' in CORS_ORIGINS is disallowed in production with credentials."
            )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
