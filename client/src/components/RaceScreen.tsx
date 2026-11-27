import { useEffect, useRef } from 'react';
import { ArrowRight, Flame, MapPin, Timer, Zap } from 'lucide-react';
import {
  EFFORT_LABELS,
  TOTAL_MILES,
  getLateFadeSec,
  getNextMilestone,
  getPaceSecPerMile,
  getProjectedDeltaSec,
  getProjectedFinishSec,
} from '../engine/simulator';
import type { EffortLevel, GameState, RaceLogEntry } from '../types/game';
import { formatMile, formatPace, formatTime } from '../utils/formatters';
import { RaceEventCard } from './RaceEventCard';
import { SiteFooter } from './FooterPages';

const EFFORTS: { id: EffortLevel; short: string }[] = [
  { id: 'zone2', short: 'Z2' },
  { id: 'steady', short: 'STD' },
  { id: 'send_it', short: 'SND' },
];

const LOG_TONES: Record<RaceLogEntry['type'], string> = {
  info: 'text-slate-300',
  warning: 'text-amber-300',
  success: 'text-emerald-300',
  danger: 'text-red-300',
};

function shortPace(seconds: number): string {
  return formatPace(seconds).replace('/mi', '');
}

function shortDelta(seconds: number): string {
  const abs = Math.abs(Math.round(seconds));
  const minutes = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${seconds <= 0 ? '−' : '+'}${minutes}:${String(secs).padStart(2, '0')}`;
}

function Meter({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
          {label}
        </span>
        <span className="font-mono text-[11px] font-bold text-ink">{Math.round(value)}</span>
      </div>
      <div className="mt-1 h-2 w-full bg-slate-200">
        <div
          className={`h-full transition-all duration-500 ${tone}`}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

function HudStat({
  label,
  value,
  sub,
  subTone = 'text-slate-400',
}: {
  label: string;
  value: string;
  sub?: string;
  subTone?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {label}
      </p>
      <p className="mt-0.5 truncate font-mono text-[15px] font-bold leading-tight tracking-tight text-ink">
        {value}
      </p>
      {sub && <p className={`mt-0.5 font-mono text-[8px] font-semibold tracking-wide ${subTone}`}>{sub}</p>}
    </div>
  );
}

interface RaceScreenProps {
  state: GameState;
  onEffort: (effort: EffortLevel) => void;
  onAdvance: () => void;
  onChoice: (index: number) => void;
  onNavigate: (path: string) => void;
}

export function RaceScreen({ state, onEffort, onAdvance, onChoice, onNavigate }: RaceScreenProps) {
  const eventRef = useRef<HTMLDivElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const nextMile = getNextMilestone(state);
  const projected = getProjectedFinishSec(state);
  const delta = getProjectedDeltaSec(state);
  const event = state.currentEvent;
  const canAdvance = state.status === 'RUNNING' && !event && state.currentMile < TOTAL_MILES;
  const progress = Math.min(100, (state.currentMile / TOTAL_MILES) * 100);
  const staminaTone =
    state.stamina > 55 ? 'bg-emerald-600' : state.stamina > 25 ? 'bg-amber-500' : 'bg-red-600';
  const giTone =
    state.giDistress > 70 ? 'bg-red-600' : state.giDistress > 40 ? 'bg-amber-500' : 'bg-emerald-600';

  useEffect(() => {
    if (event) {
      eventRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [event?.id]);

  useEffect(() => {
    const element = logRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [state.logs.length]);

  const ctaLabel = event
    ? 'Resolve event above'
    : state.status === 'BONK_RESCUE'
      ? 'Bonked — decision required'
      : `Run to mile ${formatMile(nextMile)}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-white/95 backdrop-blur">
        <div className="px-4 pt-3">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink">
              <span className="h-2 w-2 animate-pulse bg-strava" />
              BQ or Bust // Live
            </span>
            <span className="max-w-[45%] truncate border border-slate-300 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400">
              SEED {state.seed}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 border-y border-slate-200 py-2">
            <HudStat label="Mile" value={`${formatMile(state.currentMile)} / 26.2`} sub="26.2 mi total" />
            <HudStat label="Elapsed" value={formatTime(state.elapsedTimeSec)} sub={`TGT ${formatTime(state.targetTimeSec)}`} />
            <HudStat
              label="Projected"
              value={formatTime(projected)}
              sub={`${shortDelta(delta)} vs target`}
              subTone={delta <= 0 ? 'text-emerald-600' : 'text-red-600'}
            />
          </div>

          <div className="pt-2">
            <div className="relative h-2 w-full overflow-hidden bg-slate-200">
              <div
                className="h-full bg-strava transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
              <div className="absolute left-1/2 top-0 h-full w-px bg-white/80" />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[8px] font-semibold uppercase tracking-widest text-slate-400">
              <span>0</span>
              <span>13.1</span>
              <span>26.2</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pb-2 pt-1">
            <Meter label="Stamina" value={state.stamina} tone={staminaTone} />
            <Meter label="GI distress" value={state.giDistress} tone={giTone} />
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-4 px-4 pb-4 pt-4">
        {event && (
          <div ref={eventRef} className="scroll-mt-52">
            <RaceEventCard event={event} mile={state.currentMile} onChoice={onChoice} />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <div className="border border-slate-200 bg-white p-2.5">
            <p className="flex items-center gap-1 font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
              <Flame className="h-3 w-3 text-strava" /> Hype
            </p>
            <p className="mt-1 font-mono text-lg font-bold leading-none text-ink">{state.hype}</p>
          </div>
          <div className="border border-slate-200 bg-white p-2.5">
            <p className="flex items-center gap-1 font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
              <MapPin className="h-3 w-3 text-strava" /> Porta
            </p>
            <p className="mt-1 font-mono text-lg font-bold leading-none text-ink">
              {state.portaPottyCount}/3
            </p>
          </div>
          <div className="border border-slate-200 bg-white p-2.5">
            <p className="flex items-center gap-1 font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
              <Zap className="h-3 w-3 text-strava" /> Events
            </p>
            <p className="mt-1 font-mono text-lg font-bold leading-none text-ink">
              {state.usedEventIds.length}
            </p>
          </div>
        </div>

        <section>
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              <Timer className="h-3.5 w-3.5" /> Race log
            </h2>
            <span className="font-mono text-[9px] uppercase tracking-wide text-slate-400">
              {state.logs.length} entries
            </span>
          </div>

          <div
            ref={logRef}
            className="terminal-grid mt-2 max-h-80 overflow-y-auto border-2 border-ink bg-ink p-3 font-mono text-[11px] leading-relaxed text-slate-300"
          >
            {state.logs.map((entry, index) => (
              <div
                key={`${entry.mile}-${index}-${entry.title}`}
                className="border-b border-slate-800 py-2 first:pt-0 last:border-0"
              >
                <div className="flex items-center gap-2">
                  <span className="bg-white/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-slate-300">
                    MI {formatMile(entry.mile)}
                  </span>
                  <span className={`font-bold ${LOG_TONES[entry.type]}`}>{entry.title}</span>
                </div>
                <p className="mt-1 break-words text-slate-400">{entry.message}</p>
              </div>
            ))}
            <span className="inline-block h-3 w-1.5 animate-blink bg-strava align-middle" />
          </div>
        </section>
      </main>

      <div className="sticky bottom-0 z-30 border-t-2 border-ink bg-white px-4 pt-3 safe-bottom">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Pacing strategy
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wide text-slate-400">
            Next: mile {formatMile(nextMile)}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {EFFORTS.map((effort) => {
            const selected = state.effort === effort.id;
            const disabled = Boolean(event) || state.status !== 'RUNNING';
            return (
              <button
                key={effort.id}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => onEffort(effort.id)}
                className={`border-2 px-1 py-2 text-center transition-colors disabled:cursor-not-allowed ${
                  selected
                    ? 'border-strava bg-strava text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400 disabled:opacity-50'
                }`}
              >
                <span className="block font-mono text-[8px] font-bold uppercase tracking-[0.12em] opacity-70">
                  {effort.short}
                </span>
                <span className="block text-[11px] font-black uppercase leading-tight">
                  {EFFORT_LABELS[effort.id]}
                </span>
                <span className={`mt-0.5 block font-mono text-[9px] ${selected ? 'text-white/80' : 'text-slate-400'}`}>
                  {shortPace(
                    getPaceSecPerMile(
                      state.archetype,
                      effort.id,
                      getLateFadeSec(state.currentMile, nextMile, state.stamina),
                    ),
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canAdvance}
          onClick={onAdvance}
          className={`mt-2 flex w-full items-center justify-between px-4 py-3.5 transition-colors ${
            canAdvance
              ? 'bg-ink text-white hover:bg-slate-800'
              : 'cursor-not-allowed bg-slate-200 text-slate-500'
          }`}
        >
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em]">{ctaLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
