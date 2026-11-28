import {
  beginSegment,
  completeActiveSegment,
  computePerformanceDelta,
  getProjectedFinishSec,
  isRaceOver,
  resolveEventChoice,
  setEffort,
  type RaceSession,
} from '../engine/simulator';
import type { EffortLevel, GameState, SegmentPerformance, SegmentPlan } from '../types/game';
import { audioEngine } from './audio';
import { captureFinishFrame } from './capture';
import { Effects } from './effects';
import { TrackField } from './entities';
import { InputManager } from './input';
import {
  buildSegmentLayout,
  LANE_CENTERS,
  segmentDuration,
  segmentScrollSpeed,
  type Lane,
  type ObstacleKind,
  type SegmentLayout,
} from './layout';
import { Runner } from './runner';
import { GameScene } from './scene';
import { TelemetryStore } from './telemetry';
import {
  createInitialTelemetry,
  type FinishPhotoStatus,
  type FloaterTone,
  type FloatingText,
  type GamePhase,
  type LiveTelemetry,
  type QualityTier,
} from './types';
import { applyWeatherToPalette, type WeatherKind } from './weather';
import { paletteForMile, World, type RegionId } from './world';

const STEP = 1 / 60;
const TELEMETRY_INTERVAL = 0.1;
const INTRO_SECONDS = 0.55;
const EVENT_DECISION_SECONDS = 8;
const EPSILON = 0.0001;
const LANE_LERP = 16;
const HIT_COOLDOWN_SECONDS = 0.65;
const PHOTO_WINDOW_SECONDS = 1.2;
const PHOTO_FLASH_SECONDS = 0.16;
const FLOATER_LIFETIME = 1.15;
const PORTA_LANE: Lane = 2;
const FINISH_SECONDS = 2.6;
const FINISH_DNF_SECONDS = 1.4;
const FINISH_REDUCED_SECONDS = 1.2;
const HEARTBEAT_HIGH_SECONDS = 0.92;
const HEARTBEAT_LOW_SECONDS = 0.62;

interface SegmentRunStats {
  hits: number;
  staminaHits: number;
  waterPickups: number;
  gelPickups: number;
  photoPosed: boolean;
  portaEntered: boolean;
}

interface ActiveFloater extends FloatingText {
  expiresAt: number;
}

function emptyStats(): SegmentRunStats {
  return {
    hits: 0,
    staminaHits: 0,
    waterPickups: 0,
    gelPickups: 0,
    photoPosed: false,
    portaEntered: false,
  };
}

function statsToPerformance(stats: SegmentRunStats): SegmentPerformance {
  return {
    hits: stats.hits,
    staminaHits: stats.staminaHits,
    waterPickups: stats.waterPickups,
    gelPickups: stats.gelPickups,
    photoPosed: stats.photoPosed,
    portaEntered: stats.portaEntered,
  };
}

export interface GameControllerCallbacks {
  onState: (state: GameState) => void;
  onReady: () => void;
  onFailure: (error: Error) => void;
  onFinishSequenceEnd: () => void;
  onFinishPhoto: (dataUrl: string | null) => void;
  onEventChoice?: (eventId: string, choiceIndex: number, timedOut: boolean, mile: number) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function readQualityPreference(): QualityTier {
  try {
    const stored = localStorage.getItem('bqb:quality');
    if (stored === 'high' || stored === 'medium' || stored === 'low') return stored;
  } catch {
    // Storage can be unavailable in private or restricted browsing modes.
  }
  return 'medium';
}

function isHighEndDevice(): boolean {
  const cores = navigator.hardwareConcurrency ?? 4;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return cores >= 8 && !mobile;
}

export class GameController {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => LiveTelemetry;

  private readonly host: HTMLElement;
  private readonly session: RaceSession;
  private readonly callbacks: GameControllerCallbacks;
  private readonly scene: GameScene;
  private readonly world: World;
  private readonly runner: Runner;
  private readonly store: TelemetryStore;
  private readonly canvas: HTMLCanvasElement;
  private readonly resizeObserver: ResizeObserver;
  private readonly input: InputManager;

