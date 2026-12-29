from fastapi import Request, WebSocket

from app.core.config import Settings
from app.services.simulation import PlasmaSimulationService
from app.services.telemetry import TelemetryStreamManager


def get_app_settings(request: Request) -> Settings:
    """Resolve app-scoped settings from FastAPI app state."""
    return request.app.state.settings  # type: ignore[no-any-return]


def get_simulation_service(request: Request) -> PlasmaSimulationService:
    """Resolve the app-scoped simulation engine from FastAPI app state."""
    return request.app.state.simulation_service  # type: ignore[no-any-return]


def get_telemetry_manager(request: Request) -> TelemetryStreamManager:
    """Resolve the app-scoped WebSocket hub from FastAPI app state."""
    return request.app.state.telemetry_manager  # type: ignore[no-any-return]


def get_ws_simulation_service(websocket: WebSocket) -> PlasmaSimulationService:
    """Resolve the app-scoped simulation engine inside a WebSocket handler."""
    return websocket.app.state.simulation_service  # type: ignore[no-any-return]


def get_ws_telemetry_manager(websocket: WebSocket) -> TelemetryStreamManager:
    """Resolve the app-scoped WebSocket hub inside a WebSocket handler."""
    return websocket.app.state.telemetry_manager  # type: ignore[no-any-return]
