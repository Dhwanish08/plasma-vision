from __future__ import annotations

import asyncio
import contextlib
import json
from dataclasses import dataclass

from fastapi import WebSocket

from app.schemas.telemetry import (
    TelemetryFrame,
    TelemetryStreamStatus,
    TelemetryWsMessage,
)


@dataclass(eq=False)
class _ClientSubscription:
    websocket: WebSocket
    queue: asyncio.Queue[str]
    sender_task: asyncio.Task[None] | None = None


class TelemetryStreamManager:
    """Manages bounded WebSocket client subscriptions for telemetry frames.

    Each connected client receives a bounded asyncio queue. If a client falls
    behind, the oldest queued frame is dropped so memory stays bounded and the
    simulation loop is never blocked by slow subscribers.
    """

    def __init__(self, *, client_queue_size: int = 32) -> None:
        if client_queue_size < 1:
            raise ValueError("client_queue_size must be at least 1")
        self._client_queue_size = client_queue_size
        self._clients: dict[WebSocket, _ClientSubscription] = {}

    @property
    def active_connections(self) -> int:
        return len(self._clients)

    @property
    def client_queue_size(self) -> int:
        return self._client_queue_size

    async def _sender_loop(self, subscription: _ClientSubscription) -> None:
        try:
            while True:
                payload = await subscription.queue.get()
                await subscription.websocket.send_text(payload)
        except asyncio.CancelledError:
            raise
        except Exception:
            await self.disconnect(subscription.websocket)

    async def connect(
        self,
        websocket: WebSocket,
        *,
        initial_status: TelemetryStreamStatus | None = None,
    ) -> None:
        """Accept a WebSocket connection, send initial status, and start its sender."""
        await websocket.accept()
        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=self._client_queue_size)
        subscription = _ClientSubscription(websocket=websocket, queue=queue)
        self._clients[websocket] = subscription

        if initial_status is not None:
            status_payload = initial_status.model_copy(
                update={"active_connections": self.active_connections}
            )
            envelope = TelemetryWsMessage(type="connection_status", status=status_payload)
            try:
                await websocket.send_text(json.dumps(envelope.model_dump(mode="json")))
            except Exception:
                await self.disconnect(websocket)
                raise

        subscription.sender_task = asyncio.create_task(
            self._sender_loop(subscription),
            name="plasma-vision-ws-sender",
        )

    async def disconnect(self, websocket: WebSocket) -> None:
        """Remove a client subscription and cancel its sender task safely."""
        subscription = self._clients.pop(websocket, None)
        if subscription is None:
            return
        task = subscription.sender_task
        current = asyncio.current_task()
        if task is not None and task is not current and not task.done():
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    async def broadcast_frame(self, frame: TelemetryFrame) -> None:
        """Enqueue a telemetry frame for all active subscribers without blocking."""
        if not self._clients:
            return

        envelope = TelemetryWsMessage(type="frame", frame=frame)
        payload = json.dumps(envelope.model_dump(mode="json"))

        for subscription in list(self._clients.values()):
            queue = subscription.queue
            if queue.full():
                with contextlib.suppress(asyncio.QueueEmpty):
                    queue.get_nowait()
            with contextlib.suppress(asyncio.QueueFull):
                queue.put_nowait(payload)

    async def shutdown(self) -> None:
        """Close all active WebSocket subscriptions cleanly."""
        for websocket in list(self._clients.keys()):
            await self.disconnect(websocket)
            with contextlib.suppress(Exception):
                await websocket.close()
