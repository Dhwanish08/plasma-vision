import asyncio
from datetime import UTC

from app.core.simulation_config import default_simulation_parameters
from app.schemas.telemetry import TelemetryFrame
from app.services.simulation import (
    ALL_CHANNELS,
    PlasmaSimulationService,
    evaluate_frame_state,
)


def test_signal_bounds_and_schema_validation() -> None:
    params = default_simulation_parameters()
    sim = PlasmaSimulationService(frequency_hz=10.0, history_size=100, seed=123, parameters=params)

    async def run() -> None:
        for expected_seq in range(1, 61):
            frame = await sim.step()
            validated = TelemetryFrame.model_validate(frame.model_dump())
            assert validated.sequence == expected_seq
            assert validated.timestamp.tzinfo is not None
            assert validated.timestamp.utcoffset() == UTC.utcoffset(validated.timestamp)
            assert len(validated.samples) == 6

            channel_map = {sample.channel: sample for sample in validated.samples}
            assert set(channel_map.keys()) == set(ALL_CHANNELS)

            for channel_id, sample in channel_map.items():
                spec = params.channels[channel_id]
                assert spec.min_value <= sample.value <= spec.max_value
                assert sample.unit == spec.unit

    asyncio.run(run())


def test_reproducible_seed() -> None:
    sim_a = PlasmaSimulationService(frequency_hz=5.0, history_size=20, seed=99)
    sim_b = PlasmaSimulationService(frequency_hz=5.0, history_size=20, seed=99)

    async def run() -> tuple[list[TelemetryFrame], list[TelemetryFrame]]:
        frames_a = [await sim_a.step() for _ in range(10)]
        frames_b = [await sim_b.step() for _ in range(10)]
        return frames_a, frames_b

    frames_a, frames_b = asyncio.run(run())
    for a, b in zip(frames_a, frames_b, strict=True):
        assert a.sequence == b.sequence
        assert a.system_state == b.system_state
        assert [(s.channel, s.value) for s in a.samples] == [
            (s.channel, s.value) for s in b.samples
        ]


def test_start_pause_reset_and_duplicate_start_prevention() -> None:
    sim = PlasmaSimulationService(frequency_hz=50.0, history_size=50, seed=7)

    async def run() -> None:
        assert sim.status().status == "idle"
        assert sim.status().system_state == "idle"

        # Start once succeeds; duplicate start returns False
        assert await sim.start() is True
        assert sim.is_running is True
        assert sim.status().status == "streaming"
        assert await sim.start() is False

        # Generate a deterministic frame while running and pause
        await sim.step()
        assert await sim.pause() is True
        assert sim.is_running is False
        assert sim.status().status == "paused"
        assert sim.status().system_state == "paused"
        seq_after_pause = sim.status().sequence
        assert seq_after_pause >= 1

        # Pausing again returns False
        assert await sim.pause() is False

        # Reset clears sequence, clock, and history
        assert await sim.reset() is True
        reset_status = sim.status()
        assert reset_status.status == "idle"
        assert reset_status.system_state == "idle"
        assert reset_status.sequence == 0
        assert reset_status.history_length == 0
        assert reset_status.simulation_time_s == 0.0
        assert reset_status.active_alert_count == 0

        await sim.shutdown()

    asyncio.run(run())


def test_history_buffer_limit() -> None:
    sim = PlasmaSimulationService(frequency_hz=10.0, history_size=5, seed=11)

    async def run() -> None:
        for _ in range(12):
            await sim.step()

        full_history = sim.history()
        assert full_history.capacity == 5
        assert full_history.count == 5
        assert [f.sequence for f in full_history.frames] == [8, 9, 10, 11, 12]

        limited = sim.history(limit=2)
        assert limited.count == 2
        assert limited.capacity == 5
        assert [f.sequence for f in limited.frames] == [11, 12]

    asyncio.run(run())


def test_alert_threshold_transitions() -> None:
    params = default_simulation_parameters()
    base_values = {
        "plasma_temperature": 110.0,
        "chamber_pressure": 2.4,
        "magnetic_field": 7.5,
        "plasma_density": 8.2,
        "energy_input": 32.0,
        "stability_indicator": 92.0,
    }

    # Nominal
    _, alerts, state = evaluate_frame_state(base_values, params)
    assert state == "nominal"
    assert alerts == []

    # Warning high on temperature
    warn_values = {**base_values, "plasma_temperature": 150.0}
    _, alerts, state = evaluate_frame_state(warn_values, params)
    assert state == "warning"
    assert any(a.channel == "plasma_temperature" and a.severity == "warning" for a in alerts)

    # Critical low on magnetic field + warning high on temperature => overall critical
    crit_values = {**warn_values, "magnetic_field": 3.5}
    _, alerts, state = evaluate_frame_state(crit_values, params)
    assert state == "critical"
    assert any(a.channel == "magnetic_field" and a.severity == "critical" for a in alerts)
    assert len(alerts) == 2

    # Recovery back to nominal
    _, alerts, state = evaluate_frame_state(base_values, params)
    assert state == "nominal"
    assert alerts == []


def test_simulation_runs_independently_of_ws_clients() -> None:
    sim = PlasmaSimulationService(frequency_hz=10.0, history_size=10, seed=5)

    async def run() -> None:
        frame = await sim.step()
        assert frame.sequence == 1
        assert sim.status(active_connections=0).history_length == 1

    asyncio.run(run())
