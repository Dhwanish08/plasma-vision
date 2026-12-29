"""Operating parameters and illustrative safety thresholds for the synthetic simulator.

NOTE: These values define a bounded, smooth synthetic signal generator for
software development and visualization prototyping. They do NOT represent a
validated physical plasma model, real reactor specification, or hardware limit.
"""

from pydantic import BaseModel, Field

from app.schemas.telemetry import TelemetryChannelId


class ChannelSpec(BaseModel):
    """Bounds, waveform parameters, and alert thresholds for a synthetic channel."""

    channel: TelemetryChannelId
    unit: str
    min_value: float
    max_value: float
    nominal_value: float
    primary_amplitude: float = 0.0
    primary_period_s: float = Field(default=20.0, gt=0.0)
    secondary_amplitude: float = 0.0
    secondary_period_s: float = Field(default=7.0, gt=0.0)
    phase_offset: float = 0.0
    noise_std: float = Field(default=0.0, ge=0.0)
    warning_high: float | None = None
    critical_high: float | None = None
    warning_low: float | None = None
    critical_low: float | None = None


class SimulationParameters(BaseModel):
    """Complete operating configuration for the synthetic telemetry simulator."""

    channels: dict[TelemetryChannelId, ChannelSpec]
    stability_warning_low: float = 70.0
    stability_critical_low: float = 45.0


def default_simulation_parameters() -> SimulationParameters:
    """Return default illustrative operating parameters for the 6 synthetic channels."""
    specs = [
        ChannelSpec(
            channel="plasma_temperature",
            unit="MK",
            min_value=40.0,
            max_value=180.0,
            nominal_value=110.0,
            primary_amplitude=28.0,
            primary_period_s=28.0,
            secondary_amplitude=9.0,
            secondary_period_s=9.5,
            phase_offset=0.2,
            noise_std=1.2,
            warning_high=142.0,
            critical_high=162.0,
        ),
        ChannelSpec(
            channel="chamber_pressure",
            unit="Pa",
            min_value=0.1,
            max_value=8.0,
            nominal_value=2.4,
            primary_amplitude=1.6,
            primary_period_s=34.0,
            secondary_amplitude=0.45,
            secondary_period_s=11.0,
            phase_offset=1.1,
            noise_std=0.08,
            warning_high=4.8,
            critical_high=6.4,
        ),
        ChannelSpec(
            channel="magnetic_field",
            unit="T",
            min_value=3.0,
            max_value=12.0,
            nominal_value=7.5,
            primary_amplitude=1.9,
            primary_period_s=40.0,
            secondary_amplitude=0.5,
            secondary_period_s=13.0,
            phase_offset=2.3,
            noise_std=0.06,
            warning_low=5.2,
            critical_low=4.0,
            warning_high=10.2,
            critical_high=11.2,
        ),
        ChannelSpec(
            channel="plasma_density",
            unit="10^19/m³",
            min_value=1.0,
            max_value=16.0,
            nominal_value=8.2,
            primary_amplitude=3.1,
            primary_period_s=31.0,
            secondary_amplitude=0.9,
            secondary_period_s=8.5,
            phase_offset=0.7,
            noise_std=0.18,
            warning_high=12.2,
            critical_high=14.2,
        ),
        ChannelSpec(
            channel="energy_input",
            unit="MW",
            min_value=5.0,
            max_value=65.0,
            nominal_value=32.0,
            primary_amplitude=14.0,
            primary_period_s=24.0,
            secondary_amplitude=4.0,
            secondary_period_s=7.5,
            phase_offset=1.7,
            noise_std=0.6,
            warning_high=48.0,
            critical_high=56.0,
        ),
        ChannelSpec(
            channel="stability_indicator",
            unit="%",
            min_value=0.0,
            max_value=100.0,
            nominal_value=95.0,
            warning_low=70.0,
            critical_low=45.0,
        ),
    ]
    return SimulationParameters(channels={spec.channel: spec for spec in specs})
