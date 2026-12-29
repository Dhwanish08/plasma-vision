"""Illustrative asynchronous synthetic telemetry simulation engine.

DISCLAIMER: This module generates bounded, smooth synthetic signals with
controlled noise for software development and UI prototyping only. It is NOT
a validated physical plasma model, does NOT connect to hardware, and its
thresholds are purely illustrative.
"""

from __future__ import annotations

import asyncio
import math
import random
from collections import deque
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime

from app.core.simulation_config import (
    ChannelSpec,
    SimulationParameters,
    default_simulation_parameters,
)
from app.schemas.telemetry import (
    ChannelStatus,
    StreamState,
    SystemState,
    TelemetryAlert,
    TelemetryChannelId,
    TelemetryChannelSample,
    TelemetryFrame,
    TelemetryHistoryResponse,
    TelemetryStreamStatus,
)

PRIMARY_CHANNELS: tuple[TelemetryChannelId, ...] = (
    "plasma_temperature",
    "chamber_pressure",
    "magnetic_field",
    "plasma_density",
    "energy_input",
)

ALL_CHANNELS: tuple[TelemetryChannelId, ...] = (
    *PRIMARY_CHANNELS,
    "stability_indicator",
)

FrameListener = Callable[[TelemetryFrame], Awaitable[None]]


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def evaluate_channel_thresholds(
    channel: TelemetryChannelId,
    value: float,
    spec: ChannelSpec,
) -> tuple[ChannelStatus, TelemetryAlert | None]:
    """Evaluate illustrative warning/critical thresholds for one channel."""
    if spec.critical_high is not None and value >= spec.critical_high:
        return (
            "critical",
            TelemetryAlert(
                id=f"{channel}:critical_high",
                channel=channel,
                severity="critical",
                message=(
                    f"{channel} exceeded critical high threshold "
                    f"({spec.critical_high} {spec.unit})"
                ),
                value=value,
                threshold=spec.critical_high,
            ),
        )
    if spec.critical_low is not None and value <= spec.critical_low:
        return (
            "critical",
            TelemetryAlert(
                id=f"{channel}:critical_low",
                channel=channel,
                severity="critical",
                message=(
                    f"{channel} dropped below critical low threshold "
                    f"({spec.critical_low} {spec.unit})"
                ),
                value=value,
                threshold=spec.critical_low,
            ),
        )
    if spec.warning_high is not None and value >= spec.warning_high:
        return (
            "warning",
            TelemetryAlert(
                id=f"{channel}:warning_high",
                channel=channel,
                severity="warning",
                message=(
                    f"{channel} exceeded warning high threshold "
                    f"({spec.warning_high} {spec.unit})"
                ),
                value=value,
                threshold=spec.warning_high,
            ),
        )
    if spec.warning_low is not None and value <= spec.warning_low:
        return (
            "warning",
            TelemetryAlert(
                id=f"{channel}:warning_low",
                channel=channel,
                severity="warning",
                message=(
                    f"{channel} dropped below warning low threshold "
                    f"({spec.warning_low} {spec.unit})"
                ),
                value=value,
                threshold=spec.warning_low,
            ),
        )
    return ("nominal", None)


def compute_stability_indicator(
    values: dict[TelemetryChannelId, float],
    parameters: SimulationParameters,
) -> float:
    """Compute an illustrative stability percentage (0-100) from normalized deviations."""
    normalized_deviations: list[float] = []
    for channel in PRIMARY_CHANNELS:
        spec = parameters.channels[channel]
        half_span = max((spec.max_value - spec.min_value) / 2.0, 1e-6)
        deviation = abs(values[channel] - spec.nominal_value) / half_span
        normalized_deviations.append(_clamp(deviation, 0.0, 1.5))

    mean_deviation = sum(normalized_deviations) / len(normalized_deviations)
    raw_stability = 100.0 * (1.0 - 0.85 * mean_deviation)
    return round(_clamp(raw_stability, 0.0, 100.0), 3)


def evaluate_frame_state(
    values: dict[TelemetryChannelId, float],
    parameters: SimulationParameters,
) -> tuple[list[TelemetryChannelSample], list[TelemetryAlert], SystemState]:
    """Build typed channel samples, active alerts, and derived system state."""
    samples: list[TelemetryChannelSample] = []
    alerts: list[TelemetryAlert] = []
    has_critical = False
    has_warning = False

    for channel in ALL_CHANNELS:
        spec = parameters.channels[channel]
        value = values[channel]
        channel_status, alert = evaluate_channel_thresholds(channel, value, spec)
        samples.append(
            TelemetryChannelSample(
                channel=channel,
                value=value,
                unit=spec.unit,
                status=channel_status,
            )
        )
        if alert is not None:
            alerts.append(alert)
            if alert.severity == "critical":
                has_critical = True
            elif alert.severity == "warning":
                has_warning = True

    if has_critical:
        system_state: SystemState = "critical"
    elif has_warning:
        system_state = "warning"
    else:
        system_state = "nominal"

    return samples, alerts, system_state


