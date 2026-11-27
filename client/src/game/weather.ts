import { createSeededRng } from '../engine/rng';
import type { RegionPalette } from './world';

export type WeatherKind = 'clear' | 'overcast' | 'rain' | 'heat' | 'dusk';

export const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'CLEAR',
  overcast: 'OVERCAST',
  rain: 'RAIN',
  heat: 'HEAT',
  dusk: 'DUSK',
};

const DAILY_RULES: Array<{ pattern: RegExp; weather: WeatherKind }> = [
  { pattern: /rain|drizzle|storm|showers/i, weather: 'rain' },
  { pattern: /85|92%|heat|hell|humid/i, weather: 'heat' },
  { pattern: /overcast|crosswind|cloud|fog/i, weather: 'overcast' },
  { pattern: /sunny|tailwind|clear|ideal/i, weather: 'clear' },
];

/**
 * Maps a daily weather string from the API to a presentation-only weather
 * kind. Unknown strings fall back to a clear morning.
 */
export function weatherFromDaily(text: string): WeatherKind {
  for (const rule of DAILY_RULES) {
    if (rule.pattern.test(text)) return rule.weather;
  }
  return 'clear';
}

/**
 * Standard runs derive their weather from the `sky` RNG stream so the same
 * seed always looks the same without touching game-affecting RNG.
 */
export function weatherFromSeed(seed: string): WeatherKind {
  const roll = createSeededRng(`sky:${seed}`).next();
  if (roll < 0.42) return 'clear';
  if (roll < 0.62) return 'overcast';
  if (roll < 0.78) return 'rain';
  if (roll < 0.9) return 'heat';
  return 'dusk';
}

/**
 * Weather only tints the presentation layer. Region identity (ground,
 * buildings, crowd) stays intact so landmarks remain readable.
 */
export function applyWeatherToPalette(
  palette: RegionPalette,
  weather: WeatherKind,
): RegionPalette {
  switch (weather) {
    case 'overcast':
      return { ...palette, sky: '#a9b6c2', fog: '#cbd4da', sun: '#e6ebf0' };
    case 'rain':
      return { ...palette, sky: '#6c8093', fog: '#98a6b2', sun: '#cdd8e2' };
    case 'heat':
      return { ...palette, sky: '#dcb98f', fog: '#ead8c0', sun: '#ffd29c' };
    case 'dusk':
      return { ...palette, sky: '#786aa1', fog: '#bfa8b7', sun: '#ffc19a' };
    default:
      return palette;
  }
}
