import { EVENTS } from './events.js';
import { EPITAPHS, type EpitaphOutcome } from './epitaphs.js';
import type {
  Archetype,
  EffortLevel,
  GameMode,
  GameState,
  GarminStatus,
  PerformanceDelta,
  RaceEvent,
  RaceEventChoice,
  RaceLogEntry,
  RunAction,
  RunStatus,
  SegmentPerformance,
  SegmentPlan,
} from './types.js';
import { formatMile, formatPace, formatTime } from './formatters.js';
import { createSeededRng, type SeededRng } from './rng.js';

export const TOTAL_MILES = 26.2;
export const DEFAULT_TARGET_TIME_SEC = 10800;

/**
 * Boston's qualifying standard, in seconds. A run only reads as BQ_QUALIFIED when
 * the runner actually raced against this standard: beating a softer goal (say the
 * 4:30 cutoff) must not put a "BQ" pill on the leaderboard.
 */
export const BQ_STANDARD_SEC = 10800;

/** True when the selected goal is a Boston-standard (or harder) bracket. */
export function isBqTarget(targetTimeSec: number): boolean {
  return targetTimeSec <= BQ_STANDARD_SEC;
}
export const MILE_MILESTONES = [2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2] as const;

const EVENT_CHANCE = 0.72;

/**
 * Base recovery every segment, representing the fluid/fuel a runner takes in
 * whether or not the renderer simulated a pickup.
 *
 * Why this exists: the 3D path awards stamina back through pickups, the classic
 * path had no pickups at all, so `steady` drained 157 stamina out of a 100 pool
 * and a classic run could not mathematically finish unless it was walked in
 * Zone 2 the whole way. Both paths now settle segments through this same
 * constant, which keeps the physics identical AND keeps replays deterministic.
 */
export const STAMINA_REFILL_PER_SEGMENT = 3;

/**
 * Classic mode (no WebGL, or `?classic=1`) has no pickups to click, so it used to
 * settle every segment with `performance: null` and therefore never got the
 * stamina or clean-run time bonus the 3D path gets from `statsToPerformance`.
 * That made a classic BQ mathematically impossible (0/300 in the audit).
 *
 * Rather than fork the physics, classic segments now settle against a synthesised
 * baseline performance: one bottle every segment, one gel on the long ones, no
 * hits. It is derived from the plan alone, so a replay computes the same numbers.
 */
export function baselinePerformance(plan: SegmentPlan): SegmentPerformance {
  return {
    hits: 0,
    staminaHits: 0,
    waterPickups: 1,
    gelPickups: plan.segmentMiles >= 3 ? 1 : 0,
    photoPosed: false,
    portaEntered: false,
  };
}


export const EFFORT_LABELS: Record<EffortLevel, string> = {
  zone2: 'ZONE 2',
  steady: 'STEADY',
  send_it: 'SEND IT',
};

const EFFORT_MODIFIERS: Record<
  EffortLevel,
  { paceOffsetSec: number; staminaDrainPerMile: number; giGain: number; hypeGain: number }
> = {
  zone2: { paceOffsetSec: 45, staminaDrainPerMile: 3.5, giGain: 2, hypeGain: 0 },
  steady: { paceOffsetSec: 0, staminaDrainPerMile: 6, giGain: 5, hypeGain: 0 },
  send_it: { paceOffsetSec: -20, staminaDrainPerMile: 10.5, giGain: 9, hypeGain: 10 },
};

export interface RaceSession {
  state: GameState;
  rng: SeededRng;
  /** 3D 模式在段开始时锁定；Classic 始终为 null */
  activePlan: SegmentPlan | null;
  /**
   * Every decision applied so far, in order. Submitted with the run so the
   * server can re-run the exact same race instead of trusting the client.
   */
  actions: RunAction[];
}

