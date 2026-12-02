import { describe, expect, it } from 'vitest';
import {
  PACER_GHOST_COUNT,
  buildPacerGhosts,
  compareBoardEntries,
  countGhostsAhead,
  mergeBoard,
} from './ghosts.js';

describe('buildPacerGhosts', () => {
  it('is deterministic for a given date', () => {
    const a = buildPacerGhosts('2026-12-02');
    const b = buildPacerGhosts('2026-12-02');
    expect(a).toEqual(b);
  });

  it('produces a different cast on a different date', () => {
    const a = buildPacerGhosts('2026-12-02').map((ghost) => ghost.nickname);
    const b = buildPacerGhosts('2026-12-03').map((ghost) => ghost.nickname);
    expect(a).not.toEqual(b);
  });

  it('fills the board with a mix of BQ, finishes, and DNFs', () => {
    const ghosts = buildPacerGhosts('2026-12-02');
    expect(ghosts).toHaveLength(PACER_GHOST_COUNT);

    const statuses = new Set(ghosts.map((ghost) => ghost.status));
    expect(statuses.has('BQ_QUALIFIED')).toBe(true);
    expect(statuses.has('FINISHED')).toBe(true);
    expect(statuses.has('DNF')).toBe(true);
  });

  it('flags every ghost so the UI can label them', () => {
    expect(buildPacerGhosts('2026-12-02').every((ghost) => ghost.ghost === true)).toBe(true);
  });

  it('keeps finishes inside the plausible marathon range', () => {
    for (const ghost of buildPacerGhosts('2026-12-02')) {
      expect(ghost.finishTimeSec).toBeGreaterThan(2 * 3600);
      expect(ghost.finishTimeSec).toBeLessThan(6 * 3600);
      expect(ghost.distanceMiles).toBeGreaterThan(0);
      expect(ghost.distanceMiles).toBeLessThanOrEqual(26.2);
    }
  });

  it('never repeats a handle on the same board', () => {
    const handles = buildPacerGhosts('2026-12-02').map((ghost) => ghost.nickname);
    expect(new Set(handles).size).toBe(handles.length);
  });

  it('honours a smaller requested count', () => {
    expect(buildPacerGhosts('2026-12-02', 5)).toHaveLength(5);
  });
});

describe('mergeBoard', () => {
  const ghost = (nickname: string, distanceMiles: number, finishTimeSec: number) => ({
    nickname,
    distanceMiles,
    finishTimeSec,
  });

  it('never pushes a real run off the board', () => {
    const real = [ghost('RealSlow', 26.2, 20000)];
    const ghosts = Array.from({ length: 20 }, (_, i) => ghost(`g${i}`, 26.2, 10000 + i));
    const board = mergeBoard(real, ghosts, 5);

    expect(board).toHaveLength(5);
    expect(board.some((entry) => entry.nickname === 'RealSlow')).toBe(true);
  });

  it('orders furthest first, then quickest', () => {
    const board = mergeBoard(
      [ghost('half', 13.1, 5000), ghost('full-slow', 26.2, 15000), ghost('full-fast', 26.2, 11000)],
      [],
      10,
    );
    expect(board.map((entry) => entry.nickname)).toEqual(['full-fast', 'full-slow', 'half']);
  });

  it('does not mutate the inputs', () => {
    const real = [ghost('b', 13.1, 5000), ghost('a', 26.2, 9000)];
    const copy = [...real];
    mergeBoard(real, [], 10);
    expect(real).toEqual(copy);
  });
});

describe('countGhostsAhead', () => {
  it('counts ghosts that would rank above the result', () => {
    const ghosts = [
      { distanceMiles: 26.2, finishTimeSec: 10000 },
      { distanceMiles: 26.2, finishTimeSec: 12000 },
      { distanceMiles: 22, finishTimeSec: 9000 },
    ];

    expect(countGhostsAhead(ghosts, 26.2, 11000)).toBe(1);
    expect(countGhostsAhead(ghosts, 26.2, 9999)).toBe(0);
    expect(countGhostsAhead(ghosts, 26.2, 20000)).toBe(2);
  });

  it('sorts a tie the same way the SQL board does', () => {
    const a = { distanceMiles: 26.2, finishTimeSec: 12000 };
    const b = { distanceMiles: 26.2, finishTimeSec: 11000 };
    expect(compareBoardEntries(a, b)).toBeGreaterThan(0);
  });
});