class PlasmaSimulationService:
    """Asynchronous, stateful synthetic plasma telemetry simulator.

    Lifecycle is controlled explicitly via `start`, `pause`, `reset`, and
    `shutdown`. The simulator runs independently of connected WebSocket clients
    and stores recent frames in a bounded `deque`.
    """

    def __init__(
        self,
        *,
        frequency_hz: float = 2.0,
        history_size: int = 300,
        seed: int = 42,
        parameters: SimulationParameters | None = None,
        on_frame: FrameListener | None = None,
    ) -> None:
        if frequency_hz <= 0.0:
            raise ValueError("frequency_hz must be positive")
        if history_size < 1:
            raise ValueError("history_size must be at least 1")

        self._frequency_hz = frequency_hz
        self._dt = 1.0 / frequency_hz
        self._history_size = history_size
        self._seed = seed
        self._parameters = parameters or default_simulation_parameters()
        self._on_frame = on_frame

        self._rng = random.Random(self._seed)
        self._history: deque[TelemetryFrame] = deque(maxlen=self._history_size)
        self._sequence = 0
        self._sim_time_s = 0.0
        self._stream_state: StreamState = "idle"
        self._system_state: SystemState = "idle"
        self._active_alert_count = 0

        self._lock = asyncio.Lock()
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    def set_frame_listener(self, listener: FrameListener | None) -> None:
        """Register or replace the async callback invoked for each generated frame."""
        self._on_frame = listener

    def status(self, *, active_connections: int = 0) -> TelemetryStreamStatus:
        """Return a snapshot of the current simulation lifecycle status."""
        if self._stream_state == "streaming":
            message = "Illustrative synthetic telemetry simulator is streaming."
        elif self._stream_state == "paused":
            message = "Illustrative synthetic telemetry simulator is paused."
        else:
            message = "Illustrative synthetic telemetry simulator is idle."

        return TelemetryStreamStatus(
            status=self._stream_state,
            system_state=self._system_state,
            active_connections=active_connections,
            sequence=self._sequence,
            frequency_hz=self._frequency_hz,
            history_length=len(self._history),
            history_capacity=self._history_size,
            simulation_time_s=round(self._sim_time_s, 4),
            seed=self._seed,
            active_alert_count=self._active_alert_count,
            message=message,
        )

    def history(self, limit: int | None = None) -> TelemetryHistoryResponse:
        """Return buffered frames, optionally limited to the most recent `limit` frames."""
        frames = list(self._history)
        if limit is not None:
            frames = frames[-limit:]
        return TelemetryHistoryResponse(
            count=len(frames),
            capacity=self._history_size,
            frames=frames,
        )

    def _generate_frame_locked(self) -> TelemetryFrame:
        self._sequence += 1
        self._sim_time_s += self._dt
        t = self._sim_time_s

        values: dict[TelemetryChannelId, float] = {}
        for channel in PRIMARY_CHANNELS:
            spec = self._parameters.channels[channel]
            primary = spec.primary_amplitude * math.sin(
                (2.0 * math.pi * t / spec.primary_period_s) + spec.phase_offset
            )
            secondary = spec.secondary_amplitude * math.sin(
                (2.0 * math.pi * t / spec.secondary_period_s) + (spec.phase_offset * 1.7)
            )
            noise = self._rng.gauss(0.0, spec.noise_std) if spec.noise_std > 0.0 else 0.0
            bounded = _clamp(
                spec.nominal_value + primary + secondary + noise,
                spec.min_value,
                spec.max_value,
            )
            values[channel] = round(bounded, 4)

        values["stability_indicator"] = compute_stability_indicator(values, self._parameters)

        samples, alerts, system_state = evaluate_frame_state(values, self._parameters)
        frame = TelemetryFrame(
            sequence=self._sequence,
            timestamp=datetime.now(UTC),
            source="simulator",
            system_state=system_state,
            samples=samples,
            alerts=alerts,
        )

        self._history.append(frame)
        self._system_state = system_state
        self._active_alert_count = len(alerts)
        return frame

    async def step(self) -> TelemetryFrame:
        """Advance the simulator by one deterministic tick and notify the listener."""
        async with self._lock:
            frame = self._generate_frame_locked()
            listener = self._on_frame

        if listener is not None:
            await listener(frame)
        return frame

    async def _run_loop(self) -> None:
        try:
            while not self._stop_event.is_set():
                async with self._lock:
                    if self._stop_event.is_set():
                        break
                    frame = self._generate_frame_locked()
                    listener = self._on_frame

                if listener is not None:
                    await listener(frame)

                try:
                    await asyncio.wait_for(self._stop_event.wait(), timeout=self._dt)
                except TimeoutError:
                    continue
        except asyncio.CancelledError:
            raise

    async def _stop_task_locked(self) -> None:
        task = self._task
        self._stop_event.set()
        self._task = None
        if task is not None and not task.done():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    async def start(self) -> bool:
        """Start the background simulation loop. Returns False if already running."""
        async with self._lock:
            if self.is_running:
                return False
            self._stop_event = asyncio.Event()
            self._stream_state = "streaming"
            if self._system_state in ("idle", "paused"):
                self._system_state = "nominal"
            self._task = asyncio.create_task(
                self._run_loop(),
                name="plasma-vision-telemetry-simulator",
            )
            return True

    async def pause(self) -> bool:
        """Pause the simulation loop while preserving sequence and history."""
        async with self._lock:
            was_running = self.is_running
            await self._stop_task_locked()
            if was_running or self._stream_state == "streaming":
                self._stream_state = "paused"
                self._system_state = "paused"
                return True
            return False

    async def reset(self) -> bool:
        """Stop the simulator, clear history, and reset seed, sequence, and clock."""
        async with self._lock:
            await self._stop_task_locked()
            self._rng = random.Random(self._seed)
            self._history.clear()
            self._sequence = 0
            self._sim_time_s = 0.0
            self._stream_state = "idle"
            self._system_state = "idle"
            self._active_alert_count = 0
            return True

    async def shutdown(self) -> None:
        """Cleanly stop the background simulation loop on application shutdown."""
        async with self._lock:
            await self._stop_task_locked()
            if self._stream_state == "streaming":
                self._stream_state = "paused"
                self._system_state = "paused"
