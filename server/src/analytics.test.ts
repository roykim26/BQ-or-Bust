import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// analytics.ts opens its SQLite file at import time, so point it at a temp dir
// before the dynamic import below runs.
const scratch = mkdtempSync(join(tmpdir(), 'bq-analytics-test-'));
process.env.ANALYTICS_DB_PATH = join(scratch, 'analytics.db');

const { closeAnalytics, hashIp, isBot, isRateLimited, validateTrackPayload } = await import(
  './analytics.js'
);

afterAll(() => {
  closeAnalytics();
  rmSync(scratch, { recursive: true, force: true });
});

describe('validateTrackPayload', () => {
  it('accepts a well-formed batch and normalises optional metadata', () => {
    const result = validateTrackPayload({
      vid: 'v-1',
      sid: 's-1',
      ref_host: 'news.example',
      device: 'mobile',
      events: [{ n: 'run_finished', ts: Date.now(), path: '/?x=1', props: { miles: 26.2 } }],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.events).toHaveLength(1);
    expect(result.value.events[0]?.path).toBe('/');
    expect(result.value.events[0]?.props).toBe('{"miles":26.2}');
    expect(result.value.meta.vid).toBe('v-1');
  });

  it('rejects a body with no events', () => {
    expect(validateTrackPayload({ events: [] }).ok).toBe(false);
    expect(validateTrackPayload({}).ok).toBe(false);
    expect(validateTrackPayload(null).ok).toBe(false);
  });

  it('rejects more than 20 events in one batch', () => {
    const events = Array.from({ length: 21 }, () => ({ n: 'page_view', path: '/' }));
    expect(validateTrackPayload({ events }).ok).toBe(false);
  });

  it('rejects event names that are not snake_case identifiers', () => {
    for (const name of ['Page_View', 'a', '1page', 'page view', 'page-view']) {
      expect(validateTrackPayload({ events: [{ n: name, path: '/' }] }).ok).toBe(false);
    }
  });

  it('drops a client timestamp that is more than a week off', () => {
    const result = validateTrackPayload({
      events: [{ n: 'page_view', path: '/', ts: Date.now() - 30 * 24 * 3600 * 1000 }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.events[0]?.clientTs).toBeNull();
  });

  it('drops oversized props instead of storing them', () => {
    const result = validateTrackPayload({
      events: [{ n: 'page_view', path: '/', props: { blob: 'x'.repeat(2000) } }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.events[0]?.props).toBeNull();
  });

  it('truncates metadata rather than trusting its length', () => {
    const result = validateTrackPayload({
      vid: 'v'.repeat(200),
      events: [{ n: 'page_view', path: '/' }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.meta.vid?.length).toBe(40);
  });
});

describe('isBot', () => {
  it('treats a missing user agent as a bot', () => {
    expect(isBot(undefined)).toBe(true);
  });

  it('catches the usual preview and crawler agents', () => {
    expect(isBot('facebookexternalhit/1.1')).toBe(true);
    expect(isBot('Twitterbot/1.0')).toBe(true);
    expect(isBot('curl/8.4.0')).toBe(true);
    expect(isBot('Googlebot/2.1')).toBe(true);
  });

  it('lets a real browser through', () => {
    expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36')).toBe(
      false,
    );
  });
});

describe('hashIp', () => {
  it('is stable within a day and salted', () => {
    const a = hashIp('203.0.113.9');
    const b = hashIp('203.0.113.9');
    expect(a).toBe(b);
    expect(a).not.toBe(hashIp('203.0.113.10'));
    expect(a).toHaveLength(32);
  });

  it('returns null when there is no address', () => {
    expect(hashIp(null)).toBeNull();
    expect(hashIp('')).toBeNull();
  });
});

describe('isRateLimited', () => {
  it('allows the limit and then blocks the next call', () => {
    const key = `test-key-${Math.random()}`;
    for (let i = 0; i < 3; i += 1) {
      expect(isRateLimited(key, 3)).toBe(false);
    }
    expect(isRateLimited(key, 3)).toBe(true);
  });

  it('keeps separate buckets per key', () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    expect(isRateLimited(a, 1)).toBe(false);
    expect(isRateLimited(b, 1)).toBe(false);
  });
});
