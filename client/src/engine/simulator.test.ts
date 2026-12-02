import { describe, expect, it } from 'vitest';
import rawGolden from './__fixtures__/golden.json';
import { ARCHETYPES } from '../data/archetypes';
import type { Archetype, SegmentPerformance } from '../types/game';
import {
  DEFAULT_TARGET_TIME_SEC,
  MILE_MILESTONES,
  advanceSegment,
  baselinePerformance,
  beginSegment,
  completeActiveSegment,
  computePerformanceDelta,
  createRace,
  getLateFadeSec,
  isRaceOver,
  resolveEventChoice,
  reviveFromBonk,
  setEffort,
  type RaceSession,
} from './simulator';
import {
  GOLDEN_SEEDS,
  archetypeForIndex,
  runGoldenScenario,
  type GoldenRun,
} from './testUtils/goldenRun';

interface GoldenFixture {
  version: number;
  seeds: string[];
  archetypeIds: string[];
  effortPolicy: string[];
  choicePolicy: string;
  runs: GoldenRun[];
}

const golden = rawGolden as unknown as GoldenFixture;

function createTestSession(seed = 'test-seed'): RaceSession {
  const archetype = ARCHETYPES[0];
  if (!archetype) throw new Error('No archetype configured');
  return createRace({
    seed,
    archetype,
    targetTimeSec: DEFAULT_TARGET_TIME_SEC,
  });
}

function performance(overrides: Partial<SegmentPerformance> = {}): SegmentPerformance {
  return {
    hits: 0,
    staminaHits: 0,
    waterPickups: 0,
    gelPickups: 0,
    photoPosed: false,
    portaEntered: false,
    ...overrides,
  };
}

function collectEventIds(session: RaceSession, advance: () => void): string[] {
  const eventIds: string[] = [];

  for (let guard = 0; guard < 50 && !isRaceOver(session.state); guard += 1) {
    if (session.state.currentEvent) {
      eventIds.push(session.state.currentEvent.id);
      resolveEventChoice(session, 0);
      continue;
    }

    if (session.state.status === 'BONK_RESCUE') {
      reviveFromBonk(session);
      continue;
    }

    if (session.state.status !== 'RUNNING') break;
    advance();
  }

  return eventIds;
}

describe('classic golden regression', () => {
  it('replays the 20-seed realistic-pace fixture exactly', () => {
    expect(golden.version).toBe(2);
    expect(golden.runs).toHaveLength(GOLDEN_SEEDS.length);

    golden.runs.forEach((expected, index) => {
      const seed = GOLDEN_SEEDS[index];
      if (!seed) throw new Error('Missing golden seed');

      expect(expected.seed).toBe(seed);

      const actual = runGoldenScenario(seed, archetypeForIndex(index));
      expect(actual.archetypeId).toBe(expected.archetypeId);
      expect(actual.snapshots).toEqual(expected.snapshots);
    });
  });
});

describe('computePerformanceDelta', () => {
  it('awards the clean-run time bonus and pickup resources', () => {
    expect(
      computePerformanceDelta(
        performance({ waterPickups: 1, gelPickups: 1, photoPosed: true }),
      ),
    ).toEqual({
      timeDeltaSec: -4,
      staminaDelta: 10,
      giDelta: 4,
      hypeDelta: 8,
    });
  });

  it('caps hits and stamina drain', () => {
    expect(
      computePerformanceDelta(
        performance({ hits: 9, staminaHits: 9 }),
      ),
    ).toEqual({
      timeDeltaSec: 8,
      staminaDelta: -24,
      giDelta: 0,
      hypeDelta: 0,
    });
  });

  it('does not drain stamina for puddle-only hits', () => {
    expect(
      computePerformanceDelta(performance({ hits: 1, staminaHits: 0 })),
    ).toEqual({
      timeDeltaSec: 2,
      staminaDelta: 0,
      giDelta: 0,
      hypeDelta: 0,
    });
  });

  it('caps pickups at one water and one gel', () => {
    expect(
      computePerformanceDelta(
        performance({ hits: 0, waterPickups: 9, gelPickups: 9 }),
      ),
    ).toEqual({
      timeDeltaSec: -4,
      staminaDelta: 10,
      giDelta: 4,
      hypeDelta: 0,
    });
  });
});

describe('segment plan', () => {
  it('does nothing when completeActiveSegment has no active plan', () => {
    const session = createTestSession('no-plan');
    const before = session.state;

    const next = completeActiveSegment(session, performance());

    expect(next).toBe(before);
    expect(session.state).toBe(before);
  });

  it('locks the plan captured at beginSegment even if effort changes', () => {
    const session = createTestSession('plan-lock');
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    session.state = setEffort(session.state, 'send_it');
    const next = completeActiveSegment(session, performance());

    expect(next.elapsedTimeSec).toBe(plan.segmentTimeSec - 4);
    expect(next.effort).toBe('send_it');
    expect(session.activePlan).toBeNull();
  });
});

