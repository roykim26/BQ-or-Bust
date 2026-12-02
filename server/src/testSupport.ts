import { readFileSync } from 'node:fs';
import {
  ARCHETYPES,
  advanceSegment,
  createRace,
  isRaceOver,
  resolveEventChoice,
  reviveFromBonk,
  setEffort,
  type RunAction,
} from '@bq-or-bust/engine';

/**
 * Shared fixture for the server tests: play a deterministic race through the
 * shared engine and hand back the action list the client would post. Keeping it
 * in one place means every test exercises the same replay path the API uses.
 */
export function playRace(options: {
  seed: string;
  archetypeId?: string;
  targetTimeSec?: number;
  effort?: 'zone2' | 'steady' | 'send_it';
  pickChoice?: number;
  revive?: boolean;
}): { actions: RunAction[]; status: string; finishTimeSec: number } {
  const archetype = ARCHETYPES.find((item) => item.id === (options.archetypeId ?? 'zone2-purist'));
  if (!archetype) throw new Error('unknown archetype fixture');

  const session = createRace({
    seed: options.seed,
    archetype,
    mode: 'daily',
    targetTimeSec: options.targetTimeSec ?? 16200,
  });

  const revived = options.revive ?? true;
  let guard = 0;

  while (!isRaceOver(session.state) && guard < 300) {
    guard += 1;

    if (session.state.status === 'BONK_RESCUE') {
      reviveFromBonk(session);
      continue;
    }

    if (session.state.currentEvent) {
      resolveEventChoice(session, options.pickChoice ?? 0);
      continue;
    }

    session.state = setEffort(session.state, options.effort ?? 'steady');
    advanceSegment(session);
  }

  return {
    actions: session.actions,
    status: session.state.status,
    finishTimeSec: Math.round(session.state.elapsedTimeSec),
  };
}

export function replayBody(seed = 'server-test-seed', overrides: Record<string, unknown> = {}) {
  const played = playRace({ seed });
  return {
    seed,
    mode: 'daily',
    nickname: 'TestRunner',
    archetype_id: 'zone2-purist',
    target_time_sec: 16200,
    actions: played.actions as unknown[],
    ...overrides,
  };
}

export function readFixture(name: string): string {
  return readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8');
}
