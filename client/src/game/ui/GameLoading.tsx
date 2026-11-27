export function GameLoading({
  message = 'LACING UP THE 3D COURSE',
}: {
  message?: string;
}) {
  return (
    <div className="relative flex h-[100dvh] min-h-screen w-full flex-col overflow-hidden bg-ink px-5 py-8 text-white">
      <div className="caution-stripes absolute inset-x-0 top-0 h-2" />

      <div className="flex items-center justify-between font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
        <span>BQ or Bust</span>
        <span>3D // Boot</span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        <div className="relative h-16 w-16">
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-white/20 border-t-strava" />
          <div className="absolute inset-3 border-2 border-white/20" />
        </div>
        <p className="text-center font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-white/80">
          {message}
        </p>
        <div className="h-1.5 w-52 overflow-hidden bg-white/10">
          <div className="h-full w-1/2 animate-pulse bg-strava" />
        </div>
      </div>

      <p className="text-center font-mono text-[8px] uppercase tracking-[0.2em] text-white/40">
        Loading the three.js chunk. No external models, images or audio.
      </p>
    </div>
  );
}
