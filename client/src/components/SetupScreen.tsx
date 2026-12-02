import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CloudSun,
  Dices,
  Flag,
  LockKeyhole,
  RefreshCw,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { ARCHETYPES } from '../data/archetypes';
import type { RendererMode } from '../game/types';
import { getDailySeed, type DailyInfo } from '../services/api';
import { readProgress } from '../services/progress';
import type { GameMode, SharedRun } from '../types/game';
import { formatMile, formatPace, formatTime } from '../utils/formatters';
import { AdSlot } from './AdSlot';
import { SiteFooter } from './FooterPages';

export interface SetupConfig {
  mode: GameMode;
  nickname: string;
  goalId: string;
  archetypeId: string;
  seed: string;
}

export interface GoalOption {
  id: string;
  label: string;
  targetTimeSec: number;
  blurb: string;
  /** Needs a first completed marathon before it can be picked. */
  locked?: boolean;
}

/**
 * Order matters: the first entry is the default for a brand-new player.
 * Finishing is the default goal — the BQ brackets unlock after one finish, so a
 * first run is a race you can actually survive rather than a scripted DNF.
 */
export const GOAL_OPTIONS: GoalOption[] = [
  { id: 'cutoff', label: 'Just Beat Cutoff', targetTimeSec: 16200, blurb: '4:30 and a pulse' },
  { id: 'bq400', label: 'Sub-4:00', targetTimeSec: 14400, blurb: 'Legends bracket', locked: true },
  { id: 'bq330', label: 'Sub-3:30', targetTimeSec: 12600, blurb: 'Masters bracket', locked: true },
  { id: 'bq300', label: 'Sub-3:00 BQ', targetTimeSec: 10800, blurb: 'Open bracket', locked: true },
];

/** First-run default. Exported so App and tests agree on it. */
export const DEFAULT_GOAL_ID = GOAL_OPTIONS[0].id;

const RUNNER_NAMES = [
  'SlowJogger99',
  'Zone2Enjoyer',
  'GelGoblin',
  'NegativeSplitNed',
  'CarbonPlateCarl',
  'PortaPottyPete',
  'BonkLord',
  'TaperCriminal',
  'StravaStalker',
  'Mile21Ghost',
  'SweatBandit',
  'GuPacketGremlin',
  'MidpackMystic',
  'LactateLarry',
  'SplitScreenSam',
  'RaceDayRandy',
];

export function randomNickname(): string {
  const index = Math.floor(Math.random() * RUNNER_NAMES.length);
  const suffix = Math.floor(Math.random() * 90 + 10);
  return `${RUNNER_NAMES[index]}${Math.random() > 0.55 ? suffix : ''}`.slice(0, 20);
}

export function randomSeed(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 8);
}

function giLabel(resistance: number): string {
  if (resistance < 0.95) return 'Iron stomach';
  if (resistance <= 1.05) return 'Standard issue';
  return 'Sensitive';
}

function FieldLabel({
  index,
  label,
  hint,
  as: Heading = 'h2',
}: {
  index: number;
  label: string;
  hint?: string;
  /**
   * These labels are the page's section headings, so they render as real
   * headings by default. The audit (P2-7) found the homepage jumping straight
   * from the h1 to four h3 archetype names with no h2 in between, which breaks
   * the outline screen readers and article extractors build.
   */
  as?: 'h2' | 'h3';
}) {
  return (
    <Heading className="flex items-baseline justify-between gap-3">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
        0{index} // {label}
      </span>
      {hint && (
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">{hint}</span>
      )}
    </Heading>
  );
}

interface SetupScreenProps {
  config: SetupConfig;
  onChange: (patch: Partial<SetupConfig>) => void;
  onStart: () => void;
  daily: DailyInfo | null;
  dailyLoading: boolean;
  challengeSeed: string | null;
  sharedRun: SharedRun | null;
  rendererMode?: RendererMode;
  onOpenLeaderboard: () => void;
  onNavigate: (path: string) => void;
}

