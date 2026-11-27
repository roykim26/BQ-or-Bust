import { useSyncExternalStore } from 'react';
import { RaceEventCard } from '../../components/RaceEventCard';
import type { EffortLevel, GameState } from '../../types/game';
import { formatMile, formatPace, formatTime, getAveragePaceSec } from '../../utils/formatters';
import type { GameController } from '../controller';
import type { FloatingText, GamePhase } from '../types';
import { WEATHER_LABELS } from '../weather';

const DEBUG = new URLSearchParams(window.location.search).get('debug') === '1';

const PHASE_LABELS: Record<GamePhase, string> = {
  loading: 'BOOT',
  intro: 'NEXT SPLIT',
  running: 'RUNNING',
  settling: 'SETTLING',
  event: 'COURSE EVENT',
  bonk: 'BONK',
  finishing: 'FINISH',
  done: 'FINISH',
};

const EFFORT_LABELS: Record<EffortLevel, string> = {
  zone2: 'ZONE 2',
  steady: 'STEADY',
  send_it: 'SEND IT',
};

const EFFORTS: Array<{ value: EffortLevel; label: string; title: string }> = [
  { value: 'zone2', label: 'Z2', title: 'Zone 2 — slower, saves stamina and GI' },
  { value: 'steady', label: 'STD', title: 'Steady — balanced pace' },
  { value: 'send_it', label: 'SND', title: 'Send it — faster, burns stamina and GI' },
];

const TONE_CLASSES: Record<FloatingText['tone'], string> = {
  good: 'border-emerald-900 bg-emerald-500 text-white',
  bad: 'border-red-900 bg-red-600 text-white',
  warn: 'border-amber-900 bg-amber-400 text-ink',
  info: 'border-slate-700 bg-white text-ink',
};

