import { ArrowRight } from 'lucide-react';
import type { RaceEvent, RaceEventChoice } from '../types/game';
import { formatMile } from '../utils/formatters';

const EFFECT_TONES = {
  good: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  bad: 'border-red-200 bg-red-50 text-red-700',
  warn: 'border-amber-200 bg-amber-50 text-amber-700',
  neutral: 'border-slate-200 bg-slate-50 text-slate-600',
  accent: 'border-orange-200 bg-orange-50 text-orange-700',
};

const DEFAULT_DECISION_SECONDS = 8;

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function EffectChips({ effects }: { effects: RaceEventChoice['effects'] }) {
  const chips: { label: string; tone: keyof typeof EFFECT_TONES }[] = [];

  if (effects.staminaDelta) {
    chips.push({
      label: `STA ${signed(effects.staminaDelta)}`,
      tone: effects.staminaDelta > 0 ? 'good' : 'bad',
    });
  }
  if (effects.giDelta) {
    chips.push({
      label: `GI ${signed(effects.giDelta)}`,
      tone: effects.giDelta > 0 ? 'bad' : 'good',
    });
  }
  if (effects.timeDeltaSec) {
    chips.push({
      label: `TIME ${signed(effects.timeDeltaSec)}s`,
      tone: effects.timeDeltaSec > 0 ? 'warn' : 'good',
    });
  }
  if (effects.hypeDelta) {
    chips.push({
      label: `HYPE ${signed(effects.hypeDelta)}`,
      tone: effects.hypeDelta > 0 ? 'accent' : 'neutral',
    });
  }

  if (chips.length === 0) return null;

  return (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {chips.map((chip) => (
        <span
          key={chip.label}
          className={`border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide ${EFFECT_TONES[chip.tone]}`}
        >
          {chip.label}
        </span>
      ))}
    </span>
  );
}

export interface RaceEventCardProps {
  event: RaceEvent;
  mile: number;
  onChoice: (index: number) => void;
  remainingSec?: number;
  decisionWindowSec?: number;
  variant?: 'classic' | 'overlay';
}

/**
 * Shared course-event decision card. Classic mode renders it inline; 3D mode
 * renders it as a bullet-time overlay with a countdown and keyboard hints.
 */
export function RaceEventCard({
  event,
  mile,
  onChoice,
  remainingSec,
  decisionWindowSec = DEFAULT_DECISION_SECONDS,
  variant = 'classic',
}: RaceEventCardProps) {
  const overlay = variant === 'overlay';
  const autoChoice = event.choices[event.choices.length - 1]?.label;
  const secondsLeft =
    remainingSec === undefined ? null : Math.max(0, Math.ceil(remainingSec));
  const ratio =
    remainingSec === undefined
      ? 1
      : Math.max(0, Math.min(1, remainingSec / decisionWindowSec));

  return (
    <section
      aria-label={`Course event: ${event.title}`}
      className={`animate-slide-up border-2 border-ink bg-white shadow-hard-orange ${
        overlay ? 'w-full max-w-sm bg-white/95 backdrop-blur-sm' : ''
      }`}
    >
      <div className="caution-stripes h-2 w-full" />
      <div className={overlay ? 'p-3' : 'p-4'}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono font-bold uppercase tracking-[0.16em] text-orange-700 ${
              overlay ? 'text-[8px]' : 'text-[9px]'
            }`}
          >
            Course event // Mile {formatMile(mile)}
          </span>
          <span
            className={`bg-ink px-2 py-1 font-mono font-bold uppercase tracking-[0.14em] text-white ${
              overlay ? 'text-[7px]' : 'text-[8px]'
            }`}
          >
            Decision
          </span>
        </div>
        <h2
          className={`font-black leading-tight tracking-tight text-ink ${
            overlay ? 'mt-1 text-lg' : 'mt-2 text-2xl'
          }`}
        >
          {event.title}
        </h2>
        <p
          className={`leading-relaxed text-slate-600 ${
            overlay ? 'mt-1 text-xs leading-snug' : 'mt-2 text-sm'
          }`}
        >
          {event.description}
        </p>

        {secondsLeft !== null && (
          <div className="mt-2">
            <div className="flex items-center justify-between font-mono text-[8px] font-bold uppercase tracking-[0.12em]">
              <span className="text-slate-400">Decision window</span>
              <span className={secondsLeft <= 3 ? 'text-red-600' : 'text-slate-500'}>
                {secondsLeft}s
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden bg-slate-200" aria-hidden="true">
              <div
                className={`h-full transition-[width] duration-100 ${
                  secondsLeft <= 3 ? 'bg-red-600' : 'bg-strava'
                }`}
                style={{ width: `${ratio * 100}%` }}
              />
            </div>
            <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-400">
              Timeout picks: {autoChoice}
            </p>
          </div>
        )}

        <div className={overlay ? 'mt-2 space-y-1.5' : 'mt-4 space-y-2'}>
          {event.choices.map((choice, index) => (
            <button
              key={choice.label}
              type="button"
              onClick={() => onChoice(index)}
              aria-keyshortcuts={String(index + 1)}
              className={`group flex w-full items-start justify-between gap-3 border-2 border-ink bg-white text-left transition-colors hover:bg-orange-50 active:bg-orange-100 ${
                overlay ? 'px-2 py-2' : 'px-3 py-3'
              }`}
            >
              <span className="flex min-w-0 items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-ink font-mono text-[9px] font-black text-ink"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block font-bold leading-snug text-ink ${
                      overlay ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {choice.label}
                  </span>
                  <EffectChips effects={choice.effects} />
                </span>
              </span>
              <ArrowRight
                className={`shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-strava ${
                  overlay ? 'mt-0.5 h-3.5 w-3.5' : 'mt-1 h-4 w-4'
                }`}
              />
            </button>
          ))}
        </div>

        {overlay && (
          <p className="mt-2 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-400">
            Tap a choice or press 1–{event.choices.length}
          </p>
        )}
      </div>
    </section>
  );
}
