import type { TelemetryChannelId } from "../types/api";

export interface ChannelMeta {
  id: TelemetryChannelId;
  code: string;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  color: string;
  min: number;
  max: number;
  warningHigh?: number;
  criticalHigh?: number;
  warningLow?: number;
  criticalLow?: number;
}

/**
 * Channel metadata mirroring backend/app/core/simulation_config.py.
 * These are illustrative operating bounds and thresholds for the synthetic
 * simulator, not physical reactor specifications.
 */
export const CHANNEL_ORDER: TelemetryChannelId[] = [
  "plasma_temperature",
  "chamber_pressure",
  "magnetic_field",
  "plasma_density",
  "energy_input",
  "stability_indicator",
];

export const CHANNEL_META: Record<TelemetryChannelId, ChannelMeta> = {
  plasma_temperature: {
    id: "plasma_temperature",
    code: "CH-01",
    label: "Plasma Temperature",
    shortLabel: "Temp",
    unit: "MK",
    decimals: 1,
    color: "#0f5c6e",
    min: 40,
    max: 180,
    warningHigh: 142,
    criticalHigh: 162,
  },
  chamber_pressure: {
    id: "chamber_pressure",
    code: "CH-02",
    label: "Chamber Pressure",
    shortLabel: "Pressure",
    unit: "Pa",
    decimals: 2,
    color: "#2b6cb0",
    min: 0.1,
    max: 8.0,
    warningHigh: 4.8,
    criticalHigh: 6.4,
  },
  magnetic_field: {
    id: "magnetic_field",
    code: "CH-03",
    label: "Magnetic Field",
    shortLabel: "B-Field",
    unit: "T",
    decimals: 2,
    color: "#3f5a75",
    min: 3.0,
    max: 12.0,
    warningLow: 5.2,
    criticalLow: 4.0,
    warningHigh: 10.2,
    criticalHigh: 11.2,
  },
  plasma_density: {
    id: "plasma_density",
    code: "CH-04",
    label: "Plasma Density",
    shortLabel: "Density",
    unit: "10^19/m³",
    decimals: 2,
    color: "#1f6b4f",
    min: 1.0,
    max: 16.0,
    warningHigh: 12.2,
    criticalHigh: 14.2,
  },
  energy_input: {
    id: "energy_input",
    code: "CH-05",
    label: "Energy Input",
    shortLabel: "Power",
    unit: "MW",
    decimals: 1,
    color: "#a66308",
    min: 5.0,
    max: 65.0,
    warningHigh: 48.0,
    criticalHigh: 56.0,
  },
  stability_indicator: {
    id: "stability_indicator",
    code: "CH-06",
    label: "Stability Indicator",
    shortLabel: "Stability",
    unit: "%",
    decimals: 1,
    color: "#264653",
    min: 0.0,
    max: 100.0,
    warningLow: 70.0,
    criticalLow: 45.0,
  },
};

export function formatThresholdSummary(meta: ChannelMeta): string {
  const parts: string[] = [];
  if (meta.warningLow !== undefined) parts.push(`W≤${meta.warningLow}`);
  if (meta.criticalLow !== undefined) parts.push(`C≤${meta.criticalLow}`);
  if (meta.warningHigh !== undefined) parts.push(`W≥${meta.warningHigh}`);
  if (meta.criticalHigh !== undefined) parts.push(`C≥${meta.criticalHigh}`);
  return parts.join(" · ");
}

export function formatChannelValue(
  value: number | undefined,
  decimals: number
): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(decimals);
}

export function formatUtcTime(iso: string | null): string {
  if (!iso) return "—";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "—";
  return new Date(parsed).toISOString().slice(11, 23) + " UTC";
}

export function formatUtcShort(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "--:--:--";
  return new Date(parsed).toISOString().slice(11, 19);
}