  private state: GameState;
  private lastState: GameState;
  private plan: SegmentPlan | null = null;
  private phase: GamePhase = 'loading';
  private paletteId: RegionId = 'start';

  private segmentElapsed = 0;
  private segmentDurationSec = 1;
  private scrollSpeed = 22;
  private accumulator = 0;
  private introRemaining = 0;
  private actionRemaining = 0;
  private telemetryClock = 0;
  private lastProgress = 0;

  private layout: SegmentLayout | null = null;
  private field: TrackField | null = null;
  private stats = emptyStats();
  private readonly resolvedObstacles = new Set<string>();
  private readonly resolvedPickups = new Set<string>();
  private hitUntilProgress = 0;
  private photoPosed = false;
  private portaResolved = false;
  private photoFlashUntil = 0;

  private lane: Lane = 1;
  private laneX = 0;
  private stepClock = 0;
  private footstepAlternate = false;
  private paused = false;

  private readonly weather: WeatherKind;
  private readonly effects: Effects;
  private readonly reducedMotion: boolean;
  private finishClock = 0;
  private finishDuration = FINISH_SECONDS;
  private finishOrbitActive = false;
  private captureRequested = false;
  private finishSequenceEnded = false;
  private finishPhoto: FinishPhotoStatus = 'idle';
  private heartbeatClock = 0;
  private heartbeatActive = false;
  private crowdIntensity = -1;

  private floaters: ActiveFloater[] = [];
  private floaterSeq = 0;

  private visualTime = 0;
  private lastTimestamp = 0;
  private rafId = 0;
  private rendered = false;
  private started = false;
  private disposed = false;
  private failed = false;
  private recovering = false;
  private finishSoundPlayed = false;
  private contextLostTimer: number | null = null;

  private quality: QualityTier;
  private qualityUpgraded = false;
  private fpsValue = 60;
  private fpsWindowTime = 0;
  private fpsWindowFrames = 0;
  private lowStreak = 0;
  private highStreak = 0;

  constructor(
    host: HTMLElement,
    session: RaceSession,
    weather: WeatherKind,
    callbacks: GameControllerCallbacks,
  ) {
    this.host = host;
    this.session = session;
    this.callbacks = callbacks;
    this.state = session.state;
    this.lastState = session.state;
    this.quality = readQualityPreference();
    this.weather = weather;
    this.reducedMotion = prefersReducedMotion();

    this.scene = new GameScene(host, this.quality);
    this.scene.setReducedMotion(this.reducedMotion);
    this.world = new World(this.scene.scene, session.state.seed, this.quality);
    this.runner = new Runner();
    this.scene.scene.add(this.runner.root);
    this.effects = new Effects(this.scene.scene, this.quality, weather);

    this.applyRegion(paletteForMile(session.state.currentMile), true);

    const initial = createInitialTelemetry(session.state);
    initial.quality = this.quality;
    initial.muted = audioEngine.isMuted();
    initial.weather = weather;
    initial.reducedMotion = this.reducedMotion;
    this.store = new TelemetryStore(initial);
    this.subscribe = this.store.subscribe;
    this.getSnapshot = this.store.getSnapshot;

    this.canvas = this.scene.renderer.domElement;
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.input = new InputManager(host, {
      canChangeLane: () => this.canChangeLane(),
      onLane: (delta) => this.changeLane(delta),
      onPhoto: () => this.tryPhoto(),
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
      isPhotoActive: () => this.isPhotoPromptActive(),
      isEventActive: () => this.phase === 'event' && !this.paused,
      onEventChoice: (index) => this.chooseEvent(index),
    });

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(host);
    this.handleResize();
  }

  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    audioEngine.unlock();
    audioEngine.playStart();

    this.lane = 1;
    this.laneX = 0;
    this.runner.root.position.x = 0;

    const plan = beginSegment(this.session);
    if (!plan) {
      this.phase = 'done';
      this.publish(true);
      this.endFinishSequence();
    } else {
      this.startSegment(plan, 0.65);
    }

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  syncState(next: GameState): void {
    if (this.disposed || next === this.lastState) return;
    this.handleState(next);
  }

  moveLeft(): void {
    this.changeLane(-1);
  }

