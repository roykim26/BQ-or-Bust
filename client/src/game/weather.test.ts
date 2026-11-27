import { describe, expect, it } from 'vitest';
import { REGIONS } from './world';
import { applyWeatherToPalette, weatherFromDaily, weatherFromSeed } from './weather';

describe('weather', () => {
  it('maps daily weather strings to presentation kinds', () => {
    expect(weatherFromDaily('54°F, Tailwind (Ideal)')).toBe('clear');
    expect(weatherFromDaily('48°F, Light Drizzle (Character Building)')).toBe('rain');
    expect(weatherFromDaily('45°F, Heavy Rain (Aquatic Marathon)')).toBe('rain');
    expect(weatherFromDaily('85°F, 92% Humidity (Hell)')).toBe('heat');
    expect(weatherFromDaily('62°F, Overcast (Suspiciously Perfect)')).toBe('overcast');
    expect(weatherFromDaily('58°F, Crosswind (Chaotic)')).toBe('overcast');
    expect(weatherFromDaily('70°F, Sunny (UV Betrayal)')).toBe('clear');
    expect(weatherFromDaily('unknown forecast')).toBe('clear');
  });

  it('derives the same weather for the same seed', () => {
    for (const seed of ['alpha', 'bravo', 'daily-2026-11-27']) {
      expect(weatherFromSeed(seed)).toBe(weatherFromSeed(seed));
    }
  });

  it('covers all five weather kinds across seeds', () => {
    const seen = new Set<string>();
    for (let index = 0; index < 80; index += 1) {
      seen.add(weatherFromSeed(`seed-${index}`));
    }
    expect(seen.size).toBe(5);
  });

  it('keeps region identity while tinting the sky', () => {
    const base = REGIONS[2];
    const rain = applyWeatherToPalette(base, 'rain');
    expect(rain.id).toBe(base.id);
    expect(rain.ground).toBe(base.ground);
    expect(rain.buildings).toBe(base.buildings);
    expect(rain.sky).not.toBe(base.sky);
  });

  it('leaves the palette untouched for clear weather', () => {
    const base = REGIONS[3];
    expect(applyWeatherToPalette(base, 'clear')).toBe(base);
  });
});
