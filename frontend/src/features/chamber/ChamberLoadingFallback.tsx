/**
 * Loading fallback displayed while the lazy-loaded 3D Chamber chunk
 * (Three.js, React Three Fiber, and Drei) is fetched and initialized.
 */
export function ChamberLoadingFallback() {
  return (
    <section
      className="mx-auto flex h-[calc(100vh-8.5rem)] min-h-[520px] max-w-[1600px] flex-col"
      aria-busy="true"
      aria-label="Loading 3D plasma chamber viewport"
    >
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-sm border border-pv-border bg-pv-viewport px-6 text-center">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-pv-border" />
          <div className="absolute inset-1.5 animate-spin rounded-full border border-transparent border-t-pv-accent border-r-pv-accent/40" />
          <div className="absolute inset-4 rounded-full border border-dashed border-pv-border-strong" />
          <div className="h-2 w-2 rounded-full bg-pv-accent/80" />
        </div>

        <div className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-pv-accent">
          CHM-02 · Simulated Torus
        </div>
        <h2 className="mt-1.5 text-sm font-semibold tracking-tight text-pv-ink">
          Initializing 3D Chamber Viewport
        </h2>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-pv-ink-muted">
          Loading WebGL rendering modules on demand. Telemetry streaming continues
          in the background.
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-sm border border-pv-border bg-pv-surface px-3 py-1.5 font-mono text-[10px] text-pv-ink-dim">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pv-accent" />
          <span>Fetching scene bundle…</span>
        </div>
      </div>
    </section>
  );
}
