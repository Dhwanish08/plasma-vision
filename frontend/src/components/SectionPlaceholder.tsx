interface SectionPlaceholderProps {
  code: string;
  title: string;
  summary: string;
  readyStack: string[];
}

export function SectionPlaceholder({
  code,
  title,
  summary,
  readyStack,
}: SectionPlaceholderProps) {
  return (
    <section className="mx-auto max-w-4xl">
      <div className="rounded-md border border-pv-border bg-pv-surface/90 p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <span className="rounded border border-pv-border-strong bg-pv-surface-elevated px-2 py-0.5 font-mono text-[11px] tracking-wider text-pv-accent">
            {code}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-pv-ink-dim">
            Scaffold Ready
          </span>
        </div>

        <h2 className="mt-4 text-xl font-semibold tracking-tight text-pv-ink">
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pv-ink-muted">
          {summary}
        </p>

        <div className="mt-6 border-t border-pv-border pt-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-pv-ink-dim">
            Configured Stack
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {readyStack.map((item) => (
              <li
                key={item}
                className="rounded border border-pv-border bg-pv-canvas px-2.5 py-1 font-mono text-[11px] text-pv-ink-muted"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
