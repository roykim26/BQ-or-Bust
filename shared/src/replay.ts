import type { GameState, RunAction, RunStatus } from './types.js';
import {
  advanceSegment,
  beginSegment,
  completeActiveSegment,
  createRace,
  declineBonkRevive,
  isRaceOver,
  resolveEventChoice,
  reviveFromBonk,
  setEffort,
  type RaceSession,
} from './simulator.js';
import { ARCHETYPES } from './archetypes.js';


export interface ReplayResult {
  status: Extract<RunStatus, 'BQ_QUALIFIED' | 'FINISHED' | 'DNF'>;
  distanceMiles: number;
  finishTimeSec: number;
  hype: number;
  garminStatus: GameState['garminStatus'];
  epitaph: string;
  shoe: string;
  actions: number;
}

export type ReplayOutcome =
  | { ok: true; result: ReplayResult; state: GameState }
  | { ok: false; error: string };

/** A full race needs 13 segments plus up to ~26 events; 200 is generous. */
export const MAX_REPLAY_ACTIONS = 200;

export interface ReplayOptions {
  seed: string;
  archetypeId: string;
  mode?: 'standard' | 'daily';
  targetTimeSec: number;
  actions: readonly RunAction[];
}

function describe(action: RunAction): string {
  if (action.kind === 'segment') return `segment (${action.effort})`;
  if (action.kind === 'choice') return `choice #${action.index}`;
  return action.kind;
}

/**
 * Re-runs a submitted race. Every action is validated against the engine state
 * the server itself produced, so an impossible action order is a rejection
 * rather than a silent divergence.
 */
export function replayRun(options: ReplayOptions): ReplayOutcome {
  const archetype = ARCHETYPES.find((item) => item.id === options.archetypeId);
  if (!archetype) return { ok: false, error: `Unknown archetype: ${options.archetypeId}` };
  if (options.actions.length > MAX_REPLAY_ACTIONS) {
    return { ok: false, error: `Too many actions: ${options.actions.length} > ${MAX_REPLAY_ACTIONS}` };
  }

  const session: RaceSession = createRace({
    seed: options.seed,
    archetype,
    ...(options.mode ? { mode: options.mode } : {}),
    targetTimeSec: options.targetTimeSec,
  });

  for (let index = 0; index < options.actions.length; index += 1) {
    const action = options.actions[index];
    if (!action) continue;
    const state = session.state;

    if (isRaceOver(state)) {
      return { ok: false, error: `Action ${index} (${describe(action)}) sent after the race ended (${state.status}).` };
    }

    if (state.status === 'BONK_RESCUE') {
      if (action.kind !== 'revive' && action.kind !== 'decline') {
        return { ok: false, error: `Action ${index} (${describe(action)}): bonk rescue is pending.` };
      }
      session.state = action.kind === 'revive' ? reviveFromBonk(session) : declineBonkRevive(session);
      continue;
    }

    if (state.currentEvent) {
      if (action.kind !== 'choice') {
        return { ok: false, error: `Action ${index} (${describe(action)}): event choice is pending.` };
      }
      const event = state.currentEvent;
      if (!event.choices[action.index]) {
        return {
          ok: false,
          error: `Action ${index}: choice ${action.index} is out of range for event "${event.id}" (${event.choices.length} options).`,
        };
      }
      session.state = resolveEventChoice(session, action.index);
      continue;
    }

    if (action.kind !== 'segment') {
      return { ok: false, error: `Action ${index} (${describe(action)}): no event is pending.` };
    }

    session.state = setEffort(session.state, action.effort);
    if (action.performance) {
      beginSegment(session);
      session.state = completeActiveSegment(session, action.performance);
    } else {
      session.state = advanceSegment(session);
    }
  }

  const finalState = session.state;
  if (!isRaceOver(finalState)) {
    return {
      ok: false,
      error: `Run is incomplete: ended at mile ${finalState.currentMile} with status ${finalState.status}.`,
    };
  }

  const distanceMiles = Number(finalState.currentMile.toFixed(2));
  return {
    ok: true,
    state: finalState,
    result: {
      status: finalState.status as ReplayResult['status'],
      distanceMiles,
      finishTimeSec: Math.round(finalState.elapsedTimeSec),
      hype: Math.round(finalState.hype),
      garminStatus: finalState.garminStatus,
      epitaph: finalState.epitaph,
      shoe: finalState.archetype.startingShoe,
      actions: options.actions.length,
    },
  };
}
