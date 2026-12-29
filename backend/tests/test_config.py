import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_cors_origins_parses_comma_separated_and_strips_slash() -> None:
    settings = Settings(
        cors_origins="https://app.example.com/, https://preview.example.com , "  # type: ignore[arg-type]
    )
    assert settings.cors_origins == [
        "https://app.example.com",
        "https://preview.example.com",
    ]


def test_cors_origins_parses_json_array() -> None:
    settings = Settings(
        cors_origins='["https://one.example.com/", "https://two.example.com"]'  # type: ignore[arg-type]
    )
    assert settings.cors_origins == [
        "https://one.example.com",
        "https://two.example.com",
    ]


def test_production_rejects_wildcard_cors_origin() -> None:
    with pytest.raises(ValueError, match="Wildcard '\\*'"):
        Settings(
            environment="production",
            cors_origins=["*"],
        )


def test_invalid_api_prefix_rejected() -> None:
    with pytest.raises(ValueError, match="API_PREFIX"):
        Settings(api_prefix="api")


def test_invalid_ws_path_rejected() -> None:
    with pytest.raises(ValueError, match="TELEMETRY_WS_PATH"):
        Settings(telemetry_ws_path="ws/telemetry")


def test_lifespan_autostart_and_custom_health_settings() -> None:
    custom = Settings(
        app_name="PlasmaVision Prod Check",
        environment="production",
        cors_origins=["https://app.example.com"],
        simulation_autostart=True,
        simulation_frequency_hz=10.0,
    )
    app = create_app(custom)
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        payload = health.json()
        assert payload["service"] == "PlasmaVision Prod Check"
        assert payload["environment"] == "production"

        status = client.get("/api/telemetry/status")
        assert status.status_code == 200
        assert status.json()["status"] == "streaming"

    # After context exit, simulation task must be stopped
    assert app.state.simulation_service.status(active_connections=0).status in {
        "idle",
        "paused",
    }