describe('late-race fade', () => {
  it('stays flat through the first half', () => {
    expect(getLateFadeSec(0, 2, 0)).toBe(0);
    expect(getLateFadeSec(8, 10, 0)).toBe(0);
    expect(getLateFadeSec(10, 13.1, 0)).toBe(0);
  });

  it('grows as stamina drops at the same point in the race', () => {
    const fresh = getLateFadeSec(20, 22, 100);
    const tired = getLateFadeSec(20, 22, 30);
    const empty = getLateFadeSec(20, 22, 0);

    expect(fresh).toBeLessThan(tired);
    expect(tired).toBeLessThan(empty);
  });

  it('grows with late-race mileage at the same stamina', () => {
    const mile18 = getLateFadeSec(16, 18, 50);
    const mile22 = getLateFadeSec(20, 22, 50);
    const mile26 = getLateFadeSec(25.2, 26.2, 50);

    expect(mile18).toBeLessThan(mile22);
    expect(mile22).toBeLessThan(mile26);
  });

  it('caps at 60 seconds per mile and ignores non-positive spans', () => {
    expect(getLateFadeSec(24, 26.2, 0)).toBe(60);
    expect(getLateFadeSec(26.2, 26.2, 0)).toBe(0);
    expect(getLateFadeSec(26.2, 25.2, 0)).toBe(0);
  });

  it('adds fade to the segment plan without the old flat wall penalty', () => {
    const session = createTestSession('fade-plan');
    session.state = { ...session.state, currentMile: 18, stepIndex: 8, stamina: 20 };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const fade = getLateFadeSec(18, 20, 20);
    expect(fade).toBeGreaterThan(0);
    expect(fade).toBeLessThan(45);
    expect(plan.wallActive).toBe(true);
    expect(plan.paceSecPerMile).toBe(session.state.archetype.basePaceSec + fade);
    expect(plan.staminaDrain).toBeCloseTo(6 * 2 * 1.35);
  });
});

function steadyProjectedSec(archetype: Archetype): number {
  let mile = 0;
  let stamina = archetype.maxStamina;
  let total = 0;

  for (const nextMile of MILE_MILESTONES) {
    const segmentMiles = Number((nextMile - mile).toFixed(2));
    const fade = getLateFadeSec(mile, nextMile, stamina);
    total += Math.round((archetype.basePaceSec + fade) * segmentMiles);

    const wallActive = nextMile >= 20 && stamina < 35;
    const drain = 6 * segmentMiles * (wallActive ? 1.35 : 1);
    stamina = Math.min(archetype.maxStamina, Math.max(0, stamina - drain));
    mile = nextMile;
  }

  return total;
}

describe('realistic marathon range', () => {
  it('keeps every archetype near its real-world steady benchmark', () => {
    const ranges: Record<string, [number, number]> = {
      'carbon-plate-bro': [2 * 3600 + 59 * 60, 3 * 3600 + 12 * 60],
      'zone2-purist': [3 * 3600 + 12 * 60, 3 * 3600 + 25 * 60],
      'hybrid-athlete': [3 * 3600 + 29 * 60, 3 * 3600 + 42 * 60],
      'barefoot-lunatic': [3 * 3600 + 55 * 60, 4 * 3600 + 10 * 60],
    };

    const totals = new Map(
      ARCHETYPES.map((archetype) => {
        const total = steadyProjectedSec(archetype);
        const range = ranges[archetype.id];
        if (!range) throw new Error(`Missing range for ${archetype.id}`);
        expect(total).toBeGreaterThanOrEqual(range[0]);
        expect(total).toBeLessThanOrEqual(range[1]);
        return [archetype.id, total] as const;
      }),
    );

    const fastestToSlowest = [
      'carbon-plate-bro',
      'zone2-purist',
      'hybrid-athlete',
      'barefoot-lunatic',
    ];
    for (let index = 1; index < fastestToSlowest.length; index += 1) {
      const previous = totals.get(fastestToSlowest[index - 1]);
      const current = totals.get(fastestToSlowest[index]);
      if (previous === undefined || current === undefined) {
        throw new Error('Missing archetype total');
      }
      expect(current).toBeGreaterThan(previous);
    }
  });
});

