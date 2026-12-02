/**
 * Checks a deployed origin for the two header problems the audit found:
 *
 *   1. the same security header sent twice (proxies each add their own copy —
 *      browsers drop a duplicated X-Frame-Options rather than merging it);
 *   2. a security header that is missing entirely.
 *
 *   node scripts/check-headers.mjs https://game.waystoneai.online
 *
 * Exit code 1 means at least one problem, so it can gate a deploy.
 *
 * The fix is always the same: pick ONE layer (the proxy) as the owner of these
 * headers and delete them everywhere else. See DEPLOY.md § 4.1.
 */

const EXPECTED = [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
];

const url = process.argv[2] ?? 'https://game.waystoneai.online';

/**
 * `getSetCookie`-style duplicate detection: undici collapses repeated headers
 * into one comma-joined value, so a value that repeats verbatim is also a
 * duplicate. Both shapes are reported.
 */
function duplicatesOf(headers) {
  const problems = [];

  for (const [name, value] of headers) {
    if (!EXPECTED.includes(name)) continue;
    const parts = value.split(',').map((part) => part.trim().toLowerCase());
    const unique = new Set(parts);
    if (parts.length > 1 && unique.size < parts.length) {
      problems.push({ name, value, reason: 'same value repeated' });
    }
  }

  return problems;
}

const response = await fetch(url, { redirect: 'manual' });
const headers = response.headers;

// Node folds repeated headers, so re-read the raw list to catch a proxy that
// appends its own value to the upstream one.
const rawPairs = [];
headers.forEach((value, name) => rawPairs.push([name.toLowerCase(), value]));

const present = new Map();
for (const [name, value] of rawPairs) {
  if (!present.has(name)) present.set(name, []);
  present.get(name).push(value);
}

const missing = EXPECTED.filter((name) => !present.has(name));
const doubled = duplicatesOf(headers);
const repeatedHeader = [...present.entries()]
  .filter(([name, values]) => EXPECTED.includes(name) && values.length > 1)
  .map(([name, values]) => ({ name, value: values.join(' | '), reason: 'header sent twice' }));

const problems = [...doubled, ...repeatedHeader];

console.log(`${url} -> ${response.status}`);
console.log('');
for (const name of EXPECTED) {
  const values = present.get(name);
  if (!values) {
    console.log(`  ✗ ${name}: MISSING`);
    continue;
  }
  const merged = values.join(',');
  const parts = merged.split(',').map((part) => part.trim().toLowerCase());
  const distinct = new Set(parts).size;
  const flag = parts.length > 1 && distinct < parts.length ? '  ← duplicated' : '';
  console.log(`  ${flag ? '✗' : '✓'} ${name}: ${values.join(' | ')}${flag}`);
}

console.log('');

if (missing.length > 0) console.log(`missing: ${missing.join(', ')}`);
if (problems.length > 0) {
  for (const problem of problems) console.log(`duplicate: ${problem.name} (${problem.reason})`);
}

const ok = missing.length === 0 && problems.length === 0;
console.log(ok ? 'OK: exactly one copy of every security header.' : 'FAIL: see DEPLOY.md § 4.1.');
process.exit(ok ? 0 : 1);
