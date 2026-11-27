import seedrandom from 'seedrandom';

export interface SeededRng {
  next(): number;
  chance(probability: number): boolean;
  int(minInclusive: number, maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
}

/**
 * Creates a deterministic PRNG. All game randomness must flow through this
 * wrapper in a fixed order so identical seeds plus identical choices produce
 * identical runs.
 */
export function createSeededRng(seed: string): SeededRng {
  const prng = seedrandom(seed);

  return {
    next: () => prng(),
    chance: (probability) => prng() < probability,
    int: (minInclusive, maxExclusive) => Math.floor(prng() * (maxExclusive - minInclusive)) + minInclusive,
    pick: <T,>(items: readonly T[]): T => {
      if (items.length === 0) {
        throw new Error('Cannot pick from an empty list.');
      }
      return items[Math.floor(prng() * items.length)];
    },
  };
}
