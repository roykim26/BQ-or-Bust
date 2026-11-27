import { createSeededRng } from '../engine/rng';
import type { SegmentPlan } from '../types/game';

export const LANE_CENTERS = [-2.6, 0, 2.6] as const;
export type Lane = 0 | 1 | 2;
export type ObstacleKind = 'puddle' | 'cone' | 'dog' | 'pace' | 'banana';
export type PickupKind = 'water' | 'gel';

export const SEGMENT_MIN_SECONDS = 4.5;
export const SEGMENT_MAX_SECONDS = 9;

const OBSTACLE_START = 0.16;
const OBSTACLE_END = 0.9;
const HIT_MARGIN = 0.07;
const PICKUP_MARGIN = 0.07;
const PORTA_T = 0.72;
const PORTA_CLEAR_MARGIN = 0.08;
const PHOTO_T = 0.55;
const PHOTO_CHANCE = 0.55;
const PORTA_GI_THRESHOLD = 75;

export interface ObstacleSpawn {
  id: string;
  kind: ObstacleKind;
  t: number;
  lanes: Lane[];
}

export interface PickupSpawn {
  id: string;
  kind: PickupKind;
  t: number;
  lane: Lane;
}

export interface SegmentLayout {
  stepIndex: number;
  fromMile: number;
  toMile: number;
  durationSec: number;
  scrollSpeed: number;
  obstacles: ObstacleSpawn[];
  pickups: PickupSpawn[];
  photoT: number | null;
  portaT: number | null;
}

export interface BuildLayoutOptions {
  seed: string;
  plan: SegmentPlan;
  giDistress: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function segmentDuration(plan: SegmentPlan): number {
  return clamp(
    plan.segmentMiles * 2.2 * (plan.paceSecPerMile / 400),
    SEGMENT_MIN_SECONDS,
    SEGMENT_MAX_SECONDS,
  );
}

export function segmentScrollSpeed(plan: SegmentPlan): number {
  return 22 * clamp(420 / plan.paceSecPerMile, 0.85, 1.15);
}

function obstacleCount(toMile: number): number {
  if (toMile < 10) return 2;
  if (toMile < 20) return 3;
  return 4;
}

function pickKind(rng: ReturnType<typeof createSeededRng>, toMile: number): ObstacleKind {
  const roll = rng.next();
  if (toMile < 10) {
    return roll < 0.5 ? 'puddle' : 'cone';
  }
  if (toMile < 16) {
    if (roll < 0.15) return 'puddle';
    if (roll < 0.5) return 'cone';
    if (roll < 0.8) return 'dog';
    return 'pace';
  }
  if (toMile < 20) {
    if (roll < 0.2) return 'cone';
    if (roll < 0.45) return 'dog';
    if (roll < 0.7) return 'pace';
    return 'banana';
  }
  if (roll < 0.35) return 'cone';
  if (roll < 0.6) return 'pace';
  return 'banana';
}

function pickLanes(
  rng: ReturnType<typeof createSeededRng>,
  kind: ObstacleKind,
  t: number,
  hasPorta: boolean,
): Lane[] {
  const twoLane =
    kind === 'pace' ||
    ((kind === 'puddle' || kind === 'cone') && rng.chance(0.3));
  const portaConflict = hasPorta && Math.abs(t - PORTA_T) < PORTA_CLEAR_MARGIN;

  if (twoLane) {
    const pair: Lane[] = rng.chance(0.5) ? [0, 1] : [1, 2];
    if (portaConflict && pair.includes(2)) return [0, 1];
    return pair;
  }

  let lane = rng.int(0, 3) as Lane;
  if (portaConflict && lane === 2) {
    lane = rng.chance(0.5) ? 0 : 1;
  }
  return [lane];
}

function buildObstacleTimes(
  rng: ReturnType<typeof createSeededRng>,
  count: number,
  durationSec: number,
): number[] {
  const minGap = 0.5 / durationSec;
  const slot = (OBSTACLE_END - OBSTACLE_START) / count;
  const jitter = slot * 0.12;
  const times: number[] = [];

  for (let index = 0; index < count; index += 1) {
    const center = OBSTACLE_START + slot * (index + 0.5);
    const t = clamp(center + (rng.next() * 2 - 1) * jitter, OBSTACLE_START, OBSTACLE_END);
    times.push(t);
  }

  const previous = times[times.length - 1];
  if (previous !== undefined && previous > OBSTACLE_END) {
    const shift = previous - OBSTACLE_END;
    for (let index = 0; index < times.length; index += 1) times[index] -= shift;
  }

  for (let index = 1; index < times.length; index += 1) {
    if (times[index] - times[index - 1] < minGap) {
      times[index] = times[index - 1] + minGap;
    }
  }

  return times.map((t) => clamp(t, OBSTACLE_START, OBSTACLE_END));
}

function isPickupTimeClear(
  t: number,
  obstacles: readonly ObstacleSpawn[],
  usedTimes: readonly number[],
): boolean {
  for (const obstacle of obstacles) {
    if (Math.abs(obstacle.t - t) < PICKUP_MARGIN) return false;
  }
  for (const used of usedTimes) {
    if (Math.abs(used - t) < 0.09) return false;
  }
  return true;
}

function findPickupTime(
  rng: ReturnType<typeof createSeededRng>,
  min: number,
  max: number,
  obstacles: readonly ObstacleSpawn[],
  usedTimes: readonly number[],
): number {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const t = min + rng.next() * (max - min);
    if (isPickupTimeClear(t, obstacles, usedTimes)) return t;
  }
  for (let t = min; t <= max; t += 0.02) {
    if (isPickupTimeClear(t, obstacles, usedTimes)) return t;
  }
  return min;
}

