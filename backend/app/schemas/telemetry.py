from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

TelemetryChannelId = Literal[
    "plasma_temperature",
    "chamber_pressure",
    "magnetic_field",
    "plasma_density",
    "energy_input",
    "stability_indicator",
]

ChannelStatus = Literal["nominal", "warning", "critical"]
SystemState = Literal["idle", "nominal", "warning", "critical", "paused"]
AlertSeverity = Literal["warning", "critical"]
StreamState = Literal["idle", "streaming", "paused"]


class TelemetryChannelSample(BaseModel):
    """Single scalar measurement channel inside a telemetry frame."""

    channel: TelemetryChannelId = Field(description="Instrument channel identifier")
    value: float = Field(description="Synthetic scalar value")
    unit: str = Field(description="SI or engineering unit")
    status: ChannelStatus = Field(
        default="nominal",
        description="Illustrative threshold status for this channel",
    )


class TelemetryAlert(BaseModel):
    """Threshold alert derived from an illustrative synthetic channel value."""

    id: str = Field(description="Stable alert identifier for the channel and severity")
    channel: TelemetryChannelId = Field(description="Channel that triggered the alert")
    severity: AlertSeverity = Field(description="Alert severity level")
    message: str = Field(description="Human-readable alert description")
    value: float = Field(description="Channel value at evaluation time")
    threshold: float = Field(description="Configured threshold that was crossed")
    active: bool = Field(default=True, description="Whether the alert is currently active")


class TelemetryFrame(BaseModel):
    """Typed telemetry frame emitted by the simulation engine."""

    sequence: int = Field(ge=1, description="Unique monotonic frame sequence number")
    timestamp: datetime = Field(description="UTC timestamp of the sample frame")
    source: Literal["simulator", "playback"] = Field(
        default="simulator",
        description="Origin of the telemetry frame",
    )
    system_state: SystemState = Field(
        description="Overall illustrative system state for this frame"
    )
    samples: list[TelemetryChannelSample] = Field(
        default_factory=list,
        description="Channel measurements captured in this frame",
    )
    alerts: list[TelemetryAlert] = Field(
        default_factory=list,
        description="Active illustrative threshold alerts for this frame",
    )


class TelemetryStreamStatus(BaseModel):
    """Current lifecycle and connection status for telemetry simulation."""

    status: StreamState = "idle"
    system_state: SystemState = "idle"
    active_connections: int = Field(ge=0, default=0)
    sequence: int = Field(ge=0, default=0)
    frequency_hz: float = Field(gt=0.0, default=2.0)
    history_length: int = Field(ge=0, default=0)
    history_capacity: int = Field(ge=1, default=300)
    simulation_time_s: float = Field(ge=0.0, default=0.0)
    seed: int = 42
    active_alert_count: int = Field(ge=0, default=0)
    message: str = "Illustrative synthetic telemetry simulator is idle."


class TelemetryHistoryResponse(BaseModel):
    """Bounded historical telemetry buffer response."""

    count: int = Field(ge=0)
    capacity: int = Field(ge=1)
    frames: list[TelemetryFrame] = Field(default_factory=list)


class TelemetryControlResponse(BaseModel):
    """Response returned by simulation lifecycle control endpoints."""

    action: Literal["start", "pause", "reset"]
    changed: bool
    status: TelemetryStreamStatus


class TelemetryWsMessage(BaseModel):
    """Envelope sent over WS /api/ws/telemetry."""

    type: Literal["connection_status", "frame"]
    status: TelemetryStreamStatus | None = None
    frame: TelemetryFrame | None = None
