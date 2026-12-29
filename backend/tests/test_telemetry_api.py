import asyncio
import json

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.telemetry import TelemetryStreamManager


def _make_test_settings() -> Settings:
    return Settings(
        simulation_frequency_hz=20.0,
        simulation_history_size=10,
        simulation_seed=42,
        simulation_autostart=False,
        ws_client_queue_size=4,
    )


def test_rest_telemetry_lifecycle_and_history() -> None:
    app = create_app(_make_test_settings())
    with TestClient(app) as client:
        # Initial status is idle
        resp = client.get("/api/telemetry/status")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "idle"
        assert data["sequence"] == 0
        assert data["history_capacity"] == 10

        # Empty history initially
        hist = client.get("/api/telemetry/history")
        assert hist.status_code == 200
        assert hist.json() == {"count": 0, "capacity": 10, "frames": []}

        # Start succeeds once, duplicate start returns changed=False
        start_1 = client.post("/api/telemetry/start")
        assert start_1.status_code == 200
        assert start_1.json()["action"] == "start"
        assert start_1.json()["changed"] is True
        assert start_1.json()["status"]["status"] == "streaming"

        start_2 = client.post("/api/telemetry/start")
        assert start_2.status_code == 200
        assert start_2.json()["changed"] is False

        # Pause succeeds and preserves sequence/history
        pause = client.post("/api/telemetry/pause")
        assert pause.status_code == 200
        assert pause.json()["action"] == "pause"
        assert pause.json()["changed"] is True
        assert pause.json()["status"]["status"] == "paused"

        # Invalid limit parameter rejected
        bad_limit = client.get("/api/telemetry/history?limit=0")
        assert bad_limit.status_code == 422

        # Reset clears history and sequence
        reset = client.post("/api/telemetry/reset")
        assert reset.status_code == 200
        assert reset.json()["action"] == "reset"
        assert reset.json()["changed"] is True
        assert reset.json()["status"]["status"] == "idle"
        assert reset.json()["status"]["sequence"] == 0
        assert reset.json()["status"]["history_length"] == 0


def test_websocket_initial_status_and_disconnect() -> None:
    app = create_app(_make_test_settings())
    with TestClient(app) as client:
        with client.websocket_connect("/api/ws/telemetry") as ws:
            msg = ws.receive_json()
            assert msg["type"] == "connection_status"
            assert msg["status"]["active_connections"] == 1
            assert msg["status"]["status"] == "idle"

            status = client.get("/api/telemetry/status").json()
            assert status["active_connections"] == 1

        # After disconnect, active connection count drops back to 0
        status_after = client.get("/api/telemetry/status").json()
        assert status_after["active_connections"] == 0


def test_websocket_multiple_subscribers_receive_frames() -> None:
    app = create_app(_make_test_settings())
    with TestClient(app) as client:
        with (
            client.websocket_connect("/api/ws/telemetry") as ws1,
            client.websocket_connect("/api/ws/telemetry") as ws2,
        ):
            init1 = ws1.receive_json()
            init2 = ws2.receive_json()
            assert init1["type"] == "connection_status"
            assert init2["type"] == "connection_status"
            assert init2["status"]["active_connections"] == 2

            # Deterministically step the simulation once via app state
            frame = client.portal.call(app.state.simulation_service.step)
            msg1 = ws1.receive_json()
            msg2 = ws2.receive_json()

            assert msg1["type"] == "frame"
            assert msg2["type"] == "frame"
            assert msg1["frame"]["sequence"] == frame.sequence
            assert msg2["frame"]["sequence"] == frame.sequence
            assert len(msg1["frame"]["samples"]) == 6
            assert len(msg2["frame"]["samples"]) == 6


class _FakeWebSocket:
    """Minimal WebSocket stub for deterministic hub backpressure/error tests."""

    def __init__(self, *, fail_on_send: bool = False) -> None:
        self.accepted = False
        self.closed = False
        self.fail_on_send = fail_on_send
        self.sent: list[str] = []

    async def accept(self) -> None:
        self.accepted = True

    async def send_text(self, data: str) -> None:
        if self.fail_on_send:
            raise RuntimeError("simulated disconnect")
        self.sent.append(data)

    async def close(self) -> None:
        self.closed = True


def test_manager_drops_oldest_on_full_queue_and_isolates_failing_client() -> None:
    from app.services.simulation import PlasmaSimulationService

    async def run() -> None:
        manager = TelemetryStreamManager(client_queue_size=2)
        sim = PlasmaSimulationService(frequency_hz=10.0, history_size=10, seed=1)

        good_ws = _FakeWebSocket()
        bad_ws = _FakeWebSocket(fail_on_send=True)

        await manager.connect(good_ws)  # type: ignore[arg-type]
        await manager.connect(bad_ws)  # type: ignore[arg-type]
        assert manager.active_connections == 2

        # Broadcast 4 frames without yielding so the queue of size 2 must drop oldest
        for _ in range(4):
            frame = await sim.step()
            await manager.broadcast_frame(frame)

        # Allow sender tasks to flush queued frames
        await asyncio.sleep(0)
        await asyncio.sleep(0)

        # Failing client must have been cleaned up; good client remains connected
        assert manager.active_connections == 1
        assert len(good_ws.sent) == 2
        sequences = [json.loads(raw)["frame"]["sequence"] for raw in good_ws.sent]
        assert sequences == [3, 4]

        await manager.shutdown()
        assert manager.active_connections == 0

    asyncio.run(run())
