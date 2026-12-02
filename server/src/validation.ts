import {
  ARCHETYPES,
  MAX_REPLAY_ACTIONS,
  replayRun,
  type EffortLevel,
  type RunAction,
  type SegmentPerformance,
} from '@bq-or-bust/engine';
import type { NewRunRecord, RunMode } from './db.js';
import { getUtcDate } from './weather.js';

const MODES: readonly RunMode[] = ['standard', 'daily'];
const GARMIN_STATUSES = ['UNPRODUCTIVE', 'STRAINED', 'RECOVERY', 'PEAKING'] as const;
const EFFORTS = ['zone2', 'steady', 'send_it'] as const;
const GARMIN_MAX_LENGTH = 30;
const EPITAPH_MAX_LENGTH = 200;
const DEFAULT_TARGET_TIME_SEC = 16200;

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

/** Clamps every counter; the engine also clamps, this is defence in depth. */
function readPerformance(value: Record<string, unknown>): SegmentPerformance {
  const num = (key: string) => {
    const parsed = readNumber(value[key]);
    return parsed === null ? 0 : Math.min(20, Math.max(0, Math.floor(parsed)));
  };

  return {
    hits: num('hits'),
    staminaHits: num('staminaHits'),
    waterPickups: num('waterPickups'),
    gelPickups: num('gelPickups'),
    photoPosed: value.photoPosed === true,
    portaEntered: value.portaEntered === true,
  };
}

/**
 * Turns the untrusted action list into engine input. Every field is clamped or
 * whitelisted: a forged action can only ever replay to the same race the seed
 * produces, never to a faster one.
 */
export function readActions(value: unknown): { ok: true; value: RunAction[] } | { ok: false; error: string } {
  if (!Array.isArray(value)) {
    return { ok: false, error: 'actions must be an array.' };
  }
  if (value.length === 0) {
    return { ok: false, error: 'actions must not be empty.' };
  }
  if (value.length > MAX_REPLAY_ACTIONS) {
    return { ok: false, error: `actions must contain at most ${MAX_REPLAY_ACTIONS} entries.` };
  }

  const actions: RunAction[] = [];

  for (let index = 0; index < value.length; index += 1) {
    const raw = value[index];
    if (!isRecord(raw)) {
      return { ok: false, error: `actions[${index}] must be an object.` };
    }

    const kind = raw.kind;
    if (kind === 'segment') {
      const effort = raw.effort;
      if (typeof effort !== 'string' || !EFFORTS.includes(effort as (typeof EFFORTS)[number])) {
        return { ok: false, error: `actions[${index}].effort must be zone2, steady, or send_it.` };
      }

      const level = effort as EffortLevel;

      if (raw.performance === null || raw.performance === undefined) {
        actions.push({ kind: 'segment', effort: level, performance: null });
        continue;
      }

      if (!isRecord(raw.performance)) {
        return { ok: false, error: `actions[${index}].performance must be an object or null.` };
      }

      actions.push({
        kind: 'segment',
        effort: level,
        performance: readPerformance(raw.performance),
      });
      continue;
    }

    if (kind === 'choice') {
      const choiceIndex = readNumber(raw.index);
      if (choiceIndex === null || choiceIndex < 0) {
        return { ok: false, error: `actions[${index}].index must be a non-negative integer.` };
      }
      actions.push({ kind: 'choice', index: Math.floor(choiceIndex) });
      continue;
    }

    if (kind === 'revive' || kind === 'decline') {
      actions.push({ kind });
      continue;
    }

    return { ok: false, error: `actions[${index}].kind must be segment, choice, revive, or decline.` };
  }

  return { ok: true, value: actions };
}

/**
 * The client sends a seed and what the player did, nothing else. The server
 * re-runs the race with the shared engine and stores the result it derived.
 */
export function validateRunPayload(body: unknown): ValidationResult {
  if (!isRecord(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const mode = body.mode;
  if (typeof mode !== 'string' || !MODES.includes(mode as RunMode)) {
    return { ok: false, error: 'mode must be "standard" or "daily".' };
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
  if (!ARCHETYPES.some((archetype) => archetype.id === archetypeId)) {
    return { ok: false, error: `archetype_id "${archetypeId}" is not a known archetype.` };
  }

  const targetRaw = readNumber(body.target_time_sec ?? body.targetTimeSec);
  const targetTimeSec = targetRaw === null ? DEFAULT_TARGET_TIME_SEC : Math.round(targetRaw);
  if (targetTimeSec < 3600 || targetTimeSec > 32400) {
    return { ok: false, error: 'target_time_sec must be between 3600 and 32400.' };
  }

  const actions = readActions(body.actions);
  if (!actions.ok) {
    return { ok: false, error: actions.error };
  }

  const replay = replayRun({
    seed,
    archetypeId,
    mode: mode as RunMode,
    targetTimeSec,
    actions: actions.value,
  });

  if (!replay.ok) {
    return { ok: false, error: `Run could not be verified: ${replay.error}` };
  }

  const garminStatus = GARMIN_STATUSES.includes(
    replay.result.garminStatus as (typeof GARMIN_STATUSES)[number],
  )
    ? replay.result.garminStatus
    : 'UNPRODUCTIVE';

  return {
    ok: true,
    value: {
      seed,
      mode: mode as RunMode,
      dailyDate: mode === 'daily' ? getUtcDate() : null,
      nickname,
      archetypeId,
      shoe: sanitizeText(replay.result.shoe, 60) || 'Mystery Shoes',
      status: replay.result.status,
      distanceMiles: roundTo2(replay.result.distanceMiles),
      finishTimeSec: Math.round(replay.result.finishTimeSec),
      hype: Math.round(replay.result.hype),
      garminStatus: sanitizeText(garminStatus, GARMIN_MAX_LENGTH) || 'UNPRODUCTIVE',
      epitaph: sanitizeText(replay.result.epitaph, EPITAPH_MAX_LENGTH) || 'No thoughts. Just miles.',
    },
  };
}