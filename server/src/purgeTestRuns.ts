import { countRuns, listRunHandles, purgeRuns } from './db.js';
import { closeDb } from './db.js';

/**
 * One-shot operator tool: remove rows that were clearly created by testing or
 * by the audit's forged-submission probe, so they stop occupying the public
 * daily board.
 *
 *   npm run db:purge                 # dry run, prints what would go
 *   npm run db:purge -- --apply      # actually delete
 *   npm run db:purge -- --id abc123  # delete specific ids
 *   npm run db:purge -- --nickname AuditRunner --apply
 */

// Ids the 2026-12-02 audit left in the production database: one forged #1 row
// plus three spam submissions.
const AUDIT_ROW_IDS = ['H_avjhQ_', 'TpjZNkat', 'FnqfZbfJ', 'Md2iZq_z'];

// The auditor's own genuine run. It is not forged, so it is only removed when
// the operator explicitly asks (--include-owner-runs).
const AUDIT_OWNER_RUN_IDS = ['TGkVhgWm'];

// Handles that only show up in forged probes or operator smoke tests.
const TEST_NICKNAME_PATTERN = /^(audit|test|smoke|probe|debug)/i;

const args = process.argv.slice(2);
const apply = args.includes('--apply');

function readList(flag: string): string[] {
  const values: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === flag && args[index + 1]) values.push(args[index + 1] as string);
  }
  return values;
}

const explicitIds = readList('--id');
const explicitNicknames = readList('--nickname');

const ids = explicitIds.length > 0 ? explicitIds : AUDIT_ROW_IDS;
const includeOwnerRuns = args.includes('--include-owner-runs');

// Nicknames matching the test pattern are always collected, on top of the
// explicit ids, because forged rows rarely reuse the same id twice.
const patternNicknames = listRunHandles()
  .map((row) => row.nickname)
  .filter((nickname) => TEST_NICKNAME_PATTERN.test(nickname));

const nicknames = [...new Set([...explicitNicknames, ...patternNicknames])];

console.log(`Rows before: ${countRuns()}`);
console.log(`Target ids: ${ids.join(', ') || '(none)'}`);
console.log(`Target nicknames: ${nicknames.join(', ') || '(none)'}`);
if (!includeOwnerRuns && explicitIds.length === 0) {
  console.log(`Kept (operator's real run, pass --include-owner-runs to remove): ${AUDIT_OWNER_RUN_IDS.join(', ')}`);
}

if (!apply) {
  console.log('\nDry run. Re-run with --apply to delete.');
  closeDb();
  process.exit(0);
}

const result = purgeRuns({
  ids: includeOwnerRuns && explicitIds.length === 0 ? [...ids, ...AUDIT_OWNER_RUN_IDS] : ids,
  nicknames,
});
console.log(`\nDeleted ${result.total} row(s): ${result.deleted.join(', ') || '(none)'}`);
console.log(`Rows after: ${countRuns()}`);
closeDb();
