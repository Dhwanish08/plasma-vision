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
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-md border border-pv-border bg-pv-canvas px-6 text-center">
        {/* Subtle concentric ring loader evoking the toroidal chamber */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-pv-border-strong" />
          <div className="absolute inset-1.5 animate-spin rounded-full border-2 border-transparent border-t-pv-accent border-r-pv-accent/40" />
          <div className="absolute inset-5 rounded-full border border-dashed border-pv-accent/30" />
          <div className="h-3 w-3 rounded-full bg-pv-accent/80 shadow-[0_0_16px_rgba(56,189,248,0.65)]" />
        </div>

        <div className="mt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-pv-accent">
          CHM-02 · Simulated Torus
        </div>
        <h2 className="mt-1.5 text-sm font-semibold tracking-tight text-pv-ink">
          Initializing 3D Chamber Viewport
        </h2>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-pv-ink-muted">
          Loading WebGL rendering modules on demand. Telemetry streaming continues
          in the background.
        </p>

        <div className="mt-6 flex items-center gap-2 rounded border border-pv-border bg-pv-surface/80 px-3 py-1.5 font-mono text-[10px] text-pv-ink-dim">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pv-accent" />
          <span>Fetching scene bundle…</span>
        </div>
      </div>
    </section>
  );
}
