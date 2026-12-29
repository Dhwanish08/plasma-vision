export type BadgeTone = "neutral" | "cyan" | "ok" | "warn" | "critical";

interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
  pulse?: boolean;
}

const TONE_CLASSES: Record<BadgeTone, { wrapper: string; dot: string }> = {
  neutral: {
    wrapper: "border-pv-border-strong bg-pv-surface-elevated text-pv-ink-muted",
    dot: "bg-pv-ink-dim",
  },
  cyan: {
    wrapper: "border-pv-accent/35 bg-pv-accent-soft text-pv-accent",
    dot: "bg-pv-accent",
  },
  ok: {
    wrapper: "border-pv-ok/35 bg-pv-ok/10 text-pv-ok",
    dot: "bg-pv-ok",
  },
  warn: {
    wrapper: "border-pv-warn/40 bg-pv-warn/10 text-pv-warn",
    dot: "bg-pv-warn",
  },
  critical: {
    wrapper: "border-pv-error/45 bg-pv-error/10 text-pv-error",
    dot: "bg-pv-error",
  },
};

export function StatusBadge({ label, tone, pulse = false }: StatusBadgeProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${styles.wrapper}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${styles.dot}`}
          />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      </span>
      {label}
    </span>
  );
}