export function SetupScreen({
  config,
  onChange,
  onStart,
  daily,
  dailyLoading,
  challengeSeed,
  sharedRun,
  rendererMode = '3d',
  onOpenLeaderboard,
  onNavigate,
}: SetupScreenProps) {
  const dailySeed = daily?.seed ?? getDailySeed();
  const displayedSeed = config.mode === 'daily' ? dailySeed : config.seed;
  const selectedGoal = GOAL_OPTIONS.find((goal) => goal.id === config.goalId) ?? GOAL_OPTIONS[0];
  const goalsUnlocked = readProgress().finishedOnce;
  const topRun = daily?.runs[0];
  const isChallengeSeed =
    Boolean(challengeSeed) && config.mode === 'standard' && config.seed === challengeSeed;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative overflow-hidden border-b-2 border-ink bg-white px-5 pb-6 pt-7">
        <div className="caution-stripes absolute inset-x-0 top-0 h-1.5" />
        <div className="absolute -right-14 top-10 h-44 w-44 rotate-12 bg-strava/10" />
        <div className="absolute -right-6 -top-10 h-28 w-28 rounded-full border-[10px] border-ink/5" />

        <div className="relative">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-orange-700">
            <span className="h-2 w-2 animate-pulse bg-strava" />
            Marathon survival simulator
          </div>

          <h1 className="mt-3 text-[58px] font-black leading-[0.84] tracking-[-0.065em] text-ink">
            BQ<span className="text-strava">OR</span>
            <br />
            BUST
          </h1>

          <p className="mt-4 max-w-[19rem] text-sm leading-relaxed text-slate-500">
            Pick a runner, ration your legs, and survive 26.2 miles of terrible ideas.
          </p>

          <div className="mt-5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            <span>26.2 MI</span>
            <span className="text-slate-300">/</span>
            <span>13 CHECKPOINTS</span>
            <span className="text-slate-300">/</span>
            <span>0 GOOD DECISIONS</span>
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-7 px-4 py-6">
        <AdSlot position="top" />

        {sharedRun && (
          <section className="animate-rise-in border-2 border-ink bg-white shadow-hard">
            <div className="flex items-center justify-between gap-3 border-b-2 border-ink bg-ink px-4 py-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-white">
                <Swords className="h-3.5 w-3.5 text-strava" />
                Shared run // challenge
              </span>
              <span className="min-w-0 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-white/50">
                {sharedRun.status === 'BQ_QUALIFIED' ? 'BQ' : sharedRun.status} · {sharedRun.seed}
              </span>
            </div>
            <div className="px-4 py-4">
              <p className="text-sm font-black leading-snug text-ink">
                {sharedRun.nickname}{' '}
                {sharedRun.status === 'DNF'
                  ? `DNF'd at Mile ${formatMile(sharedRun.distanceMiles)}`
                  : `ran ${formatMile(sharedRun.distanceMiles)} mi in ${formatTime(sharedRun.finishTimeSec)}`}
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-slate-400">
                Garmin: {sharedRun.garminStatus}
              </p>
              <button
                type="button"
                onClick={() => onChange({ mode: 'standard', seed: sharedRun.seed })}
                className="mt-3 inline-flex w-full items-center justify-between border-2 border-ink bg-orange-50 px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:bg-strava hover:text-white"
              >
                <span className="truncate">Challenge {sharedRun.nickname}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </section>
        )}

        <section className="animate-rise-in" style={{ animationDelay: '40ms' }}>
          <FieldLabel index={1} label="Race mode" hint="standard or daily" />
          <div className="mt-2 grid grid-cols-2 gap-1 border-2 border-ink bg-white p-1">
            {(['standard', 'daily'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={config.mode === mode}
                onClick={() => onChange({ mode })}
                className={`min-h-11 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] transition-colors ${
                  config.mode === mode
                    ? 'bg-ink text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-ink'
                }`}
              >
                {mode === 'standard' ? 'Standard run' : 'Daily marathon'}
              </button>
            ))}
          </div>

          {config.mode === 'daily' && (
            <div className="mt-3 animate-slide-up border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  <CalendarDays className="h-3.5 w-3.5" />
                  UTC daily // {dailyLoading ? 'syncing' : 'locked'}
                </span>
                <span
                  className={`border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest ${
                    daily?.offline
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {dailyLoading ? 'SYNC' : daily?.offline ? 'LOCAL' : 'LIVE'}
                </span>
              </div>

              {dailyLoading ? (
                <div className="mt-3 space-y-2">
                  <div className="h-5 w-32 animate-pulse bg-slate-100" />
                  <div className="h-4 w-52 animate-pulse bg-slate-100" />
                </div>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-mono text-lg font-bold tracking-tight text-ink">{daily?.date}</p>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <CloudSun className="h-4 w-4 text-strava" />
                      {daily?.weather}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      <Trophy className="h-3.5 w-3.5" /> #1 today
                    </span>
                    {topRun ? (
                      <span className="min-w-0 truncate font-mono text-xs font-bold text-ink">
                        {topRun.nickname} · {formatTime(topRun.finishTimeSec)}
                        {topRun.ghost && (
                          <span className="ml-1.5 border border-slate-200 bg-white px-1 py-0.5 text-[8px] uppercase tracking-wide text-slate-400">
                            ghost
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wide text-slate-400">
                        No finishers yet
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="mt-3 inline-flex w-full items-center justify-between border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink hover:border-ink"
                  >
                    View daily leaderboard
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  {daily?.offline && (
                    <p className="mt-2 flex items-start gap-1.5 font-mono text-[9px] leading-relaxed text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      Leaderboard server offline. The daily seed still works locally.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        <section className="animate-rise-in" style={{ animationDelay: '90ms' }}>
          <FieldLabel index={2} label="Runner name" hint={`${config.nickname.length}/20`} />
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={config.nickname}
              maxLength={20}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => onChange({ nickname: event.target.value.slice(0, 20) })}
              aria-label="Runner nickname"
              className="min-w-0 flex-1 border-2 border-ink bg-white px-3 py-3 text-sm font-bold text-ink outline-none placeholder:text-slate-300 focus:border-strava"
              placeholder="SlowJogger99"
            />
            <button
              type="button"
              onClick={() => onChange({ nickname: randomNickname() })}
              aria-label="Generate a random runner name"
              className="flex h-[50px] w-[50px] shrink-0 items-center justify-center border-2 border-ink bg-white text-ink transition-colors hover:bg-orange-50 active:bg-orange-100"
            >
              <Dices className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            This is the only name on the leaderboard. Keep it strange.
          </p>
        </section>

        <section className="animate-rise-in" style={{ animationDelay: '140ms' }}>
          <FieldLabel index={3} label="Goal time" hint={formatTime(selectedGoal.targetTimeSec)} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            {GOAL_OPTIONS.map((goal) => {
              const selected = config.goalId === goal.id;
              const locked = Boolean(goal.locked) && !goalsUnlocked;
              return (
                <button
                  key={goal.id}
                  type="button"
                  aria-pressed={selected}
                  aria-disabled={locked}
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    onChange({ goalId: goal.id });
                  }}
                  className={`border-2 p-3 text-left transition-colors ${
                    locked
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : selected
                        ? 'border-strava bg-orange-50'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    {locked ? (
                      <LockKeyhole className="h-4 w-4 text-slate-300" aria-hidden="true" />
                    ) : (
                      <Target className={`h-4 w-4 ${selected ? 'text-strava' : 'text-slate-400'}`} />
                    )}
                    {selected && <Check className="h-4 w-4 text-strava" />}
                  </span>
                  <span
                    className={`mt-2 block text-sm font-black leading-tight ${
                      locked ? 'text-slate-400' : 'text-ink'
                    }`}
                  >
                    {goal.label}
                  </span>
                  <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-wide text-slate-400">
                    {locked ? 'Finish first to unlock' : goal.blurb}
                  </span>
                  <span
                    className={`mt-1 block font-mono text-[11px] font-bold ${
                      locked ? 'text-slate-300' : 'text-orange-700'
                    }`}
                  >
                    {formatTime(goal.targetTimeSec)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 font-mono text-[9px] leading-relaxed text-slate-400">
            {goalsUnlocked
              ? 'Brackets unlocked. Satirical standards — real BQ times vary by age and year.'
              : 'Survive one marathon to unlock the BQ brackets. Start with finishing.'}
          </p>
        </section>

        <section className="animate-rise-in" style={{ animationDelay: '190ms' }}>
          <FieldLabel index={4} label="Archetype" hint="pick your problems" />
          <div className="mt-2 space-y-2">
            {ARCHETYPES.map((archetype) => {
              const selected = config.archetypeId === archetype.id;
              return (
                <button
                  key={archetype.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange({ archetypeId: archetype.id })}
                  className={`relative w-full border-2 p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-strava bg-orange-50'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-black leading-tight text-ink">{archetype.name}</h3>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                        {archetype.tagline}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                        selected ? 'border-strava bg-strava text-white' : 'border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-200 pt-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-slate-400">
                    <span>
                      Pace <strong className="font-bold text-ink">{formatPace(archetype.basePaceSec)}</strong>
                    </span>
                    <span>
                      GI <strong className="font-bold text-ink">{archetype.giResistance.toFixed(2)}x</strong>{' '}
                      · {giLabel(archetype.giResistance)}
                    </span>
                    <span>
                      Stamina <strong className="font-bold text-ink">{archetype.maxStamina}</strong>
                    </span>
                    <span className="truncate">
                      Shoe <strong className="font-bold text-ink">{archetype.startingShoe}</strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="animate-rise-in" style={{ animationDelay: '240ms' }}>
          <FieldLabel
            index={5}
            label="Course seed"
            hint={config.mode === 'daily' ? 'locked by UTC date' : 'share the exact race'}
          />
          <div className="mt-2 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                value={displayedSeed}
                maxLength={32}
                readOnly={config.mode === 'daily'}
                disabled={config.mode === 'daily'}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => onChange({ seed: event.target.value.slice(0, 32) })}
                aria-label="Course seed"
                className={`w-full border-2 bg-white px-3 py-3 pr-9 font-mono text-sm font-bold outline-none ${
                  config.mode === 'daily'
                    ? 'border-slate-200 text-slate-400'
                    : 'border-ink text-ink focus:border-strava'
                }`}
              />
              {config.mode === 'daily' && (
                <LockKeyhole className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              )}
            </div>
            <button
              type="button"
              disabled={config.mode === 'daily'}
              onClick={() => onChange({ seed: randomSeed() })}
              aria-label="Generate a random seed"
              className="flex h-[50px] w-[50px] shrink-0 items-center justify-center border-2 border-ink bg-white text-ink transition-colors hover:bg-orange-50 active:bg-orange-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          {isChallengeSeed && (
            <div className="mt-2 inline-flex items-center gap-1.5 border border-strava bg-orange-50 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-orange-700 animate-slide-up">
              <Zap className="h-3 w-3" />
              Challenge seed accepted: {challengeSeed}
            </div>
          )}

          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            {config.mode === 'daily'
              ? 'The daily seed is fixed for every player and resets at 00:00 UTC.'
              : 'Anyone with this seed gets the same weather, course events, and Garmin sarcasm.'}
          </p>
        </section>

        <section className="animate-rise-in pt-1" style={{ animationDelay: '290ms' }}>
          <button
            type="button"
            onClick={onStart}
            className="group flex w-full items-center justify-between border-2 border-ink bg-strava px-5 py-4 text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <span className="flex items-center gap-2">
              <Flag className="h-5 w-5" />
              <span className="text-left">
                <span className="block text-base font-black uppercase leading-none tracking-wide">
                  Start {config.mode === 'daily' ? 'daily marathon' : 'run'}
                </span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-white/80">
                  60–90 seconds · 13 checkpoints
                </span>
              </span>
            </span>
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>

          {rendererMode === 'classic' && (
            <div className="mt-2 border border-slate-300 bg-white px-3 py-2 font-mono text-[9px] leading-relaxed text-slate-500">
              CLASSIC TEXT MODE // 3D is unavailable on this browser or disabled with ?classic=1.
              Race logic, results and sharing still work.
            </div>
          )}

          <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
            Satire only. By starting you accept the{' '}
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              // Inline link stays inline; the ::after pseudo-element grows the
              // tap area to 44px tall without shifting the surrounding text
              // (audit P2-8: it measured 27×16).
              className="relative underline decoration-slate-300 underline-offset-2 after:absolute after:-inset-y-3.5 after:inset-x-0 hover:text-ink"
            >
              terms
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="relative underline decoration-slate-300 underline-offset-2 after:absolute after:-inset-y-3.5 after:inset-x-0 hover:text-ink"
            >
              privacy policy
            </button>
            .
          </p>
        </section>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
