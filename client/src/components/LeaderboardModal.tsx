import { useCallback, useEffect, useState } from 'react';
import { CloudSun, RefreshCw, Trophy, WifiOff, X } from 'lucide-react';
import { getDaily, type DailyInfo, type DailyRun } from '../services/api';
import { formatPace, formatTime } from '../utils/formatters';

const STATUS_STYLE: Record<DailyRun['status'], string> = {
  BQ_QUALIFIED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  FINISHED: 'border-slate-200 bg-slate-100 text-slate-600',
  DNF: 'border-red-200 bg-red-50 text-red-700',
};

const STATUS_LABEL: Record<DailyRun['status'], string> = {
  BQ_QUALIFIED: 'BQ',
  FINISHED: 'FIN',
  DNF: 'DNF',
};

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  highlightRunId?: string;
}

export function LeaderboardModal({ open, onClose, highlightRunId }: LeaderboardModalProps) {
  const [data, setData] = useState<DailyInfo | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const info = await getDaily();
    setData(info);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const runs = data
    ? [...data.runs].sort(
        (a, b) => b.distanceMiles - a.distanceMiles || a.finishTimeSec - b.finishTimeSec,
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="flex max-h-[88vh] w-full max-w-md animate-slide-up flex-col border-2 border-ink bg-slate-50 shadow-[0_-8px_0_0_#FC4C02] sm:shadow-[8px_8px_0_0_#FC4C02]"
      >
        <div className="caution-stripes h-2 w-full shrink-0" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-orange-700">
              <Trophy className="h-3.5 w-3.5" />
              Daily marathon // top 20
            </div>
            <h2 id="leaderboard-title" className="mt-1 text-2xl font-black tracking-tight text-ink">
              Today&apos;s board
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-wide text-slate-400">
              <span>{data?.date ?? 'Syncing UTC date'}</span>
              {data?.weather && (
                <span className="inline-flex items-center gap-1">
                  <CloudSun className="h-3 w-3 text-strava" />
                  {data.weather}
                </span>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="Refresh leaderboard"
              className="flex h-8 w-8 items-center justify-center border border-slate-300 bg-white text-slate-500 hover:border-ink hover:text-ink disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="flex h-8 w-8 items-center justify-center border border-slate-300 bg-white text-slate-500 hover:border-ink hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading && !data ? (
            <div className="space-y-0 divide-y divide-slate-200">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 px-4 py-3">
                  <div className="h-5 w-5 animate-pulse bg-slate-200" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="h-3.5 w-28 animate-pulse bg-slate-200" />
                    <div className="h-2.5 w-20 animate-pulse bg-slate-100" />
                  </div>
                  <div className="h-3.5 w-14 animate-pulse bg-slate-200" />
                </div>
              ))}
            </div>
          ) : data?.offline ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center border-2 border-ink bg-amber-100 text-ink">
                <WifiOff className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-black tracking-tight text-ink">Board server offline</h3>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
                The live leaderboard is unavailable in local mode. Your run and challenge link still
                work.
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-4 border-2 border-ink bg-white px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink hover:bg-orange-50"
              >
                Retry connection
              </button>
            </div>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center border-2 border-ink bg-orange-50 text-strava">
                <Trophy className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-black tracking-tight text-ink">No finishers yet</h3>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
                The course is empty. Finish a daily run and become the first name on the board.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {runs.map((run, index) => {
                const highlighted = run.id === highlightRunId;
                const pace =
                  run.distanceMiles > 0 ? formatPace(run.finishTimeSec / run.distanceMiles) : '—';

                return (
                  <div
                    key={run.id || `${run.nickname}-${index}`}
                    className={`flex items-center gap-3 px-4 py-3 ${
                      highlighted ? 'bg-orange-50 ring-1 ring-inset ring-strava' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-[11px] font-bold ${
                        index < 3
                          ? 'border-ink bg-ink text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-ink">{run.nickname}</p>
                        <span
                          className={`shrink-0 border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wide ${STATUS_STYLE[run.status]}`}
                        >
                          {STATUS_LABEL[run.status]}
                        </span>
                        {run.ghost && (
                          <span className="shrink-0 border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wide text-slate-400">
                            Ghost
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-wide text-slate-400">
                        {run.status === 'DNF' ? 'DNF' : `${run.distanceMiles.toFixed(1)} mi`} ·{' '}
                        {run.garminStatus}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-bold text-ink">
                        {run.status === 'DNF'
                          ? `${run.distanceMiles.toFixed(1)} mi`
                          : formatTime(run.finishTimeSec)}
                      </p>
                      <p className="font-mono text-[9px] text-slate-400">{pace}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3">
          <p className="text-center font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-slate-400">
            Ranked by distance desc, then time asc // resets 00:00 UTC
          </p>
          <p className="mt-1 text-center font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-slate-400">
            <span className="font-bold text-slate-500">Ghost</span> = pacer ghost, not a real runner
          </p>
        </div>
      </div>
    </div>
  );
}
