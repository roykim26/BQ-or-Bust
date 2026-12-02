import seedrandom from 'seedrandom';

export type GhostStatus = 'BQ_QUALIFIED' | 'FINISHED' | 'DNF';

/**
 * A seeded "pacer ghost": a believable opponent that keeps the daily board from
 * being a blank page during cold start. Ghosts are generated from the UTC date
 * (never stored in the database), are always flagged with `ghost: true`, and the
 * UI labels them so nobody mistakes them for real players.
 */
export interface PacerGhost {
  id: string;
  nickname: string;
  status: GhostStatus;
  distanceMiles: number;
  finishTimeSec: number;
  garminStatus: string;
  archetypeId: string;
  ghost: true;
}

/** 14 keeps room on a 20-row board for real finishers. */
export const PACER_GHOST_COUNT = 14;

/**
 * Handles deliberately distinct from the client's random-nickname pool so a
 * player never sees a "ghost" wearing their own generated name.
 */
const GHOST_HANDLES = [
  'EvenSplitEddie',
  'Sub3Dreamer',
  'GelEveryMile',
  'TaperWeekTina',
  'Mile20Wall',
  'NegativeSplitNina',
  'CaffeineSockGuy',
  'HeartRateHank',
  'CrossTrainCara',
  'LongRunLarry',
  'SaltTabletSam',
  'RaceDayRita',
  'ForefootFred',
  'CadenceQueen',
  'DownhillDana',
  'TempoTom',
  'SplitsScreenSue',
  'UltralightUma',
  'RecoveryRunRay',
  'StravaArtAndy',
  'PostRunPizzaPat',
  'SundayLongRun',
] as const;

const ARCHETYPE_IDS = [
  'zone2-purist',
  'carbon-plate-bro',
  'barefoot-lunatic',
  'hybrid-athlete',
] as const;

const TOTAL_MILES = 26.2;

type Rng = () => number;

function between(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min);
}

function pick<T>(rng: Rng, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length) % values.length] as T;
}

function shuffled<T>(rng: Rng, values: readonly T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministic for a given UTC date: the same board all day, a fresh cast at
 * 00:00 UTC, and no database writes.
 */
export function buildPacerGhosts(date: string, count = PACER_GHOST_COUNT): PacerGhost[] {
  const rng = seedrandom(`pacer-ghosts:v1:${date}`);
  const handles = shuffled(rng, GHOST_HANDLES).slice(0, count);
  const ghosts: PacerGhost[] = [];

  for (let index = 0; index < count; index += 1) {
    const nickname = handles[index] as string;

    if (index === 0) {
      // One credible BQ so the board shows what the top looks like.
      const paceSecPerMile = between(rng, 393, 408);
      ghosts.push({
        id: `ghost-${date}-${index}`,
        nickname,
        status: 'BQ_QUALIFIED',
        distanceMiles: TOTAL_MILES,
        finishTimeSec: Math.round(paceSecPerMile * TOTAL_MILES),
        garminStatus: 'PEAKING',
        archetypeId: 'carbon-plate-bro',
        ghost: true,
      });
      continue;
    }

    if (index <= count - 5) {
      const paceSecPerMile = between(rng, 415, 605);
      ghosts.push({
        id: `ghost-${date}-${index}`,
        nickname,
        status: 'FINISHED',
        distanceMiles: TOTAL_MILES,
        finishTimeSec: Math.round(paceSecPerMile * TOTAL_MILES),
        garminStatus: pick(rng, ['RECOVERY', 'STRAINED', 'UNPRODUCTIVE'] as const),
        archetypeId: pick(rng, ARCHETYPE_IDS),
        ghost: true,
      });
      continue;
    }

    // The wall: a few DNFs at believable distances so the board is not all smiles.
    const distanceMiles = round2(between(rng, 17, 25.1));
    const paceSecPerMile = between(rng, 470, 655);
    ghosts.push({
      id: `ghost-${date}-${index}`,
      nickname,
      status: 'DNF',
      distanceMiles,
      finishTimeSec: Math.round(paceSecPerMile * distanceMiles),
      garminStatus: 'STRAINED',
      archetypeId: pick(rng, ARCHETYPE_IDS),
      ghost: true,
    });
  }

  return ghosts;
}

interface BoardEntry {
  distanceMiles: number;
  finishTimeSec: number;
}

/** Same ordering as the SQL board: furthest first, then quickest. */
export function compareBoardEntries(a: BoardEntry, b: BoardEntry): number {
  return b.distanceMiles - a.distanceMiles || a.finishTimeSec - b.finishTimeSec;
}

/**
 * Merge real runs with ghosts for display. Real runs always make the cut: the
 * board is filled with ghosts only in the slots real players have not taken, so
 * a player never gets pushed off the board by a fake opponent.
 */
export function mergeBoard<T extends BoardEntry, G extends BoardEntry>(
  realRuns: readonly T[],
  ghosts: readonly G[],
  limit = 20,
): Array<T | G> {
  const sortedReal = [...realRuns].sort(compareBoardEntries).slice(0, limit);
  const room = Math.max(0, limit - sortedReal.length);
  const chosenGhosts = [...ghosts].sort(compareBoardEntries).slice(0, room);
  return [...sortedReal, ...chosenGhosts].sort(compareBoardEntries);
}

/** How many ghosts beat this result, for rank numbers that match the visible board. */
export function countGhostsAhead(
  ghosts: readonly BoardEntry[],
  distanceMiles: number,
  finishTimeSec: number,
): number {
  return ghosts.filter(
    (ghost) =>
      ghost.distanceMiles > distanceMiles ||
      (ghost.distanceMiles === distanceMiles && ghost.finishTimeSec < finishTimeSec),
  ).length;
}
