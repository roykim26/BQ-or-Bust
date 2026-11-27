import { describe, expect, it } from 'vitest';
import { buildSegmentLayout, segmentDuration, type Lane } from './layout';
import type { SegmentPlan } from '../types/game';

function makePlan(stepIndex: number, fromMile: number, toMile: number): SegmentPlan {
  const segmentMiles = Number((toMile - fromMile).toFixed(2));
  return {
    stepIndex,
    fromMile,
    toMile,
    segmentMiles,
    effort: 'steady',
    paceSecPerMile: 420,
    segmentTimeSec: Math.round(420 * segmentMiles),
    staminaDrain: 6 * segmentMiles,
    giGain: 5,
    hypeGain: 0,
    wallActive: false,
  };
}

const PLANS = [
  makePlan(0, 0, 2),
  makePlan(4, 8, 10),
  makePlan(6, 13.1, 16),
  makePlan(9, 20, 22),
  makePlan(12, 25.2, 26.2),
];

const SEEDS = Array.from({ length: 12 }, (_, index) => `layout-seed-${index}`);

describe('buildSegmentLayout', () => {
  it('is deterministic for the same seed, plan and GI state', () => {
    const args = { seed: 'deterministic', plan: PLANS[3], giDistress: 50 };
    expect(JSON.stringify(buildSegmentLayout(args))).toBe(
      JSON.stringify(buildSegmentLayout(args)),
    );
    expect(JSON.stringify(buildSegmentLayout(args))).not.toBe(
      JSON.stringify(buildSegmentLayout({ ...args, seed: 'other' })),
    );
  });

  it('keeps at least one safe lane and never blocks all three', () => {
    for (const seed of SEEDS) {
      for (const plan of PLANS) {
        const layout = buildSegmentLayout({ seed, plan, giDistress: 0 });
        for (const obstacle of layout.obstacles) {
          expect(obstacle.lanes.length).toBeGreaterThanOrEqual(1);
          expect(obstacle.lanes.length).toBeLessThanOrEqual(2);
          const free = ([0, 1, 2] as Lane[]).filter(
            (lane) => !obstacle.lanes.includes(lane),
          );
          expect(free.length).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it('keeps at least half a second between obstacle groups', () => {
    for (const seed of SEEDS) {
      for (const plan of PLANS) {
        const layout = buildSegmentLayout({ seed, plan, giDistress: 0 });
        const minGap = 0.5 / segmentDuration(plan);
        const times = layout.obstacles.map((obstacle) => obstacle.t).sort((a, b) => a - b);
        for (let index = 1; index < times.length; index += 1) {
          expect(times[index] - times[index - 1]).toBeGreaterThanOrEqual(minGap - 1e-9);
        }
        expect(times[0]).toBeGreaterThanOrEqual(0.16);
        expect(times[times.length - 1]).toBeLessThanOrEqual(0.9);
      }
    }
  });

  it('uses the expected obstacle count for the segment mileage', () => {
    const early = buildSegmentLayout({ seed: 'count', plan: PLANS[0], giDistress: 0 });
    const middle = buildSegmentLayout({ seed: 'count', plan: PLANS[2], giDistress: 0 });
    const late = buildSegmentLayout({ seed: 'count', plan: PLANS[4], giDistress: 0 });
    expect(early.obstacles).toHaveLength(2);
    expect(middle.obstacles).toHaveLength(3);
    expect(late.obstacles).toHaveLength(4);
  });

  it('keeps the porta lane clear when GI distress is high', () => {
    for (const seed of SEEDS) {
      for (const plan of PLANS) {
        const layout = buildSegmentLayout({ seed, plan, giDistress: 80 });
        expect(layout.portaT).toBe(0.72);
        for (const obstacle of layout.obstacles) {
          if (Math.abs(obstacle.t - 0.72) < 0.08) {
            expect(obstacle.lanes).not.toContain(2);
          }
        }
      }
    }
  });

  it('places one water and one gel on free lanes', () => {
    for (const seed of SEEDS) {
      for (const plan of PLANS) {
        const layout = buildSegmentLayout({ seed, plan, giDistress: 0 });
        expect(layout.pickups).toHaveLength(2);
        expect(layout.pickups.filter((pickup) => pickup.kind === 'water')).toHaveLength(1);
        expect(layout.pickups.filter((pickup) => pickup.kind === 'gel')).toHaveLength(1);

        for (const pickup of layout.pickups) {
          for (const obstacle of layout.obstacles) {
            if (Math.abs(obstacle.t - pickup.t) < 0.07) {
              expect(obstacle.lanes).not.toContain(pickup.lane);
            }
          }
        }
        const [water, gel] = layout.pickups;
        expect(water.t).toBeGreaterThanOrEqual(0.22);
        expect(gel.t).toBeGreaterThanOrEqual(0.36);
        expect(Math.abs(water.t - gel.t)).toBeGreaterThanOrEqual(0.09 - 1e-9);
      }
    }
  });

  it('only schedules a photo op at the fixed window', () => {
    for (const seed of SEEDS) {
      for (const plan of PLANS) {
        const layout = buildSegmentLayout({ seed, plan, giDistress: 0 });
        expect(layout.photoT === null || layout.photoT === 0.55).toBe(true);
      }
    }
  });
});
