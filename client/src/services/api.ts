import { createSeededRng } from '../engine/rng';
import type { GameMode, GarminStatus, RunAction, RunStatus } from '../types/game';

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 2500;

const DAILY_WEATHER = [
  '54°F, Tailwind (Ideal)',
  '48°F, Light Drizzle (Character Building)',
  '62°F, Overcast (Suspiciously Perfect)',
  '85°F, 92% Humidity (Hell)',
  '39°F, Headwind (Why)',
  '70°F, Sunny (UV Betrayal)',
  '58°F, Crosswind (Chaotic)',
  '45°F, Heavy Rain (Aquatic Marathon)',
];

export type DailyRunStatus = Extract<RunStatus, 'BQ_QUALIFIED' | 'FINISHED' | 'DNF'>;

export interface DailyRun {
  id: string;
  nickname: string;
  status: DailyRunStatus;
  distanceMiles: number;
  finishTimeSec: number;
  garminStatus: GarminStatus;
  archetypeId: string;
  createdAt?: string;
  /** True for the seeded "pacer ghosts" that keep a cold-start board from being empty. */
  ghost?: boolean;
}

export interface DailyInfo {
  date: string;
  seed: string;
  weather: string;
  runs: DailyRun[];
  offline: boolean;
}

/**
 * What the client is allowed to state about a run. Result fields are absent on
 * purpose: the server replays the actions and derives them itself.
 */
export interface SubmitRunInput {
  seed: string;
  mode: GameMode;
  nickname: string;
  archetypeId: string;
  targetTimeSec: number;
  actions: readonly RunAction[];
}

export interface SubmittedRun {
  id: string;
  sharePath: string;
  rank: number | null;
}

export function getUtcDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getDailySeed(date = getUtcDate()): string {
  return `daily-${date}`;
}

export function getDailyWeather(seed: string): string {
  const rng = createSeededRng(`weather:${seed}`);
  return rng.pick(DAILY_WEATHER);
}

export function getFallbackDaily(date = getUtcDate()): DailyInfo {
  const seed = getDailySeed(date);
  return {
    date,
    seed,
    weather: getDailyWeather(seed),
    runs: [],
    offline: true,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function mapRun(raw: Record<string, unknown>): DailyRun {
  const status = readString(raw.status, 'FINISHED');
  const garmin = readString(raw.garminStatus ?? raw.garmin_status, 'UNPRODUCTIVE');

  return {
    id: readString(raw.id, ''),
    nickname: readString(raw.nickname, 'Anonymous Runner'),
    status:
      status === 'BQ_QUALIFIED' || status === 'DNF'
        ? status
        : 'FINISHED',
    distanceMiles: readNumber(raw.distanceMiles ?? raw.distance_miles, 0),
    finishTimeSec: readNumber(raw.finishTimeSec ?? raw.finish_time_sec, 0),
    garminStatus:
      garmin === 'STRAINED' || garmin === 'RECOVERY' || garmin === 'PEAKING'
        ? garmin
        : 'UNPRODUCTIVE',
    archetypeId: readString(raw.archetypeId ?? raw.archetype_id, ''),
    createdAt:
      typeof raw.createdAt === 'string'
        ? raw.createdAt
        : typeof raw.created_at === 'string'
          ? raw.created_at
          : undefined,
    ghost: raw.ghost === true,
  };
}

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getDaily(): Promise<DailyInfo> {
  const fallback = getFallbackDaily();

  try {
    const raw = await fetchJson<Record<string, unknown>>('/api/daily');
    const rawRuns = Array.isArray(raw.runs) ? raw.runs : [];

    return {
      date: readString(raw.date, fallback.date),
      seed: readString(raw.seed, fallback.seed),
      weather: readString(raw.weather, fallback.weather),
      runs: rawRuns.filter(isRecord).map(mapRun),
      offline: false,
    };
  } catch {
    return fallback;
  }
}

export async function submitRun(input: SubmitRunInput): Promise<SubmittedRun | null> {
  const dailyDate =
    input.mode === 'daily'
      ? input.seed.startsWith('daily-')
        ? input.seed.slice('daily-'.length)
        : getUtcDate()
      : null;

  try {
    const raw = await fetchJson<Record<string, unknown>>('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seed: input.seed,
        mode: input.mode,
        daily_date: dailyDate,
        nickname: input.nickname.slice(0, 20),
        archetype_id: input.archetypeId,
        target_time_sec: Math.round(input.targetTimeSec),
        actions: input.actions,
      }),
    });

    const id = readString(raw.id, '');
    if (!id) return null;

    const rawRank = raw.rank;
    const rank = Number.isFinite(Number(rawRank)) ? Number(rawRank) : null;

    return {
      id,
      sharePath: readString(raw.sharePath ?? raw.share_path, `/r/${id}`),
      rank,
    };
  } catch {
    return null;
  }
}
