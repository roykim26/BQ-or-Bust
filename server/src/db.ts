import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export type RunMode = 'standard' | 'daily';
export type RunStatus = 'BQ_QUALIFIED' | 'FINISHED' | 'DNF';

export interface RunRecord {
  id: string;
  seed: string;
  mode: RunMode;
  dailyDate: string | null;
  nickname: string;
  archetypeId: string;
  shoe: string;
  status: RunStatus;
  distanceMiles: number;
  finishTimeSec: number;
  hype: number;
  garminStatus: string;
  epitaph: string;
  createdAt?: string;
}

export interface NewRunRecord extends Omit<RunRecord, 'createdAt'> {}

interface RunRow {
  id: string;
  seed: string;
  mode: RunMode;
  daily_date: string | null;
  nickname: string;
  archetype_id: string;
  shoe: string;
  status: RunStatus;
  distance_miles: number;
  finish_time_sec: number;
  hype: number;
  garmin_status: string;
  epitaph: string;
  created_at: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  seed TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('standard', 'daily')),
  daily_date TEXT,
  nickname TEXT NOT NULL,
  archetype_id TEXT NOT NULL,
  shoe TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('BQ_QUALIFIED', 'FINISHED', 'DNF')),
  distance_miles REAL NOT NULL,
  finish_time_sec INTEGER NOT NULL,
  hype INTEGER NOT NULL,
  garmin_status TEXT NOT NULL,
  epitaph TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_daily_board
  ON runs(mode, daily_date, distance_miles DESC, finish_time_sec ASC);
`;

export function resolveDbPath(): string {
  const configured = process.env.DB_PATH?.trim();
  return configured || resolve(process.cwd(), 'data', 'bqorbust.db');
}

const dbPath = resolveDbPath();
mkdirSync(dirname(dbPath), { recursive: true });

const database = new Database(dbPath);
database.pragma('journal_mode = WAL');
database.exec(SCHEMA);

const insertStatement = database.prepare(`
  INSERT INTO runs (
    id, seed, mode, daily_date, nickname, archetype_id, shoe,
    status, distance_miles, finish_time_sec, hype, garmin_status, epitaph
  ) VALUES (
    @id, @seed, @mode, @dailyDate, @nickname, @archetypeId, @shoe,
    @status, @distanceMiles, @finishTimeSec, @hype, @garminStatus, @epitaph
  )
`);

const selectByIdStatement = database.prepare('SELECT * FROM runs WHERE id = ?');

const selectDailyBoardStatement = database.prepare(`
  SELECT * FROM runs
  WHERE mode = 'daily' AND daily_date = ?
  ORDER BY distance_miles DESC, finish_time_sec ASC
  LIMIT ?
`);

const selectDailyRankStatement = database.prepare(`
  SELECT COUNT(*) AS better FROM runs
  WHERE mode = 'daily' AND daily_date = ?
    AND (distance_miles > ? OR (distance_miles = ? AND finish_time_sec < ?))
`);

function mapRow(row: RunRow): RunRecord {
  return {
    id: row.id,
    seed: row.seed,
    mode: row.mode,
    dailyDate: row.daily_date,
    nickname: row.nickname,
    archetypeId: row.archetype_id,
    shoe: row.shoe,
    status: row.status,
    distanceMiles: row.distance_miles,
    finishTimeSec: row.finish_time_sec,
    hype: row.hype,
    garminStatus: row.garmin_status,
    epitaph: row.epitaph,
    createdAt: row.created_at,
  };
}

export function insertRun(record: NewRunRecord): void {
  insertStatement.run(record);
}

export function getRun(id: string): RunRecord | null {
  const row = selectByIdStatement.get(id) as RunRow | undefined;
  return row ? mapRow(row) : null;
}

export function getDailyBoard(date: string, limit = 20): RunRecord[] {
  const rows = selectDailyBoardStatement.all(date, limit) as RunRow[];
  return rows.map(mapRow);
}

export function getDailyRank(date: string, distanceMiles: number, finishTimeSec: number): number {
  const row = selectDailyRankStatement.get(date, distanceMiles, distanceMiles, finishTimeSec) as
    | { better: number }
    | undefined;
  return (row?.better ?? 0) + 1;
}

/**
 * Removes rows by id (or by nickname when the id is unknown) and reports what
 * was actually deleted. Used by `npm run db:purge` to clean up operator test
 * rows that currently sit on the public daily board.
 */
export function purgeRuns(filter: { ids?: readonly string[]; nicknames?: readonly string[] }): {
  deleted: string[];
  total: number;
} {
  const ids = filter.ids ?? [];
  const nicknames = filter.nicknames ?? [];
  const targets = new Map<string, string>();

  for (const id of ids) {
    const row = selectByIdStatement.get(id) as RunRow | undefined;
    if (row) targets.set(row.id, row.nickname);
  }

  if (nicknames.length > 0) {
    const placeholders = nicknames.map(() => '?').join(', ');
    const rows = database
      .prepare(`SELECT id, nickname FROM runs WHERE nickname IN (${placeholders})`)
      .all(...nicknames) as Array<{ id: string; nickname: string }>;
    for (const row of rows) targets.set(row.id, row.nickname);
  }

  const deleteStatement = database.prepare('DELETE FROM runs WHERE id = ?');
  let deleted = 0;
  const removed: string[] = [];

  const run = database.transaction(() => {
    for (const id of targets.keys()) {
      deleted += deleteStatement.run(id).changes;
      removed.push(id);
    }
  });
  run();

  return { deleted: removed, total: deleted };
}

export function listRunHandles(): Array<{ id: string; nickname: string }> {
  return database.prepare('SELECT id, nickname FROM runs').all() as Array<{
    id: string;
    nickname: string;
  }>;
}

export function countRuns(): number {
  const row = database.prepare('SELECT COUNT(*) AS c FROM runs').get() as { c: number };
  return row.c;
}

export function closeDb(): void {
  database.close();
}
