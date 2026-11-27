import { describe, expect, it } from 'vitest';
import { formatPace, getAveragePaceSec } from './formatters';

describe('average pace', () => {
  it('matches the share-card math for a DNF', () => {
    expect(getAveragePaceSec(7078, 18)).toBeCloseTo(393.222, 3);
    expect(formatPace(getAveragePaceSec(7078, 18) ?? 0)).toBe('6:33/mi');
  });

  it('returns null before any distance is covered', () => {
    expect(getAveragePaceSec(0, 0)).toBeNull();
  });
});
