/**
 * The race engine lives in the shared `@bq-or-bust/engine` package so the
 * client and the server replay with the exact same code. This file only
 * re-exports it, keeping every existing import path working.
 */
export * from '@bq-or-bust/engine';

export { DEFAULT_TARGET_TIME_SEC, MILE_MILESTONES, TOTAL_MILES } from '@bq-or-bust/engine';
export type { RaceSession, CreateRaceOptions } from '@bq-or-bust/engine';