export interface CreateRaceOptions {
  seed: string;
  archetype: Archetype;
  mode?: GameMode;
  targetTimeSec?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rollGarminStatus(rng: SeededRng): GarminStatus {
  const roll = rng.next();
  if (roll < 0.7) return 'UNPRODUCTIVE';
  if (roll < 0.85) return 'STRAINED';
  return 'PEAKING';
}

function pickEpitaph(outcome: EpitaphOutcome, rng: SeededRng): string {
  return rng.pick(EPITAPHS[outcome]);
}

function finishRun(
  draft: GameState,
  status: Extract<RunStatus, 'BQ_QUALIFIED' | 'FINISHED' | 'DNF'>,
  rng: SeededRng,
  epitaphOverride?: string,
): void {
  draft.status = status;
  draft.currentEvent = null;
  draft.garminStatus = status === 'DNF' ? 'UNPRODUCTIVE' : rollGarminStatus(rng);
  draft.epitaph = epitaphOverride ?? pickEpitaph(status, rng);
}

function pushLog(draft: GameState, entry: RaceLogEntry): void {
  draft.logs = [...draft.logs, entry];
}

function applyCodeBrown(draft: GameState, rng: SeededRng): void {
  if (draft.giDistress < 100) return;

  draft.portaPottyCount += 1;

  if (draft.portaPottyCount >= 3) {
    finishRun(draft, 'DNF', rng, 'Adopted by the Mile 21 Porta-Potty.');
    pushLog(draft, {
      mile: draft.currentMile,
      title: 'Triple Code Brown',
      message: 'DNF: Adopted by the Mile 21 Porta-Potty.',
      type: 'danger',
    });
    return;
  }

  draft.elapsedTimeSec += 180;
  draft.giDistress = 30;
  draft.hype = Math.max(0, draft.hype - 15);
  pushLog(draft, {
    mile: draft.currentMile,
    title: 'CODE BROWN',
    message: "CODE BROWN! Emergency Porta-Potty stop (+3:00). Pray there's toilet paper.",
    type: 'danger',
  });
}

function applyPreemptivePorta(draft: GameState, rng: SeededRng): void {
  draft.portaPottyCount += 1;

  if (draft.portaPottyCount >= 3) {
    const mileLabel = formatMile(draft.currentMile);
    finishRun(draft, 'DNF', rng, `Adopted by the Mile ${mileLabel} Porta-Potty.`);
    pushLog(draft, {
      mile: draft.currentMile,
      title: 'Triple Porta Stop',
      message: `DNF: Adopted by the Mile ${mileLabel} Porta-Potty.`,
      type: 'danger',
    });
    return;
  }

  draft.elapsedTimeSec += 60;
  draft.giDistress = Math.max(0, draft.giDistress - 55);
  pushLog(draft, {
    mile: draft.currentMile,
    title: 'Tactical Porta Stop',
    message: 'You bank a tactical porta stop (+1:00). GI distress −55. The line behind you is furious.',
    type: 'warning',
  });
}

function applyBonk(draft: GameState, rng: SeededRng): void {
  if (draft.status !== 'RUNNING' || draft.stamina > 0) return;

  if (draft.adReviveUsed) {
    finishRun(draft, 'DNF', rng);
    pushLog(draft, {
      mile: draft.currentMile,
      title: 'Second Bonk',
      message: 'DNF: You hit zero stamina with no revives left. The medical tent applauds your commitment.',
      type: 'danger',
    });
    return;
  }

  draft.status = 'BONK_RESCUE';
  draft.currentEvent = null;
  pushLog(draft, {
    mile: draft.currentMile,
    title: 'BONK',
    message:
      'Stamina: zero. The Wall has requested a meeting. Watch a sponsored message for a second wind, or call it a day.',
    type: 'warning',
  });
}

function evaluateFinish(draft: GameState, rng: SeededRng): void {
  if (draft.currentMile < TOTAL_MILES || draft.status !== 'RUNNING') return;

  const beatTarget = draft.elapsedTimeSec <= draft.targetTimeSec;
  draft.beatTarget = beatTarget;

  // Beating a soft goal is a finish, not a Boston qualifier. Only a run raced
  // against the BQ standard (or harder) can claim the BQ badge, which keeps
  // "I finished the cutoff bracket" from showing up as "BQ QUALIFIED!".
  const qualified = beatTarget && isBqTarget(draft.targetTimeSec);
  const status: Extract<RunStatus, 'BQ_QUALIFIED' | 'FINISHED'> = qualified ? 'BQ_QUALIFIED' : 'FINISHED';
  finishRun(draft, status, rng);

  const title = qualified ? 'BQ QUALIFIED' : beatTarget ? 'Marathon Finished (goal met)' : 'Marathon Finished';
  const message = beatTarget
    ? `${formatTime(draft.elapsedTimeSec)} vs target ${formatTime(draft.targetTimeSec)}. Goal met. Garmin says ${draft.garminStatus}.`
    : `${formatTime(draft.elapsedTimeSec)} vs target ${formatTime(draft.targetTimeSec)}. Garmin says ${draft.garminStatus}.`;

  pushLog(draft, {
    mile: TOTAL_MILES,
    title,
    message,
    type: qualified ? 'success' : beatTarget ? 'success' : 'info',
  });
}

function pickEvent(mile: number, usedEventIds: readonly string[], rng: SeededRng): RaceEvent | null {
  if (!rng.chance(EVENT_CHANCE)) return null;

  const pool = EVENTS.filter(
    (event) => mile >= event.minMile && mile <= event.maxMile && !usedEventIds.includes(event.id),
  );

  return pool.length > 0 ? rng.pick(pool) : null;
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function describeEffects(effects: RaceEventChoice['effects']): string {
  const parts: string[] = [];
  if (effects.staminaDelta) parts.push(`STA ${signed(effects.staminaDelta)}`);
  if (effects.giDelta) parts.push(`GI ${signed(effects.giDelta)}`);
  if (effects.timeDeltaSec) parts.push(`TIME ${signed(effects.timeDeltaSec)}s`);
  if (effects.hypeDelta) parts.push(`HYPE ${signed(effects.hypeDelta)}`);
  return parts.join(' · ');
}

function logTypeForEffects(effects: RaceEventChoice['effects']): RaceLogEntry['type'] {
  if ((effects.giDelta ?? 0) >= 15 || (effects.staminaDelta ?? 0) <= -10) return 'danger';
  if ((effects.timeDeltaSec ?? 0) > 0 && (effects.staminaDelta ?? 0) < 0) return 'warning';
  if ((effects.staminaDelta ?? 0) > 0 && (effects.giDelta ?? 0) <= 0) return 'success';
  return 'info';
}

export function createRace({
  seed,
  archetype,
  mode = 'standard',
  targetTimeSec = DEFAULT_TARGET_TIME_SEC,
}: CreateRaceOptions): RaceSession {
  const state: GameState = {
    seed,
    mode,
    stepIndex: 0,
    currentMile: 0,
    targetTimeSec,
    elapsedTimeSec: 0,
    stamina: archetype.maxStamina,
    giDistress: 0,
    hype: 0,
    effort: 'steady',
    archetype,
    adReviveUsed: false,
    portaPottyCount: 0,
    status: 'RUNNING',
    logs: [
      {
        mile: 0,
        title: 'Mile 0',
        message: `${archetype.name}, ${archetype.startingShoe}. ${archetype.tagline}`,
        type: 'info',
      },
    ],
    currentEvent: null,
    epitaph: '',
    garminStatus: 'RECOVERY',
    usedEventIds: [],
    beatTarget: false,
  };

  return {
    state,
    rng: createSeededRng(seed),
    activePlan: null,
    actions: [],
  };
}

export function setEffort(state: GameState, effort: EffortLevel): GameState {
  if (state.status !== 'RUNNING') return state;
  return { ...state, effort };
}

export function computePerformanceDelta(performance: SegmentPerformance): PerformanceDelta {
  const hits = Math.max(0, Math.min(performance.hits, 4));
  const staminaHits = Math.max(0, Math.min(performance.staminaHits, hits, 4));
  const waters = Math.max(0, Math.min(performance.waterPickups, 1));
  const gels = Math.max(0, Math.min(performance.gelPickups, 1));

  return {
    timeDeltaSec: clamp((hits === 0 ? -4 : 0) + hits * 2, -4, 8),
    staminaDelta: clamp(waters * 4 + gels * 6 - staminaHits * 6, -24, 10),
    giDelta: gels * 4,
    hypeDelta: performance.photoPosed ? 8 : 0,
  };
}

export function planSegment(state: GameState): SegmentPlan | null {
  if (state.status !== 'RUNNING' || state.currentEvent !== null) return null;

  const nextMile = MILE_MILESTONES[state.stepIndex];
  if (nextMile === undefined) return null;

  const modifier = EFFORT_MODIFIERS[state.effort];
  const segmentMiles = Number((nextMile - state.currentMile).toFixed(2));
  const wallActive = nextMile >= 20 && state.stamina < 35;
  const fadeSec = getLateFadeSec(state.currentMile, nextMile, state.stamina);
  const paceSecPerMile = getPaceSecPerMile(state.archetype, state.effort, fadeSec);
  const segmentTimeSec = Math.round(paceSecPerMile * segmentMiles);
  const staminaDrain = modifier.staminaDrainPerMile * segmentMiles * (wallActive ? 1.35 : 1);

  return {
    stepIndex: state.stepIndex,
    fromMile: state.currentMile,
    toMile: nextMile,
    segmentMiles,
    effort: state.effort,
    paceSecPerMile,
    segmentTimeSec,
    staminaDrain,
    giGain: modifier.giGain * state.archetype.giResistance,
    hypeGain: modifier.hypeGain,
    wallActive,
  };
}

export function beginSegment(session: RaceSession): SegmentPlan | null {
  const plan = planSegment(session.state);
  session.activePlan = plan;
  return plan;
}

function settleSegment(
  session: RaceSession,
  plan: SegmentPlan,
  performance: SegmentPerformance | null,
): GameState {
  const state = session.state;

  if (state.status !== 'RUNNING' || state.currentEvent !== null) {
    session.activePlan = null;
    return state;
  }

  const draft: GameState = {
    ...state,
    logs: [...state.logs],
    usedEventIds: [...state.usedEventIds],
  };

  // `null` means "the renderer had nothing to report" (classic path); fall back to
  // the plan-derived baseline so both paths run on the same physics.
  const delta = computePerformanceDelta(performance ?? baselinePerformance(plan));

  draft.currentMile = plan.toMile;
  draft.stepIndex = Math.min(plan.stepIndex + 1, MILE_MILESTONES.length - 1);
  draft.elapsedTimeSec += plan.segmentTimeSec + (delta?.timeDeltaSec ?? 0);
  draft.stamina = clamp(
    state.stamina - plan.staminaDrain + (delta?.staminaDelta ?? 0) + STAMINA_REFILL_PER_SEGMENT,
    0,
    state.archetype.maxStamina,
  );
  draft.giDistress = clamp(state.giDistress + plan.giGain + (delta?.giDelta ?? 0), 0, 100);
  draft.hype = Math.max(0, state.hype + plan.hypeGain + (delta?.hypeDelta ?? 0));

  const loggedSegmentTime = plan.segmentTimeSec + (delta?.timeDeltaSec ?? 0);
  const performanceNote = performance
    ? ` [${performance.hits} hits / ${performance.waterPickups + performance.gelPickups} pickups${performance.photoPosed ? ' / photo' : ''}${performance.portaEntered ? ' / porta' : ''}]`
    : '';

  pushLog(draft, {
    mile: plan.toMile,
    title: `Mile ${formatMile(plan.toMile)}`,
    message: `${plan.segmentMiles.toFixed(1)} mi in ${formatTime(loggedSegmentTime)} at ${EFFORT_LABELS[plan.effort]} effort (${formatPace(plan.paceSecPerMile)}).${plan.wallActive ? ' The Wall is charging rent.' : ''}${performanceNote}`,
    type: plan.wallActive ? 'warning' : 'info',
  });

  if (performance?.portaEntered) {
    applyPreemptivePorta(draft, session.rng);
  }

  if (draft.status === 'RUNNING') {
    applyCodeBrown(draft, session.rng);
  }

  if (draft.status === 'RUNNING') {
    applyBonk(draft, session.rng);
  }

  if (draft.status === 'RUNNING' && draft.currentMile >= TOTAL_MILES) {
    evaluateFinish(draft, session.rng);
  }

  if (draft.status === 'RUNNING' && draft.currentMile < TOTAL_MILES) {
    const event = pickEvent(draft.currentMile, draft.usedEventIds, session.rng);
    if (event) {
      draft.currentEvent = event;
      draft.usedEventIds.push(event.id);
    }
  }

  session.activePlan = null;
  session.actions.push({ kind: 'segment', effort: plan.effort, performance });
  session.state = draft;
  return draft;
}

export function completeActiveSegment(
  session: RaceSession,
  performance: SegmentPerformance,
): GameState {
  const plan = session.activePlan;
  if (!plan) return session.state;
  return settleSegment(session, plan, performance);
}

export function advanceSegment(session: RaceSession): GameState {
  const plan = planSegment(session.state);
  if (!plan) {
    session.activePlan = null;
    return session.state;
  }
  return settleSegment(session, plan, null);
}

export function resolveEventChoice(session: RaceSession, choiceIndex: number): GameState {
  const state = session.state;
  const event = state.currentEvent;

  if (state.status !== 'RUNNING' || !event) return state;

  const choice = event.choices[choiceIndex];
  if (!choice) return state;

  const draft: GameState = { ...state, logs: [...state.logs] };

  draft.stamina = clamp(draft.stamina + (choice.effects.staminaDelta ?? 0), 0, draft.archetype.maxStamina);
  draft.giDistress = clamp(draft.giDistress + (choice.effects.giDelta ?? 0), 0, 100);
  draft.elapsedTimeSec = Math.max(0, draft.elapsedTimeSec + (choice.effects.timeDeltaSec ?? 0));
  draft.hype = Math.max(0, draft.hype + (choice.effects.hypeDelta ?? 0));
  draft.currentEvent = null;

  const effectSummary = describeEffects(choice.effects);
  pushLog(draft, {
    mile: draft.currentMile,
    title: event.title,
    message: effectSummary ? `${choice.outcomeText} (${effectSummary})` : choice.outcomeText,
    type: logTypeForEffects(choice.effects),
  });

  applyCodeBrown(draft, session.rng);

  if (draft.status === 'RUNNING') {
    applyBonk(draft, session.rng);
  }

  session.actions.push({ kind: 'choice', index: choiceIndex });
  session.state = draft;
  return draft;
}

export function reviveFromBonk(session: RaceSession): GameState {
  const state = session.state;

  if (state.status !== 'BONK_RESCUE') return state;

  const draft: GameState = { ...state, logs: [...state.logs] };
  draft.stamina = 32;
  draft.adReviveUsed = true;
  draft.status = 'RUNNING';

  pushLog(draft, {
    mile: draft.currentMile,
    title: 'Second Wind',
    message: 'The sponsor gods grant you 32 stamina. Your legs accept the terms and conditions.',
    type: 'success',
  });

  if (draft.currentMile >= TOTAL_MILES) {
    evaluateFinish(draft, session.rng);
  }

  session.actions.push({ kind: 'revive' });
  session.state = draft;
  return draft;
}

export function declineBonkRevive(session: RaceSession): GameState {
  const state = session.state;

  if (state.status !== 'BONK_RESCUE') return state;

  const draft: GameState = { ...state, logs: [...state.logs] };
  finishRun(draft, 'DNF', session.rng);
  pushLog(draft, {
    mile: draft.currentMile,
    title: 'Race Abandoned',
    message: `DNF at mile ${formatMile(draft.currentMile)}. ${draft.epitaph}`,
    type: 'danger',
  });

  session.actions.push({ kind: 'decline' });
  session.state = draft;
  return draft;
}

export function getNextMilestone(state: GameState): number {
  return MILE_MILESTONES[state.stepIndex] ?? TOTAL_MILES;
}

export function getLateFadeSec(currentMile: number, nextMile: number, stamina: number): number {
  if (nextMile <= currentMile) return 0;

  const midMile = (currentMile + nextMile) / 2;
  const lateMiles = Math.max(0, midMile - 13.1);
  const fatigue = clamp((100 - stamina) / 100, 0, 1);

  return Math.round(Math.min(60, lateMiles * (0.6 + 5 * fatigue)));
}

export function getPaceSecPerMile(
  archetype: Archetype,
  effort: EffortLevel,
  extraPenaltySec = 0,
): number {
  return archetype.basePaceSec + EFFORT_MODIFIERS[effort].paceOffsetSec + extraPenaltySec;
}

export function getProjectedFinishSec(state: GameState): number {
  if (state.status === 'FINISHED' || state.status === 'BQ_QUALIFIED' || state.status === 'DNF') {
    return Math.round(state.elapsedTimeSec);
  }

  let projectedSec = state.elapsedTimeSec;
  let localMile = state.currentMile;
  let localStamina = state.stamina;

  for (let index = state.stepIndex; index < MILE_MILESTONES.length; index += 1) {
    const nextMile = MILE_MILESTONES[index];
    if (nextMile === undefined) break;

    const segmentMiles = Number((nextMile - localMile).toFixed(2));
    if (segmentMiles <= 0) continue;

    const fadeSec = getLateFadeSec(localMile, nextMile, localStamina);
    const paceSecPerMile = getPaceSecPerMile(state.archetype, state.effort, fadeSec);
    projectedSec += Math.round(paceSecPerMile * segmentMiles);

    const wallActive = nextMile >= 20 && localStamina < 35;
    const staminaDrain =
      EFFORT_MODIFIERS[state.effort].staminaDrainPerMile * segmentMiles * (wallActive ? 1.35 : 1);
    localStamina = clamp(localStamina - staminaDrain, 0, state.archetype.maxStamina);
    localMile = nextMile;
  }

  return Math.round(projectedSec);
}

export function getProjectedDeltaSec(state: GameState): number {
  return getProjectedFinishSec(state) - state.targetTimeSec;
}

export function isRaceOver(state: GameState): boolean {
  return state.status === 'FINISHED' || state.status === 'BQ_QUALIFIED' || state.status === 'DNF';
}
