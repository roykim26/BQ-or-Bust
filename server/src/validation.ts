import type { NewRunRecord, RunMode, RunStatus } from './db.js';
import { getUtcDate } from './weather.js';

const MODES: readonly RunMode[] = ['standard', 'daily'];
const STATUSES: readonly RunStatus[] = ['BQ_QUALIFIED', 'FINISHED', 'DNF'];
const MAX_DISTANCE = 26.2;
const MIN_MARATHON_TIME_SEC = 7000;
const GARMIN_MAX_LENGTH = 30;
const EPITAPH_MAX_LENGTH = 200;

export type ValidationResult =
  | { ok: true; value: Omit<NewRunRecord, 'id'> }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Strips control characters and angle brackets, collapses whitespace, and
 * truncates. Output is additionally HTML-escaped when rendered into OG tags.
 */
export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function readNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function validateRunPayload(body: unknown): ValidationResult {
  if (!isRecord(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const mode = body.mode;
  if (typeof mode !== 'string' || !MODES.includes(mode as RunMode)) {
    return { ok: false, error: 'mode must be "standard" or "daily".' };
  }

  const status = body.status;
  if (typeof status !== 'string' || !STATUSES.includes(status as RunStatus)) {
    return {
      ok: false,
      error: 'status must be BQ_QUALIFIED, FINISHED, or DNF.',
    };
  }

  const seed = sanitizeText(body.seed, 64);
  if (!seed) {
    return { ok: false, error: 'seed is required.' };
  }

  const nickname = sanitizeText(body.nickname, 20);
  if (!nickname) {
    return { ok: false, error: 'nickname is required.' };
  }

  const archetypeId = sanitizeText(body.archetype_id ?? body.archetypeId, 40);
  if (!archetypeId) {
    return { ok: false, error: 'archetype_id is required.' };
  }

  const shoe = sanitizeText(body.shoe, 60);
  if (!shoe) {
    return { ok: false, error: 'shoe is required.' };
  }

  const distance = readNumber(body.distance_miles ?? body.distanceMiles);
  if (distance === null || distance < 0 || distance > MAX_DISTANCE + 0.001) {
    return { ok: false, error: `distance_miles must be between 0 and ${MAX_DISTANCE}.` };
  }

  const finishTime = readNumber(body.finish_time_sec ?? body.finishTimeSec);
  if (finishTime === null || finishTime < 0 || !Number.isFinite(finishTime)) {
    return { ok: false, error: 'finish_time_sec must be a non-negative number.' };
  }

  const roundedDistance = roundTo2(distance);
  const roundedFinishTime = Math.round(finishTime);
  if (roundedDistance >= MAX_DISTANCE && roundedFinishTime < MIN_MARATHON_TIME_SEC) {
    return {
      ok: false,
      error: `A full marathon faster than ${MIN_MARATHON_TIME_SEC} seconds is not physically plausible.`,
    };
  }

  const hype = readNumber(body.hype);
  const garminStatus = sanitizeText(body.garmin_status ?? body.garminStatus, GARMIN_MAX_LENGTH);
  const epitaph = sanitizeText(body.epitaph, EPITAPH_MAX_LENGTH);

  return {
    ok: true,
    value: {
      seed,
      mode: mode as RunMode,
      dailyDate: mode === 'daily' ? getUtcDate() : null,
      nickname,
      archetypeId,
      shoe,
      status: status as RunStatus,
      distanceMiles: roundedDistance,
      finishTimeSec: roundedFinishTime,
      hype: hype === null ? 0 : Math.round(hype),
      garminStatus: garminStatus || 'UNPRODUCTIVE',
      epitaph: epitaph || 'No thoughts. Just miles.',
    },
  };
}