  moveRight(): void {
    this.changeLane(1);
  }

  chooseEvent(index: number): void {
    if (this.disposed || this.phase !== 'event') return;
    const event = this.state.currentEvent;
    if (!event) return;
    if (!Number.isInteger(index) || index < 0 || index >= event.choices.length) return;
    this.applyEventChoice(index);
  }

  setEffortLevel(effort: EffortLevel): void {
    if (this.disposed || this.paused) return;
    if (this.phase !== 'intro' && this.phase !== 'running') return;
    const next = setEffort(this.session.state, effort);
    if (next === this.session.state) return;
    this.session.state = next;
    this.state = next;
    this.lastState = next;
    this.callbacks.onState(next);
    this.publish(true);
  }

  togglePause(): void {
    if (
      this.phase === 'loading' ||
      this.phase === 'settling' ||
      this.phase === 'event' ||
      this.phase === 'bonk' ||
      this.phase === 'finishing' ||
      this.phase === 'done' ||
      this.recovering
    ) {
      return;
    }
    this.paused = !this.paused;
    audioEngine.setPaused(this.paused);
    this.lastTimestamp = performance.now();
    this.publish(true);
  }

  toggleMute(): void {
    audioEngine.toggleMuted();
    this.publish(true);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.contextLostTimer !== null) {
      clearTimeout(this.contextLostTimer);
      this.contextLostTimer = null;
    }
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.input.dispose();
    this.resizeObserver.disconnect();
    this.field?.dispose();
    this.effects.dispose();
    this.store.dispose();
    this.runner.dispose();
    this.world.dispose();
    this.scene.dispose();
    audioEngine.setSlowMo(false);
    audioEngine.setCrowd(0);
    audioEngine.setPaused(false);
  }

