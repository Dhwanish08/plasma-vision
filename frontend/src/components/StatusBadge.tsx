export type BadgeTone = "neutral" | "cyan" | "ok" | "warn" | "critical";

interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
  pulse?: boolean;
  /** Optional dark-surface variant for the 3D Chamber HUD overlay */
  inverted?: boolean;
}

const LIGHT_TONES: Record<BadgeTone, { wrapper: string; dot: string }> = {
  neutral: {
    wrapper: "border-pv-border text-pv-ink-muted",
    dot: "bg-pv-ink-dim",
  },
  cyan: {
    wrapper: "border-pv-accent/35 bg-pv-accent-soft/60 text-pv-accent",
    dot: "bg-pv-accent",
  },
  ok: {
    wrapper: "border-pv-ok/30 bg-pv-ok/5 text-pv-ok",
    dot: "bg-pv-ok",
  },
  warn: {
    wrapper: "border-pv-warn/35 bg-pv-warn/8 text-pv-warn",
    dot: "bg-pv-warn",
  },
  critical: {
    wrapper: "border-pv-error/40 bg-pv-error/8 text-pv-error",
    dot: "bg-pv-error",
  },
};

const INVERTED_TONES: Record<BadgeTone, { wrapper: string; dot: string }> = {
  neutral: {
    wrapper: "border-slate-500/40 bg-slate-900/60 text-slate-300",
    dot: "bg-slate-400",
  },
  cyan: {
    wrapper: "border-cyan-400/40 bg-cyan-950/50 text-cyan-200",
    dot: "bg-cyan-400",
  },
  ok: {
    wrapper: "border-emerald-400/40 bg-emerald-950/50 text-emerald-200",
    dot: "bg-emerald-400",
  },
  warn: {
    wrapper: "border-amber-400/45 bg-amber-950/55 text-amber-200",
    dot: "bg-amber-400",
  },
  critical: {
    wrapper: "border-red-400/50 bg-red-950/55 text-red-200",
    dot: "bg-red-400",
  },
};

export function StatusBadge({
  label,
  tone,
  pulse = false,
  inverted = false,
}: StatusBadgeProps) {
  const styles = inverted ? INVERTED_TONES[tone] : LIGHT_TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] ${styles.wrapper}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${styles.dot} ${pulse ? "animate-pulse" : ""}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