describe('preemptive porta', () => {
  it('charges 60 seconds and relieves GI', () => {
    const session = createTestSession('porta-preemptive');
    session.state = { ...session.state, giDistress: 80 };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const before = session.state;
    const perf = performance({ portaEntered: true });
    const delta = computePerformanceDelta(perf);
    const next = completeActiveSegment(session, perf);

    expect(next.status).toBe('RUNNING');
    expect(next.portaPottyCount).toBe(1);
    expect(next.elapsedTimeSec).toBe(
      before.elapsedTimeSec + plan.segmentTimeSec + delta.timeDeltaSec + 60,
    );
    expect(next.giDistress).toBe(
      Math.max(0, before.giDistress + plan.giGain + delta.giDelta - 55),
    );
  });

  it('DNFs on the third porta stop', () => {
    const session = createTestSession('porta-third');
    session.state = { ...session.state, giDistress: 80, portaPottyCount: 2 };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const next = completeActiveSegment(session, performance({ portaEntered: true }));

    expect(next.status).toBe('DNF');
    expect(next.epitaph).toContain('Porta-Potty');
    expect(next.portaPottyCount).toBe(3);
  });
});

describe('existing danger rules', () => {
  it('keeps Code Brown at +180s and resets GI to 30', () => {
    const session = createTestSession('code-brown');
    session.state = { ...session.state, giDistress: 99 };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const before = session.state;
    const perf = performance({ gelPickups: 1 });
    const next = completeActiveSegment(session, perf);

    expect(next.status).toBe('RUNNING');
    expect(next.portaPottyCount).toBe(1);
    expect(next.giDistress).toBe(30);
    expect(next.elapsedTimeSec).toBe(
      before.elapsedTimeSec + plan.segmentTimeSec - 4 + 180,
    );
  });

  it('enters BONK_RESCUE on zero stamina and revives with 32', () => {
    const session = createTestSession('bonk-first');
    session.state = { ...session.state, stamina: 1 };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const next = completeActiveSegment(session, performance());
    expect(next.status).toBe('BONK_RESCUE');
    expect(next.stamina).toBe(0);

    const revived = reviveFromBonk(session);
    expect(revived.status).toBe('RUNNING');
    expect(revived.stamina).toBe(32);
    expect(revived.adReviveUsed).toBe(true);
  });

  it('DNFs on the second bonk', () => {
    const session = createTestSession('bonk-second');
    session.state = {
      ...session.state,
      currentMile: 2,
      stepIndex: 1,
      stamina: 1,
      adReviveUsed: true,
    };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const next = completeActiveSegment(session, performance());
    expect(next.status).toBe('DNF');
  });
});

describe('finish evaluation', () => {
  it('qualifies for Boston when the final time is under target', () => {
    const session = createTestSession('bq-final');
    session.state = {
      ...session.state,
      currentMile: 25.2,
      stepIndex: 12,
      elapsedTimeSec: 0,
    };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const next = completeActiveSegment(session, performance());

    expect(next.currentMile).toBe(26.2);
    expect(next.status).toBe('BQ_QUALIFIED');
  });

  it('finishes without BQ when the final time is over target', () => {
    const session = createTestSession('finished-final');
    session.state = {
      ...session.state,
      currentMile: 25.2,
      stepIndex: 12,
      elapsedTimeSec: 20000,
    };
    const plan = beginSegment(session);
    if (!plan) throw new Error('Expected a segment plan');

    const next = completeActiveSegment(session, performance());

    expect(next.currentMile).toBe(26.2);
    expect(next.status).toBe('FINISHED');
  });
});

describe('determinism boundary', () => {
  it('treats a missing performance as the classic baseline', () => {
    const classic = createTestSession('event-sequence');
    const hybrid = createTestSession('event-sequence');

    const classicEvents = collectEventIds(classic, () => {
      advanceSegment(classic);
    });

    // Same race, but the 3D path settles each segment with an explicit
    // performance. Passing the baseline by hand must be indistinguishable from
    // passing null, which is what lets the server replay either renderer.
    const hybridEvents = collectEventIds(hybrid, () => {
      const plan = beginSegment(hybrid);
      if (plan) {
        completeActiveSegment(hybrid, baselinePerformance(plan));
      }
    });

    expect(hybridEvents).toEqual(classicEvents);
    expect(hybridEvents.length).toBeGreaterThan(0);
  });

  it('gives classic runs the same finish times as the 3D baseline', () => {
    const classic = createTestSession('parity');
    const hybrid = createTestSession('parity');

    while (!isRaceOver(classic.state)) {
      if (classic.state.status === 'BONK_RESCUE') {
        reviveFromBonk(classic);
        continue;
      }
      if (classic.state.currentEvent) {
        resolveEventChoice(classic, 0);
        continue;
      }
      advanceSegment(classic);
    }

    while (!isRaceOver(hybrid.state)) {
      if (hybrid.state.status === 'BONK_RESCUE') {
        reviveFromBonk(hybrid);
        continue;
      }
      if (hybrid.state.currentEvent) {
        resolveEventChoice(hybrid, 0);
        continue;
      }
      const plan = beginSegment(hybrid);
      if (plan) completeActiveSegment(hybrid, baselinePerformance(plan));
    }

    expect(hybrid.state.elapsedTimeSec).toBe(classic.state.elapsedTimeSec);
    expect(hybrid.state.status).toBe(classic.state.status);
  });
});
