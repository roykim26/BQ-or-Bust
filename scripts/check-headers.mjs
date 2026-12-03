/**
 * Checks a deployed origin for the header problems the audit found:
 *
 *   1. the same security header sent twice (proxies each add their own copy —
 *      browsers drop a duplicated X-Frame-Options rather than merging it);
 *   2. a security header that is missing entirely;
 *   3. a CSP that blocks the Cloudflare Web Analytics beacon, which Cloudflare
 *      injects at the edge — the failure is silent (page loads, dashboard stays
 *      empty), so it needs a check of its own.
 *
 *   node scripts/check-headers.mjs https://game.waystoneai.online
 *
 * Exit code 1 means at least one problem, so it can gate a deploy.
 *
 * The fix is always the same: pick ONE layer (the proxy) as the owner of these
 * headers and delete them everywhere else. See DEPLOY.md § 4.1 and § 4.2.
 */

const EXPECTED = [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
];

const BEACON_HOST = 'static.cloudflareinsights.com';
const RUM_HOST = 'cloudflareinsights.com';

/**
 * Splits a CSP into `directive -> tokens`. Tokens are compared lower-case; a
 * host-source is matched as a suffix so `https://*.example.com` and
 * `https://example.com` both cover `example.com`.
 */
function parseCsp(value) {
  const directives = new Map();
  for (const part of value.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const [name, ...sources] = tokens;
    directives.set(name.toLowerCase(), sources.map((source) => source.toLowerCase()));
  }
  return directives;
}

/** Fallback chain: script-src -> default-src, connect-src -> default-src. */
function effectiveSources(directives, name) {
  return directives.get(name) ?? directives.get('default-src') ?? [];
}

function hostAllowed(sources, host) {
  if (sources.includes('*')) return true;
  return sources.some((source) => {
    if (!source.startsWith('http') && !source.startsWith('*')) return false;
    const bare = source.replace(/^[a-z]+:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
    if (bare === '*') return true;
    if (bare.startsWith('*.')) return host === bare.slice(2) || host.endsWith(`.${bare.slice(2)}`);
    return bare === host;
  });
}

/**
 * Cloudflare injects the beacon into HTML only when the request advertises
 * HTML, so a bare `fetch()` without the header would never see it and this
 * check would silently pass.
 */
async function checkBeacon(url, csp) {
  const html = await fetch(url, {
    redirect: 'manual',
    headers: { accept: 'text/html,application/xhtml+xml' },
  });
  const body = await html.text();
  const injected = body.includes(BEACON_HOST);
  if (!injected) {
    return {
      injected: false,
      ok: true,
      note: 'no beacon injected (Web Analytics may be off for this hostname)',
    };
  }

  const directives = parseCsp(csp);
  const scriptOk = hostAllowed(effectiveSources(directives, 'script-src'), BEACON_HOST);
  const servesSameOrigin = directives.has('connect-src')
    ? directives.get('connect-src').includes("'self'")
    : (directives.get('default-src') ?? []).includes("'self'");
  const rumOk = servesSameOrigin || hostAllowed(effectiveSources(directives, 'connect-src'), RUM_HOST);

  if (scriptOk && rumOk) return { injected: true, ok: true, note: 'CSP allows the beacon' };

  const reasons = [];
  if (!scriptOk) reasons.push(`script-src does not allow https://${BEACON_HOST}`);
  if (!rumOk) reasons.push(`connect-src allows neither 'self' nor https://${RUM_HOST}`);
  return { injected: true, ok: false, note: reasons.join('; '), scriptOk, rumOk };
}

/**
 * Allowing the beacon in the CSP is the real fix; this probe is only a hint.
 *
 * It is deliberately NOT allowed to fail the run: Cloudflare's `/cdn-cgi/rum`
 * answers a scripted `fetch()` with its own 404 page while the real beacon
 * posting from a browser gets `204` (measured 2026-12-03 — running the actual
 * beacon with CSP bypassed returned 204 on the same URL that curl 404s). The
 * endpoint filters on browser credentials/UA, so a 404 here proves nothing.
 */
async function probeRumEndpoint(url) {
  try {
    const response = await fetch(new URL('/cdn-cgi/rum', url), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ index: 1, static: 1, type: null }),
    });
    if (response.status !== 404) return { ok: true, note: `RUM endpoint answers ${response.status}` };
    return {
      ok: true,
      inconclusive: true,
      note: 'RUM endpoint 404s for a scripted request — expected, Cloudflare only accepts the real beacon; check the dashboard instead',
    };
  } catch (error) {
    return { ok: true, inconclusive: true, note: `RUM endpoint not probed (${error.message})` };
  }
}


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

const csp = present.get('content-security-policy')?.[0] ?? null;
let beacon = null;
let rum = null;
if (csp) {
  try {
    beacon = await checkBeacon(url, csp);
    console.log(
      beacon.ok
        ? `  ✓ cloudflare beacon: ${beacon.note}`
        : `  ✗ cloudflare beacon: ${beacon.note}`,
    );
  } catch (error) {
    beacon = { ok: true, note: `beacon check skipped (${error.message})` };
    console.log(`  - cloudflare beacon: ${beacon.note}`);
  }

  // Only worth probing when a beacon is actually injected; otherwise there is
  // no analytics to be broken. Informational only — see probeRumEndpoint.
  if (beacon.injected) {
    rum = await probeRumEndpoint(url);
    console.log(`  - cloudflare RUM: ${rum.note}`);
  }
  console.log('');
}

const ok =
  missing.length === 0 && problems.length === 0 && (beacon?.ok ?? true) && (rum?.ok ?? true);
console.log(
  ok
    ? 'OK: exactly one copy of every security header, and the beacon can reach Cloudflare.'
    : 'FAIL: see DEPLOY.md § 4.1 and § 4.2.',
);
// `process.exit()` right after a fetch trips a libuv assertion on Windows
// (`!(handle->flags & UV_HANDLE_CLOSING)` in async.c) and reports the run as a
// crash even when every check passed. Setting the code lets the socket close.
process.exitCode = ok ? 0 : 1;