  private handleResize = (): void => {
    this.scene.resize(this.host.clientWidth, this.host.clientHeight);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      audioEngine.setPaused(true);
      return;
    }
    this.lastTimestamp = performance.now();
    audioEngine.setPaused(this.paused);
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.disposed) return;
    this.recovering = true;
    this.publish(true);
    if (this.contextLostTimer !== null) clearTimeout(this.contextLostTimer);
    this.contextLostTimer = window.setTimeout(() => {
      this.contextLostTimer = null;
      this.fail(new Error('WebGL context was lost and did not recover.'));
    }, 2000);
  };

  private handleContextRestored = (): void => {
    if (this.disposed) return;
    if (this.contextLostTimer !== null) {
      clearTimeout(this.contextLostTimer);
      this.contextLostTimer = null;
    }
    this.recovering = false;
    this.lastTimestamp = performance.now();
    this.publish(true);
  };

  private frame = (now: number): void => {
    if (this.disposed) return;

    const rawDelta = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const delta = Math.min(0.1, Math.max(0, rawDelta));
    const paused = document.hidden || this.recovering || this.failed || this.paused;

    if (!paused) {
      this.visualTime += delta;
      this.updatePhase(delta);
      this.updateQuality(delta);
      this.telemetryClock += delta;
      if (this.telemetryClock >= TELEMETRY_INTERVAL) {
        this.telemetryClock = 0;
        this.publish(false);
      }
    }

    if (!this.recovering) {
      try {
        this.scene.update(paused ? 0 : delta, this.visualTime);
        this.effects.update(paused ? 0 : delta, this.scene.camera.position);
        this.scene.render();
        if (!this.rendered) {
          this.rendered = true;
          this.callbacks.onReady();
        }
        if (this.captureRequested) {
          this.captureRequested = false;
          this.captureFinishPhoto();
        }
      } catch (error) {
        this.fail(error instanceof Error ? error : new Error(String(error)));
        return;
      }
    }

    this.rafId = requestAnimationFrame(this.frame);
  };

  private updatePhase(delta: number): void {
    switch (this.phase) {
      case 'intro': {
        this.introRemaining -= delta;
        this.advanceWorld(delta * 0.35);
        if (this.introRemaining <= 0) {
          this.phase = 'running';
          this.publish(true);
        }
        break;
      }
      case 'running': {
        this.accumulator += delta;
        while (this.accumulator >= STEP) {
          this.accumulator -= STEP;
          this.tickSegment(STEP);
          if (this.phase !== 'running') break;
        }
        if (this.phase === 'running') this.advanceWorld(delta);
        break;
      }
      case 'event': {
        this.actionRemaining = Math.max(0, this.actionRemaining - delta);
        this.advanceWorld(delta * 0.06);
        if (this.actionRemaining <= 0) this.resolveEventTimeout();
        break;
      }
      case 'bonk': {
        this.runner.kneel(0.2);
        this.advanceWorld(delta * 0.05);
        break;
      }
      case 'settling': {
        this.advanceWorld(delta * 0.35);
        break;
      }
      case 'finishing': {
        this.finishClock += delta;
        this.advanceWorld(delta * 0.25);
        if (this.finishOrbitActive) {
          this.scene.setFinishOrbit(clamp(this.finishClock / this.finishDuration, 0, 1), this.laneX);
        }
        if (this.finishClock >= this.finishDuration) this.finalizeFinish();
        break;
      }
      case 'done': {
        this.advanceWorld(delta * 0.12);
        break;
      }
      default:
        break;
    }

    this.scene.setSpeedBoost(
      this.reducedMotion || this.phase !== 'running' || this.state.effort !== 'send_it' ? 0 : 1,
    );

    if (this.phase !== 'running') {
      this.runner.setLean(0);
    }
    const intensity =
      this.phase === 'event' || this.phase === 'bonk'
        ? 0.25
        : this.phase === 'finishing'
          ? 0.3
          : this.phase === 'done'
            ? 0.12
            : 1;
    this.runner.update(delta, intensity);
    this.runner.root.position.x = this.laneX;
    this.pruneFloaters();
  }

  private tickSegment(step: number): void {
    if (this.phase !== 'running') return;

    const previous = this.lastProgress;
    this.segmentElapsed = Math.min(this.segmentDurationSec, this.segmentElapsed + step);
    const progress = this.progress();

    this.updateLane(step);
    this.updateGameplay(previous, progress);
    this.updateFootsteps(step);
    this.updateHeartbeat(step, progress);
    this.lastProgress = progress;

    if (this.segmentElapsed >= this.segmentDurationSec - EPSILON) {
      this.settleSegment();
    }
  }

  private updateLane(step: number): void {
    const target = LANE_CENTERS[this.lane];
    const previous = this.laneX;
    const blend = 1 - Math.exp(-step * LANE_LERP);
    this.laneX += (target - this.laneX) * blend;
    if (Math.abs(target - this.laneX) < 0.01) this.laneX = target;
    const velocity = (this.laneX - previous) / step;
    this.runner.setLean(-velocity * 0.045);
  }

  private updateGameplay(previous: number, progress: number): void {
    const layout = this.layout;
    if (!layout) return;
    const laneNow = this.nearestLane();

    for (const obstacle of layout.obstacles) {
      if (this.resolvedObstacles.has(obstacle.id)) continue;
      if (!crossed(obstacle.t, previous, progress)) continue;
      this.resolvedObstacles.add(obstacle.id);
      if (
        obstacle.lanes.includes(laneNow) &&
        progress > this.hitUntilProgress
      ) {
        const obstacleX =
          obstacle.lanes.reduce<number>((sum, lane) => sum + LANE_CENTERS[lane], 0) /
          obstacle.lanes.length;
        this.resolveHit(obstacle.id, obstacle.kind, progress, obstacleX);
      }
    }

    for (const pickup of layout.pickups) {
      if (this.resolvedPickups.has(pickup.id)) continue;
      if (!crossed(pickup.t, previous, progress)) continue;
      this.resolvedPickups.add(pickup.id);
      this.field?.hidePickup(pickup.id);
      if (pickup.lane === laneNow) {
        if (pickup.kind === 'water') {
          this.stats.waterPickups += 1;
          audioEngine.playPickup('water');
          this.addFloater('WATER +4 STAMINA', 'good');
        } else {
          this.stats.gelPickups += 1;
          audioEngine.playPickup('gel');
          this.addFloater('GEL +6 STA · +4 GI', 'warn');
        }
        this.publish(true);
      }
    }

    if (layout.portaT !== null && !this.portaResolved && crossed(layout.portaT, previous, progress)) {
      this.portaResolved = true;
      this.field?.hidePorta();
      if (laneNow === PORTA_LANE) {
        this.stats.portaEntered = true;
        audioEngine.playFlush();
        this.effects.impact(LANE_CENTERS[PORTA_LANE]);
        this.scene.addShake(0.18);
        this.addFloater('PORT-A-POTTY +60s · GI −55', 'warn');
        this.publish(true);
      }
    }
  }

  private resolveHit(id: string, kind: ObstacleKind, progress: number, obstacleX: number): void {
    this.stats.hits += 1;
    if (kind !== 'puddle') this.stats.staminaHits += 1;
    this.hitUntilProgress = progress + HIT_COOLDOWN_SECONDS / this.segmentDurationSec;
    this.field?.hideObstacle(id);
    this.scene.addShake(kind === 'puddle' ? 0.12 : 0.22);
    this.runner.stumble(kind === 'puddle' ? 0.25 : 0.45);
    if (kind === 'puddle') {
      this.effects.splash(obstacleX);
    } else {
      this.effects.impact(obstacleX);
    }
    audioEngine.playHit(kind);
    this.addFloater(
      kind === 'puddle' ? 'SPLASH +2s' : `${obstacleLabel(kind)} −6 STA · +2s`,
      kind === 'puddle' ? 'warn' : 'bad',
    );
    this.publish(true);
  }

  private updateFootsteps(step: number): void {
    const spm = Math.max(120, this.currentSpm());
    this.stepClock += step;
    const interval = 60 / spm;
    if (this.stepClock >= interval) {
      this.stepClock -= interval;
      this.footstepAlternate = !this.footstepAlternate;
      audioEngine.playFootstep(this.footstepAlternate);
      this.effects.footstep(this.laneX);
    }
  }

  private updateHeartbeat(step: number, progress: number): void {
    const plan = this.plan;
    if (!plan) return;
    const stamina = clamp(
      this.state.stamina - plan.staminaDrain * progress,
      0,
      this.state.archetype.maxStamina,
    );
    if (stamina >= 35) {
      this.heartbeatActive = false;
      this.heartbeatClock = 0;
      return;
    }
    if (!this.heartbeatActive) {
      this.heartbeatActive = true;
      this.heartbeatClock = 0;
      audioEngine.playHeartbeat();
      return;
    }
    this.heartbeatClock += step;
    const interval = stamina < 20 ? HEARTBEAT_LOW_SECONDS : HEARTBEAT_HIGH_SECONDS;
    if (this.heartbeatClock >= interval) {
      this.heartbeatClock = 0;
      audioEngine.playHeartbeat();
    }
  }

  private canChangeLane(): boolean {
    return this.phase === 'running' && !this.paused && !this.recovering;
  }

  private changeLane(delta: -1 | 1): void {
    if (!this.canChangeLane()) return;
    const next = clamp(this.lane + delta, 0, 2) as Lane;
    if (next === this.lane) return;
    this.lane = next;
    this.publish(true);
  }

  private nearestLane(): Lane {
    return clamp(Math.round((this.laneX + 2.6) / 2.6), 0, 2) as Lane;
  }

  private isPhotoPromptActive(): boolean {
    if (this.paused || this.phase !== 'running' || !this.layout) return false;
    const photoT = this.layout.photoT;
    if (photoT === null || this.photoPosed) return false;
    const progress = this.progress();
    const window = PHOTO_WINDOW_SECONDS / this.segmentDurationSec;
    return progress >= photoT && progress <= photoT + window;
  }

  private tryPhoto(): void {
    if (!this.isPhotoPromptActive()) return;
    this.photoPosed = true;
    this.stats.photoPosed = true;
    this.photoFlashUntil = this.visualTime + PHOTO_FLASH_SECONDS;
    this.runner.pose(0.9);
    audioEngine.playShutter();
    this.addFloater('PHOTO OP +8 HYPE', 'good');
    this.publish(true);
  }

  private addFloater(text: string, tone: FloaterTone): void {
    this.floaterSeq += 1;
    this.floaters.push({
      id: this.floaterSeq,
      text,
      tone,
      expiresAt: this.visualTime + FLOATER_LIFETIME,
    });
    if (this.floaters.length > 10) this.floaters.shift();
  }

  private pruneFloaters(): void {
    if (this.floaters.length === 0) return;
    this.floaters = this.floaters.filter((floater) => floater.expiresAt > this.visualTime);
  }

  private settleSegment(): void {
    if (this.phase !== 'running') return;
    this.phase = 'settling';
    this.publish(true);

    const next = completeActiveSegment(this.session, statsToPerformance(this.stats));
    if (next === this.state) {
      this.phase = 'done';
      this.publish(true);
      return;
    }

    this.callbacks.onState(next);
    this.handleState(next);
  }

  private applyEventChoice(index: number, timedOut = false): void {
    if (this.phase !== 'event') return;
    const event = this.state.currentEvent;
    const next = resolveEventChoice(this.session, index);
    if (event) {
      this.callbacks.onEventChoice?.(event.id, index, timedOut, this.state.currentMile);
    }
    if (next === this.state) {
      this.beginNextSegment();
      return;
    }
    this.callbacks.onState(next);
    this.handleState(next);
  }

  private resolveEventTimeout(): void {
    if (this.phase !== 'event') return;
    const event = this.state.currentEvent;
    this.applyEventChoice(event ? event.choices.length - 1 : 0, true);
  }

  private handleState(next: GameState): void {
    this.state = next;
    this.lastState = next;

    if (isRaceOver(next)) {
      this.beginFinishSequence(next);
      return;
    }

    if (next.status === 'BONK_RESCUE') {
      this.phase = 'bonk';
      this.actionRemaining = 0;
      this.runner.kneel(3);
      this.scene.addShake(0.32);
      audioEngine.playHit('cone');
      this.publish(true);
      return;
    }

    if (next.currentEvent) {
      this.phase = 'event';
      this.actionRemaining = EVENT_DECISION_SECONDS;
      audioEngine.setSlowMo(true);
      this.publish(true);
      return;
    }

    this.beginNextSegment();
  }

  private beginFinishSequence(next: GameState): void {
    if (this.phase === 'finishing' || this.phase === 'done') {
      this.publish(true);
      return;
    }

    const finished = next.status !== 'DNF';
    this.phase = 'finishing';
    this.paused = false;
    audioEngine.setPaused(false);
    audioEngine.setSlowMo(false);
    this.finishClock = 0;
    this.finishDuration = this.reducedMotion
      ? FINISH_REDUCED_SECONDS
      : finished
        ? FINISH_SECONDS
        : FINISH_DNF_SECONDS;
    this.finishOrbitActive = finished && !this.reducedMotion;

    if (this.finishOrbitActive) {
      this.scene.setFinishOrbit(0, this.laneX);
    }

    if (finished) {
      this.runner.celebrate(this.finishDuration + 0.4);
      this.effects.confetti(this.laneX, this.reducedMotion);
      if (!this.finishSoundPlayed) {
        this.finishSoundPlayed = true;
        audioEngine.playFinish();
      }
    } else {
      this.runner.kneel(this.finishDuration + 0.2);
      this.scene.addShake(0.26);
    }

    this.publish(true);
  }

  private finalizeFinish(): void {
    if (this.phase !== 'finishing') return;
    this.phase = 'done';
    audioEngine.setSlowMo(false);
    this.captureRequested = true;
    this.publish(true);
  }

  private captureFinishPhoto(): void {
    const url = captureFinishFrame(
      this.scene.renderer,
      this.scene.scene,
      {
        position: this.scene.camera.position,
        quaternion: this.scene.camera.quaternion,
        fov: this.scene.camera.fov,
      },
      540,
      675,
    );
    this.finishPhoto = url ? 'ok' : 'fail';
    if (import.meta.env.DEV) {
      console.info(`[finish-cam] ${this.finishPhoto} ${url?.length ?? 0}`);
    }
    this.callbacks.onFinishPhoto(url);
    this.publish(true);
    this.endFinishSequence();
  }

  private endFinishSequence(): void {
    if (this.finishSequenceEnded) return;
    this.finishSequenceEnded = true;
    this.callbacks.onFinishSequenceEnd();
  }

  private beginNextSegment(): void {
    const plan = beginSegment(this.session);
    if (!plan) {
      this.phase = 'done';
      this.publish(true);
      return;
    }
    this.startSegment(plan, INTRO_SECONDS);
  }

  private startSegment(plan: SegmentPlan, introSeconds: number): void {
    this.plan = plan;
    this.segmentDurationSec = segmentDuration(plan);
    this.scrollSpeed = segmentScrollSpeed(plan);
    this.segmentElapsed = 0;
    this.accumulator = 0;
    this.introRemaining = introSeconds;
    this.lastProgress = 0;
    this.hitUntilProgress = 0;
    this.photoPosed = false;
    this.portaResolved = false;
    this.stats = emptyStats();
    this.stepClock = 0;
    this.heartbeatActive = false;
    this.heartbeatClock = 0;
    this.resolvedObstacles.clear();
    this.resolvedPickups.clear();
    this.runner.standUp();
    this.phase = introSeconds > 0 ? 'intro' : 'running';
    this.finishOrbitActive = false;
    this.scene.setFinishOrbit(null);
    audioEngine.setSlowMo(false);

    this.field?.dispose();
    this.layout = buildSegmentLayout({
      seed: this.state.seed,
      plan,
      giDistress: this.state.giDistress,
    });
    this.field = new TrackField(this.scene.scene, this.layout, this.quality);

    this.applyRegion(paletteForMile(plan.fromMile), true);
    this.publish(true);
  }

  private advanceWorld(deltaScaled: number): void {
    if (!this.plan) return;
    const distance = this.scrollSpeed * deltaScaled;
    const mile = this.continuousMile();
    this.world.update(deltaScaled, distance, mile);
    this.field?.update(this.progress(), deltaScaled);
    this.applyRegion(paletteForMile(mile), false);
  }

  private applyRegion(palette: ReturnType<typeof paletteForMile>, force: boolean): void {
    if (!force && palette.id === this.paletteId) return;
    this.paletteId = palette.id;
    const themed = applyWeatherToPalette(palette, this.weather);
    this.scene.applyPalette(themed);
    this.world.applyPalette(themed);
    this.updateCrowd(palette.startMile);
  }

  private updateCrowd(mile: number): void {
    const intensity =
      mile >= 21 ? 0.55 : mile >= 12 && mile < 16 ? 0.7 : mile >= 6 ? 0.12 : 0;
    if (Math.abs(intensity - this.crowdIntensity) < 0.06) return;
    this.crowdIntensity = intensity;
    audioEngine.setCrowd(intensity);
  }

  private progress(): number {
    return clamp(this.segmentElapsed / this.segmentDurationSec, 0, 1);
  }

  private continuousMile(): number {
    const plan = this.plan;
    if (!plan) return this.state.currentMile;
    return plan.fromMile + (plan.toMile - plan.fromMile) * this.progress();
  }

  private currentSpm(): number {
    const effortOffset =
      this.state.effort === 'send_it' ? 9 : this.state.effort === 'zone2' ? -7 : 0;
    return Math.round(170 + effortOffset);
  }

  private updateQuality(delta: number): void {
    this.fpsWindowTime += delta;
    this.fpsWindowFrames += 1;
    if (this.fpsWindowTime < 1.5) return;

    const fps = this.fpsWindowFrames / this.fpsWindowTime;
    this.fpsValue = fps;
    this.fpsWindowTime = 0;
    this.fpsWindowFrames = 0;

    if (fps < 45) {
      this.lowStreak += 1;
      this.highStreak = 0;
    } else if (fps > 57) {
      this.highStreak += 1;
      this.lowStreak = 0;
    } else {
      this.lowStreak = 0;
      this.highStreak = 0;
    }

    if (this.lowStreak >= 2) {
      this.lowStreak = 0;
      if (this.quality === 'high') {
        this.setQuality('medium');
      } else if (this.quality === 'medium') {
        this.setQuality('low');
      }
      return;
    }

    if (
      this.highStreak >= 4 &&
      this.quality === 'medium' &&
      !this.qualityUpgraded &&
      isHighEndDevice()
    ) {
      this.qualityUpgraded = true;
      this.highStreak = 0;
      this.setQuality('high');
    }
  }

  private setQuality(tier: QualityTier): void {
    if (tier === this.quality) return;
    this.quality = tier;
    this.scene.setQuality(tier);
    this.world.setQuality(tier);
    this.effects.setQuality(tier);
    this.publish(true);
  }

  private buildTelemetry(): LiveTelemetry {
    const state = this.state;
    const plan = this.plan;
    const progress = plan ? this.progress() : 0;
    const delta = computePerformanceDelta(statsToPerformance(this.stats));
    const mile = plan ? plan.fromMile + (plan.toMile - plan.fromMile) * progress : state.currentMile;
    const elapsed = plan
      ? state.elapsedTimeSec + plan.segmentTimeSec * progress + delta.timeDeltaSec
      : state.elapsedTimeSec;
    const stamina = plan
      ? clamp(
          state.stamina - plan.staminaDrain * progress + delta.staminaDelta,
          0,
          state.archetype.maxStamina,
        )
      : state.stamina;
    const giDistress = plan
      ? clamp(state.giDistress + plan.giGain * progress + delta.giDelta, 0, 100)
      : state.giDistress;
    const hype = plan
      ? Math.max(0, state.hype + plan.hypeGain * progress + delta.hypeDelta)
      : state.hype;
    const projected = getProjectedFinishSec(state) + delta.timeDeltaSec;
    const speedFactor =
      this.phase === 'running' && !this.reducedMotion && state.effort === 'send_it' ? 1 : 0;
    const wallVignette = stamina < 20 || (mile >= 20 && stamina < 35);
    const audio = audioEngine.getStats();

    return {
      mile,
      elapsedSec: elapsed,
      projectedSec: projected,
      stamina,
      giDistress,
      hype,
      segmentProgress: progress,
      segmentFromMile: plan?.fromMile ?? state.currentMile,
      segmentToMile: plan?.toMile ?? state.currentMile,
      segmentTimeLeftSec: Math.max(0, this.segmentDurationSec - this.segmentElapsed),
      strideSpm: this.currentSpm(),
      phase: this.phase,
      quality: this.quality,
      fps: Math.round(this.fpsValue),
      drawCalls: this.scene.renderer.info.render.calls,
      triangles: this.scene.renderer.info.render.triangles,
      dpr: this.scene.renderer.getPixelRatio(),
      eventTitle: state.currentEvent?.title ?? null,
      eventAutoChoice:
        state.currentEvent?.choices[state.currentEvent.choices.length - 1]?.label ?? null,
      eventRemainingSec: this.phase === 'event' ? Math.max(0, this.actionRemaining) : 0,
      bonk: state.status === 'BONK_RESCUE',
      recovering: this.recovering,
      lane: this.lane,
      paused: this.paused,
      muted: audioEngine.isMuted(),
      photoPrompt: this.isPhotoPromptActive(),
      photoFlash: this.visualTime < this.photoFlashUntil,
      weather: this.weather,
      speedFactor,
      wallVignette,
      reducedMotion: this.reducedMotion,
      finishPhoto: this.finishPhoto,
      audioState: audio.state,
      sfxCount: audio.plays,
      floaters: this.floaters.map(({ id, text, tone }) => ({ id, text, tone })),
    };
  }

  private publish(immediate: boolean): void {
    this.store.publish(this.buildTelemetry(), immediate);
  }

  private fail(error: Error): void {
    if (this.failed || this.disposed) return;
    this.failed = true;
    this.publish(true);
    this.callbacks.onFailure(error);
  }
}

function crossed(t: number, previous: number, current: number): boolean {
  return t > previous && t <= current;
}

function obstacleLabel(kind: string): string {
  switch (kind) {
    case 'cone':
      return 'CONE';
    case 'dog':
      return 'DOG';
    case 'pace':
      return 'PACE GROUP';
    case 'banana':
      return 'BANANA';
    default:
      return 'HIT';
  }
}
