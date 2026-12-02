import { describe, expect, it } from 'vitest';
import { getDailySeed, getDailyWeather, getUtcDate, DAILY_WEATHER } from './weather.js';

describe('getUtcDate', () => {
  it('formats as a bare UTC date', () => {
    expect(getUtcDate(new Date('2026-12-02T23:59:59Z'))).toBe('2026-12-02');
    expect(getUtcDate(new Date('2026-12-03T00:00:00Z'))).toBe('2026-12-03');
  });

  it('rolls over at UTC midnight, not local midnight', () => {
    // 2026-12-02T20:00 in UTC+8 is still 2026-12-02 in UTC.
    const localEvening = new Date('2026-12-02T20:00:00+08:00');
    expect(getUtcDate(localEvening)).toBe('2026-12-02');

    // 2026-12-03T07:00 in UTC+8 is 2026-12-02T23:00 in UTC: local date and UTC
    // date disagree, and the board must follow UTC.
    const localMorning = new Date('2026-12-03T07:00:00+08:00');
    expect(getUtcDate(localMorning)).toBe('2026-12-02');
  });
});

describe('getDailySeed', () => {
  it('is derived from the date so everyone plays the same course', () => {
    expect(getDailySeed('2026-12-02')).toBe('daily-2026-12-02');
  });
});

describe('getDailyWeather', () => {
  it('is deterministic for a seed', () => {
    const seed = getDailySeed('2026-12-02');
    expect(getDailyWeather(seed)).toBe(getDailyWeather(seed));
  });

  it('always returns one of the published forecasts', () => {
    for (let day = 1; day <= 28; day += 1) {
      const date = `2026-02-${String(day).padStart(2, '0')}`;
      const weather = getDailyWeather(getDailySeed(date));
      expect(DAILY_WEATHER).toContain(weather);
    }
  });

  it('varies across days', () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 30; day += 1) {
      const date = `2026-12-${String(day).padStart(2, '0')}`;
      seen.add(getDailyWeather(getDailySeed(date)));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
