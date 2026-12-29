from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect

from app.api.dependencies import (
    get_simulation_service,
    get_telemetry_manager,
    get_ws_simulation_service,
    get_ws_telemetry_manager,
)
from app.schemas.telemetry import (
    TelemetryControlResponse,
    TelemetryHistoryResponse,
    TelemetryStreamStatus,
)
from app.services.simulation import PlasmaSimulationService
from app.services.telemetry import TelemetryStreamManager

router = APIRouter(tags=["telemetry"])


@router.get(
    "/telemetry/status",
    response_model=TelemetryStreamStatus,
    summary="Telemetry simulation and stream status",
)
def get_telemetry_status(
    simulation: PlasmaSimulationService = Depends(get_simulation_service),
    manager: TelemetryStreamManager = Depends(get_telemetry_manager),
) -> TelemetryStreamStatus:
    """Return lifecycle metadata for the synthetic simulator and WebSocket hub."""
    return simulation.status(active_connections=manager.active_connections)


@router.get(
    "/telemetry/history",
    response_model=TelemetryHistoryResponse,
    summary="Buffered telemetry frame history",
)
def get_telemetry_history(
    limit: int | None = Query(
        default=None,
        ge=1,
        description="Optional maximum number of most recent frames to return",
    ),
    simulation: PlasmaSimulationService = Depends(get_simulation_service),
) -> TelemetryHistoryResponse:
    """Return recent frames stored in the bounded simulator history buffer."""
    return simulation.history(limit=limit)


@router.post(
    "/telemetry/start",
    response_model=TelemetryControlResponse,
    summary="Start telemetry simulation",
)
async def start_telemetry(
    simulation: PlasmaSimulationService = Depends(get_simulation_service),
    manager: TelemetryStreamManager = Depends(get_telemetry_manager),
) -> TelemetryControlResponse:
    """Start the synthetic telemetry loop if it is not already running."""
    changed = await simulation.start()
    return TelemetryControlResponse(
        action="start",
        changed=changed,
        status=simulation.status(active_connections=manager.active_connections),
    )


@router.post(
    "/telemetry/pause",
    response_model=TelemetryControlResponse,
    summary="Pause telemetry simulation",
)
async def pause_telemetry(
    simulation: PlasmaSimulationService = Depends(get_simulation_service),
    manager: TelemetryStreamManager = Depends(get_telemetry_manager),
) -> TelemetryControlResponse:
    """Pause the synthetic telemetry loop while preserving history and sequence."""
    changed = await simulation.pause()
    return TelemetryControlResponse(
        action="pause",
        changed=changed,
        status=simulation.status(active_connections=manager.active_connections),
    )


@router.post(
    "/telemetry/reset",
    response_model=TelemetryControlResponse,
    summary="Reset telemetry simulation",
)
async def reset_telemetry(
    simulation: PlasmaSimulationService = Depends(get_simulation_service),
    manager: TelemetryStreamManager = Depends(get_telemetry_manager),
) -> TelemetryControlResponse:
    """Stop the simulator, clear history, and reset seed, sequence, and clock."""
    changed = await simulation.reset()
    return TelemetryControlResponse(
        action="reset",
        changed=changed,
        status=simulation.status(active_connections=manager.active_connections),
    )


@router.websocket("/ws/telemetry")
async def telemetry_websocket(websocket: WebSocket) -> None:
    """WebSocket endpoint streaming synthetic telemetry frames to subscribers."""
    simulation = get_ws_simulation_service(websocket)
    manager = get_ws_telemetry_manager(websocket)

    initial_status = simulation.status(active_connections=manager.active_connections)
    try:
        await manager.connect(websocket, initial_status=initial_status)
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception:
        await manager.disconnect(websocket)