function shortDelta(seconds: number): string {
  const abs = Math.abs(Math.round(seconds));
  const minutes = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${seconds <= 0 ? '−' : '+'}${minutes}:${String(secs).padStart(2, '0')}`;
}

function StatCell({
  label,
  value,
  sub,
  tone = 'text-slate-500',
}: {
  label: string;
  value: string;
  sub: string;
  tone?: string;
}) {
  return (
    <div className="min-w-0 border-2 border-ink bg-white/90 px-2 py-1.5 backdrop-blur-sm">
      <p className="font-mono text-[7px] font-bold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className="truncate font-mono text-[13px] font-bold leading-tight tracking-tight text-ink">
        {value}
      </p>
      <p className={`truncate font-mono text-[7px] font-semibold uppercase tracking-[0.06em] ${tone}`}>
        {sub}
      </p>
    </div>
  );
}

function Meter({
  label,
  value,
  max,
  barTone,
}: {
  label: string;
  value: number;
  max: number;
  barTone: string;
}) {
  const percent = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="border-2 border-ink bg-white/90 px-2 py-1.5 backdrop-blur-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[7px] font-bold uppercase tracking-[0.14em] text-slate-500">
          {label}
        </span>
        <span className="font-mono text-[10px] font-bold text-ink">{Math.round(value)}</span>
      </div>
      <div className="mt-1 h-1.5 w-full bg-slate-200">
        <div
          className={`h-full transition-[width] duration-200 ${barTone}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function ControlButton({
  label,
  ariaLabel,
  onClick,
  disabled,
  active = false,
  className = '',
}: {
  label: string;
  ariaLabel: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      className={`pointer-events-auto flex h-11 min-w-11 items-center justify-center border-2 border-ink font-mono text-[10px] font-black uppercase tracking-[0.06em] transition-colors disabled:opacity-40 ${
        active ? 'bg-strava text-white' : 'bg-white/90 text-ink'
      } ${className}`}
    >
      {label}
    </button>
  );
}

interface GameHudProps {
  controller: GameController;
  state: GameState;
}

export function GameHud({ controller, state }: GameHudProps) {
  const telemetry = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  const raceProgress = Math.min(100, (telemetry.mile / 26.2) * 100);
  const raceOver =
    state.status === 'FINISHED' || state.status === 'BQ_QUALIFIED' || state.status === 'DNF';
  const avgPaceSec =
    getAveragePaceSec(
      raceOver ? state.elapsedTimeSec : telemetry.elapsedSec,
      raceOver ? state.currentMile : telemetry.mile,
    ) ?? state.archetype.basePaceSec;
  const delta = telemetry.projectedSec - state.targetTimeSec;
  const staminaTone =
    telemetry.stamina > 55 ? 'bg-emerald-600' : telemetry.stamina > 25 ? 'bg-amber-500' : 'bg-red-600';
  const giTone =
    telemetry.giDistress > 70
      ? 'bg-red-600'
      : telemetry.giDistress > 40
        ? 'bg-amber-500'
        : 'bg-emerald-600';
  const event = state.currentEvent;
  const canLane = telemetry.phase === 'running' && !telemetry.paused && !telemetry.recovering;
  const canEffort =
    (telemetry.phase === 'intro' || telemetry.phase === 'running') &&
    !telemetry.paused &&
    !telemetry.recovering;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between">
      {telemetry.speedFactor > 0.05 && !telemetry.reducedMotion && (
        <div
          className="speed-lines pointer-events-none absolute inset-0 -z-10"
          style={{ opacity: 0.25 + telemetry.speedFactor * 0.45 }}
        />
      )}
      {telemetry.wallVignette && (
        <div
          className={`wall-vignette -z-10 ${
            telemetry.reducedMotion ? 'wall-vignette--static' : ''
          }`}
        />
      )}
      {telemetry.giDistress > 80 && <div className="gi-vignette -z-10" />}
      {telemetry.weather === 'heat' && (
        <div
          className={`heat-overlay -z-10 ${
            telemetry.reducedMotion ? 'heat-overlay--static' : ''
          }`}
        />
      )}
      <div className="game-hud-top px-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 border-2 border-ink bg-ink/90 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-white shadow-hard-orange">
              <span className="h-1.5 w-1.5 animate-pulse bg-strava" />
              BQ or Bust // Live
            </span>
            <p className="mt-1 max-w-[230px] truncate font-mono text-[7px] uppercase tracking-[0.1em] text-white/80">
              SEED {state.seed} · {state.archetype.name} · {WEATHER_LABELS[telemetry.weather]}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ControlButton
              label={telemetry.muted ? 'SFX OFF' : 'SFX ON'}
              ariaLabel={telemetry.muted ? 'Unmute sound' : 'Mute sound'}
              onClick={() => controller.toggleMute()}
              className="h-11 min-w-11 px-1 text-[7px]"
            />
            <ControlButton
              label="II"
              ariaLabel="Pause race"
              onClick={() => controller.togglePause()}
              disabled={telemetry.phase === 'done'}
              className="h-11 min-w-11 px-1"
            />
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1">
          <StatCell label="Mile" value={telemetry.mile.toFixed(1)} sub="/ 26.2" />
          <StatCell
            label="Elapsed"
            value={formatTime(telemetry.elapsedSec)}
            sub={`TGT ${formatTime(state.targetTimeSec)}`}
          />
          <StatCell label="Avg pace" value={formatPace(avgPaceSec)} sub="ELAPSED / MI" />
          <StatCell
            label="Projected"
            value={formatTime(telemetry.projectedSec)}
            sub={`${shortDelta(delta)} vs TGT`}
            tone={delta <= 0 ? 'text-emerald-700' : 'text-red-700'}
          />
        </div>

        <div className="mt-1.5 border-2 border-ink bg-white/90 px-2.5 py-2 backdrop-blur-sm">
          <div className="flex items-center justify-between font-mono text-[7px] font-bold uppercase tracking-[0.16em] text-slate-500">
            <span>Course progress</span>
            <span>{Math.round(raceProgress)}%</span>
          </div>
          <div className="relative mt-1 h-2 w-full overflow-hidden bg-slate-200">
            <div
              className="h-full bg-strava transition-[width] duration-300"
              style={{ width: `${raceProgress}%` }}
            />
            <div className="absolute left-1/2 top-0 h-full w-px bg-white/80" />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[7px] font-semibold uppercase tracking-widest text-slate-400">
            <span>0</span>
            <span>13.1</span>
            <span>26.2</span>
          </div>
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <Meter
            label="Stamina"
            value={telemetry.stamina}
            max={state.archetype.maxStamina}
            barTone={staminaTone}
          />
          <Meter label="GI distress" value={telemetry.giDistress} max={100} barTone={giTone} />
        </div>
      </div>

      <div className="game-hud-bottom px-3">
        {telemetry.photoPrompt && (
          <div
            role="status"
            aria-live="polite"
            className="mb-1.5 animate-slide-up border-2 border-ink bg-yellow-300 px-3 py-2 text-center shadow-hard-orange"
          >
            <p className="font-mono text-[9px] font-black uppercase tracking-[0.18em] text-ink">
              Photo op // Tap or click to pose
            </p>
            <p className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-ink/70">
              1.2s window · +8 hype
            </p>
          </div>
        )}

        <div className="border-2 border-ink bg-ink/90 p-2.5 text-white backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 font-mono text-[8px] font-bold uppercase tracking-[0.1em]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-strava" />
              {PHASE_LABELS[telemetry.phase]}
            </span>
            <span>
              {formatMile(telemetry.segmentFromMile)} → {formatMile(telemetry.segmentToMile)} MI
            </span>
            <span>{Math.round(telemetry.segmentProgress * 100)}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-white/20">
            <div
              className="h-full bg-white transition-[width] duration-200"
              style={{ width: `${telemetry.segmentProgress * 100}%` }}
            />
          </div>

          <div className="mt-2 flex items-stretch gap-1.5">
            <ControlButton
              label="◀"
              ariaLabel="Move one lane left"
              onClick={() => controller.moveLeft()}
              disabled={!canLane}
            />
            <div className="flex flex-1 gap-1">
              {EFFORTS.map((effort) => (
                <ControlButton
                  key={effort.value}
                  label={effort.label}
                  ariaLabel={effort.title}
                  onClick={() => controller.setEffortLevel(effort.value)}
                  disabled={!canEffort}
                  active={state.effort === effort.value}
                  className="min-w-0 flex-1 px-1"
                />
              ))}
            </div>
            <ControlButton
              label="▶"
              ariaLabel="Move one lane right"
              onClick={() => controller.moveRight()}
              disabled={!canLane}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[7px] uppercase tracking-[0.06em] text-white/55">
            <span className="truncate">Swipe / A D / tap edges to dodge</span>
            <span className="shrink-0">P pause · M mute</span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 border border-white/25 bg-ink/60 px-2 py-1.5 font-mono text-[7px] uppercase tracking-[0.08em] text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-1 bg-strava" />
            Lane {telemetry.lane + 1} / 3
          </span>
          <span className="truncate text-right">
            {EFFORT_LABELS[state.effort]} // {telemetry.strideSpm} SPM
          </span>
          <span className="shrink-0">{Math.ceil(telemetry.segmentTimeLeftSec)}s</span>
        </div>

        {DEBUG && (
          <div className="mt-1.5 grid grid-cols-2 gap-1 border border-amber-400/60 bg-ink/85 px-2 py-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.06em] text-amber-200">
            <span>FPS {telemetry.fps}</span>
            <span>Calls {telemetry.drawCalls}</span>
            <span>Tri {Math.round(telemetry.triangles / 1000)}K</span>
            <span>
              {telemetry.quality} · DPR {telemetry.dpr.toFixed(2)}
            </span>
            <span>{WEATHER_LABELS[telemetry.weather]}</span>
            <span>Finish cam {telemetry.finishPhoto}</span>
            <span className="col-span-2">
              AUD {telemetry.audioState} · SFX {telemetry.sfxCount}
              {telemetry.muted ? ' · MUTED' : ''}
            </span>
          </div>
        )}
      </div>

      {telemetry.floaters.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[34%] z-30 flex flex-col items-center gap-1 px-4">
          {telemetry.floaters.map((floater) => (
            <span
              key={floater.id}
              className={`${
                telemetry.reducedMotion ? '' : 'floating-text'
              } border-2 px-2 py-1 font-mono text-[9px] font-black uppercase tracking-[0.08em] ${
                TONE_CLASSES[floater.tone]
              }`}
              style={{ marginLeft: ((floater.id % 5) - 2) * 14 }}
            >
              {floater.text}
            </span>
          ))}
        </div>
      )}

      {telemetry.phase === 'intro' && !event && !telemetry.bonk && (
        <div className="absolute inset-x-0 top-[30%] z-20 flex justify-center px-6">
          <div
            key={`intro-${state.stepIndex}`}
            className="animate-slide-up border-2 border-ink bg-white/95 px-5 py-3 text-center shadow-hard-orange backdrop-blur-sm"
          >
            <p className="font-mono text-[8px] font-bold uppercase tracking-[0.24em] text-strava">
              Next split
            </p>
            <p className="mt-1 text-2xl font-black leading-none tracking-tight text-ink">
              MILE {formatMile(telemetry.segmentFromMile)} → {formatMile(telemetry.segmentToMile)}
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-slate-500">
              {EFFORT_LABELS[state.effort]} // {telemetry.strideSpm} SPM
            </p>
          </div>
        </div>
      )}

      {telemetry.phase === 'finishing' && (
        <div className="absolute inset-x-0 top-[28%] z-20 flex justify-center px-6">
          <div className="animate-slide-up border-2 border-ink bg-white/95 px-5 py-3 text-center shadow-hard-orange backdrop-blur-sm">
            <p className="font-mono text-[8px] font-bold uppercase tracking-[0.24em] text-strava">
              {state.status === 'DNF' ? 'Race over' : 'Finish line // 26.2'}
            </p>
            <p className="mt-1 text-2xl font-black leading-none tracking-tight text-ink">
              {state.status === 'DNF' ? 'THE WHEELS CAME OFF' : 'PHOTO IS FOREVER'}
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-slate-500">
              {telemetry.reducedMotion ? 'Reduced motion finish' : 'Finish cam rolling'}
            </p>
          </div>
        </div>
      )}

      {event && (
        <div className="pointer-events-auto absolute inset-x-0 top-[16%] z-30 flex justify-center px-4">
          <RaceEventCard
            key={event.id}
            event={event}
            mile={state.currentMile}
            variant="overlay"
            remainingSec={telemetry.eventRemainingSec}
            decisionWindowSec={8}
            onChoice={(index) => controller.chooseEvent(index)}
          />
        </div>
      )}

      {telemetry.photoFlash &&
        (telemetry.reducedMotion ? (
          <div className="pointer-events-none absolute inset-0 z-40 border-4 border-white/80" />
        ) : (
          <div className="photo-flash pointer-events-none absolute inset-0 z-40 bg-white" />
        ))}

      {telemetry.paused && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/85 px-5">
          <div className="w-full max-w-sm border-2 border-white bg-ink p-4 text-white">
            <p className="font-mono text-[8px] font-bold uppercase tracking-[0.24em] text-strava">
              Race paused
            </p>
            <h2 className="mt-1 text-2xl font-black leading-none tracking-tight">
              Catch your breath.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              The course is frozen. Resume when your legs agree.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => controller.togglePause()}
                className="min-h-11 flex-1 border-2 border-white bg-strava px-3 font-mono text-[10px] font-black uppercase tracking-[0.12em] text-white"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => controller.toggleMute()}
                className="min-h-11 flex-1 border-2 border-white bg-transparent px-3 font-mono text-[10px] font-black uppercase tracking-[0.12em] text-white"
              >
                {telemetry.muted ? 'Sound off' : 'Sound on'}
              </button>
            </div>
            <p className="mt-3 font-mono text-[7px] uppercase tracking-[0.1em] text-white/40">
              {telemetry.quality} quality · DPR {telemetry.dpr.toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {telemetry.recovering && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-ink/75 px-6">
          <div className="border-2 border-white bg-ink px-5 py-4 text-center text-white">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em]">
              Recovering WebGL…
            </p>
            <p className="mt-1 max-w-[240px] font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-white/60">
              Classic text mode starts automatically if the context does not return.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
