import { useEffect, useState } from 'react';
import { BatteryWarning, Loader2, PlayCircle, XCircle } from 'lucide-react';

interface BonkRescueModalProps {
  open: boolean;
  onRevive: () => Promise<boolean>;
  onQuit: () => void;
}

export function BonkRescueModal({ open, onRevive, onQuit }: BonkRescueModalProps) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setWorking(false);
      setError(null);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const handleRevive = async () => {
    if (working) return;
    setWorking(true);
    setError(null);
    const success = await onRevive();
    setWorking(false);

    if (!success) {
      setError('No sponsor break available. Try again or call it a day.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bonk-title"
        className="w-full max-w-md animate-slide-up border-2 border-ink bg-slate-50 shadow-[0_-8px_0_0_#FC4C02] sm:shadow-[8px_8px_0_0_#FC4C02]"
      >
        <div className="caution-stripes h-2 w-full" />

        <div className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink bg-amber-400 text-ink">
              <BatteryWarning className="h-6 w-6" />
            </span>
            <div>
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-red-600">
                System failure // stamina 0
              </p>
              <h2 id="bonk-title" className="mt-1 text-4xl font-black leading-none tracking-tighter text-ink">
                BONK.
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            The Wall has taken the wheel. Your legs are negotiating with gravity, and the
            negotiations are not going well.
          </p>

          <div className="mt-4 border-2 border-ink bg-white p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Sponsor offer
              </span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                +32 stamina
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Watch a short sponsor break and get one second wind. It is not selling out if it is
              for a marathon.
            </p>
          </div>

          {error && (
            <p className="mt-3 border border-red-200 bg-red-50 px-3 py-2 font-mono text-[10px] leading-relaxed text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleRevive}
            disabled={working}
            className="mt-4 flex w-full items-center justify-center gap-2 border-2 border-ink bg-strava px-4 py-3.5 text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:opacity-80"
          >
            {working ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
                  Brewing espresso...
                </span>
              </>
            ) : (
              <>
                <PlayCircle className="h-4 w-4" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
                  Watch sponsor break
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onQuit}
            disabled={working}
            className="mt-2 flex w-full items-center justify-center gap-2 border-2 border-slate-300 bg-white px-4 py-3 text-slate-600 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <XCircle className="h-4 w-4" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
              Call it a day (DNF)
            </span>
          </button>

          <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
            One rescue per run. Use it wisely.
          </p>
        </div>
      </div>
    </div>
  );
}