function freeLaneAt(
  t: number,
  obstacles: readonly ObstacleSpawn[],
  rng: ReturnType<typeof createSeededRng>,
): Lane {
  const blocked = new Set<Lane>();
  for (const obstacle of obstacles) {
    if (Math.abs(obstacle.t - t) < HIT_MARGIN) {
      obstacle.lanes.forEach((lane) => blocked.add(lane));
    }
  }
  const free = ([0, 1, 2] as Lane[]).filter((lane) => !blocked.has(lane));
  if (free.length === 0) return 0;
  return free[rng.int(0, free.length)];
}

export function buildSegmentLayout({
  seed,
  plan,
  giDistress,
}: BuildLayoutOptions): SegmentLayout {
  const rng = createSeededRng(`layout:${seed}:${plan.stepIndex}:${plan.fromMile}`);
  const durationSec = segmentDuration(plan);
  const scrollSpeed = segmentScrollSpeed(plan);
  const hasPorta = giDistress >= PORTA_GI_THRESHOLD;
  const count = obstacleCount(plan.toMile);
  const times = buildObstacleTimes(rng, count, durationSec);

  const obstacles: ObstacleSpawn[] = [];
  let previousKind: ObstacleKind | null = null;

  times.forEach((t, index) => {
    let kind = pickKind(rng, plan.toMile);
    if (kind === previousKind && rng.chance(0.5)) {
      kind = pickKind(rng, plan.toMile);
    }
    previousKind = kind;
    obstacles.push({
      id: `obstacle-${plan.stepIndex}-${index}`,
      kind,
      t,
      lanes: pickLanes(rng, kind, t, hasPorta),
    });
  });

  const usedTimes: number[] = [];
  const waterT = findPickupTime(rng, 0.22, 0.8, obstacles, usedTimes);
  usedTimes.push(waterT);
  const gelT = findPickupTime(rng, 0.36, 0.88, obstacles, usedTimes);
  usedTimes.push(gelT);

  const pickups: PickupSpawn[] = [
    {
      id: `water-${plan.stepIndex}`,
      kind: 'water',
      t: waterT,
      lane: freeLaneAt(waterT, obstacles, rng),
    },
    {
      id: `gel-${plan.stepIndex}`,
      kind: 'gel',
      t: gelT,
      lane: freeLaneAt(gelT, obstacles, rng),
    },
  ];

  return {
    stepIndex: plan.stepIndex,
    fromMile: plan.fromMile,
    toMile: plan.toMile,
    durationSec,
    scrollSpeed,
    obstacles,
    pickups,
    photoT: rng.chance(PHOTO_CHANCE) ? PHOTO_T : null,
    portaT: hasPorta ? PORTA_T : null,
  };
}
