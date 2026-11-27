import { ARCHETYPES } from '../../data/archetypes';
import type { Archetype, EffortLevel, GameState, RaceEvent } from '../../types/game';
import {
  DEFAULT_TARGET_TIME_SEC,
  advanceSegment,
  createRace,
  resolveEventChoice,
  reviveFromBonk,
  setEffort,
  type RaceSession,
} from '../simulator';

export const GOLDEN_SEEDS = Array.from(
  { length: 20 },
  (_, index) => `golden-${String(index + 1).padStart(2, '0')}`,
);

export const GOLDEN_EFFORTS: readonly EffortLevel[] = ['steady', 'steady', 'send_it', 'zone2'];

/** Deterministic "survival-first" policy: prefer stamina, then low GI, then low time cost. */
function chooseBestChoice(event: RaceEvent): number {
  let bestIndex = 0;
  let bestScore = Number.NEGATIVE_INFINITY;

  event.choices.forEach((choice, index) => {
    const stamina = choice.effects.staminaDelta ?? 0;
    const gi = choice.effects.giDelta ?? 0;
    const time = choice.effects.timeDeltaSec ?? 0;
    const score = stamina * 10 - gi * 3 - time * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return bestIndex;
}

function chooseEffort(state: GameState): EffortLevel {
  if (state.stamina < 35) return 'zone2';
  if (state.currentMile >= 20) return 'steady';
  return GOLDEN_EFFORTS[state.stepIndex % GOLDEN_EFFORTS.length];
}

export interface GoldenSnapshot {
  stepIndex: number;
  mile: number;
  elapsed: number;
  stamina: number;
  gi: number;
  hype: number;
  effort: EffortLevel;
  status: GameState['status'];
  eventId: string | null;
  garmin: GameState['garminStatus'];
  epitaph: string;
  adReviveUsed: boolean;
  portaPottyCount: number;
  logCount: number;
  lastLog: string;
  usedEventIds: string[];
}

export interface GoldenRun {
  seed: string;
  archetypeId: string;
  snapshots: GoldenSnapshot[];
}

export function snapshot(state: GameState): GoldenSnapshot {
  return {
    stepIndex: state.stepIndex,
    mile: state.currentMile,
    elapsed: state.elapsedTimeSec,
    stamina: Number(state.stamina.toFixed(4)),
    gi: Number(state.giDistress.toFixed(4)),
    hype: state.hype,
    effort: state.effort,
    status: state.status,
    eventId: state.currentEvent?.id ?? null,
    garmin: state.garminStatus,
    epitaph: state.epitaph,
    adReviveUsed: state.adReviveUsed,
    portaPottyCount: state.portaPottyCount,
    logCount: state.logs.length,
    lastLog: state.logs[state.logs.length - 1]?.message ?? '',
    usedEventIds: [...state.usedEventIds],
  };
}

export function archetypeForIndex(index: number): Archetype {
  const archetype = ARCHETYPES[index % ARCHETYPES.length];
  if (!archetype) throw new Error('No archetype configured');
  return archetype;
}

export function runGoldenScenario(seed: string, archetype: Archetype): GoldenRun {
  const session: RaceSession = createRace({
    seed,
    archetype,
    targetTimeSec: DEFAULT_TARGET_TIME_SEC,
  });
  const snapshots: GoldenSnapshot[] = [snapshot(session.state)];

  for (let guard = 0; guard < 500; guard += 1) {
    const state = session.state;

    if (state.status === 'BONK_RESCUE') {
      reviveFromBonk(session);
      snapshots.push(snapshot(session.state));
      continue;
    }

    if (state.currentEvent) {
      const choiceIndex = chooseBestChoice(state.currentEvent);
      resolveEventChoice(session, choiceIndex);
      snapshots.push(snapshot(session.state));
      continue;
    }

    if (state.status !== 'RUNNING') break;

    const effort = chooseEffort(state);
    session.state = setEffort(session.state, effort);
    advanceSegment(session);
    snapshots.push(snapshot(session.state));
  }

  return {
    seed,
    archetypeId: archetype.id,
    snapshots,
  };
}
