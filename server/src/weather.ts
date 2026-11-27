import seedrandom from 'seedrandom';

export const DAILY_WEATHER = [
  '54°F, Tailwind (Ideal)',
  '48°F, Light Drizzle (Character Building)',
  '62°F, Overcast (Suspiciously Perfect)',
  '85°F, 92% Humidity (Hell)',
  '39°F, Headwind (Why)',
  '70°F, Sunny (UV Betrayal)',
  '58°F, Crosswind (Chaotic)',
  '45°F, Heavy Rain (Aquatic Marathon)',
] as const;

export function getUtcDate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getDailySeed(date: string): string {
  return `daily-${date}`;
}

/**
 * Mirrors the client fallback so an offline client and the server agree on
 * today's weather for the same daily seed.
 */
export function getDailyWeather(seed: string): string {
  const prng = seedrandom(`weather:${seed}`);
  return DAILY_WEATHER[Math.floor(prng() * DAILY_WEATHER.length)];
}
