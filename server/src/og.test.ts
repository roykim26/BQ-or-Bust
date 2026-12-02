import { describe, expect, it } from 'vitest';
import { escapeHtml, renderSharedHtml, toSharedPayload } from './og.js';
import type { RunRecord } from './db.js';

const run: RunRecord = {
  id: 'abc12345',
  seed: 'daily-2026-12-02',
  mode: 'daily',
  dailyDate: '2026-12-02',
  nickname: 'FirstTimer',
  archetypeId: 'carbon-plate-bro',
  shoe: 'Alphafly 3',
  status: 'FINISHED',
  distanceMiles: 26.2,
  finishTimeSec: 10900,
  hype: 55,
  garminStatus: 'PEAKING',
  epitaph: 'Medal acquired.',
  createdAt: '2026-12-02 10:00:00',
};

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta name="description" content="generic site description" />
    <meta property="og:title" content="BQ or Bust" />
    <meta name="twitter:card" content="summary" />
    <title>BQ or Bust</title>
  </head>
  <body><div id="root"></div></body>
</html>`;

describe('escapeHtml', () => {
  it('escapes every character that can break out of an attribute', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;',
    );
  });

  it('leaves ordinary text alone', () => {
    expect(escapeHtml('Sub-3:00 or bust')).toBe('Sub-3:00 or bust');
  });
});

describe('renderSharedHtml', () => {
  it('injects the per-run og:image it was given', () => {
    const html = renderSharedHtml(
      TEMPLATE,
      run,
      'https://example.test/r/abc12345',
      'https://example.test/r/abc12345/og.png',
    );
    expect(html).toContain(
      '<meta property="og:image" content="https://example.test/r/abc12345/og.png" />',
    );
    expect(html).toContain('<meta name="twitter:image" content="https://example.test/r/abc12345/og.png" />');
  });

  it('replaces the template title and description with run-specific ones', () => {
    const html = renderSharedHtml(TEMPLATE, run, 'https://example.test/r/abc12345', 'https://example.test/og.png');
    expect(html).toContain('<title>FirstTimer ran 26.2 mi in 3:01:40 — Garmin: PEAKING — BQ or Bust</title>');
    expect(html).not.toContain('generic site description');
    expect(html).not.toContain('BQ or Bust — Marathon Survival Simulator');
  });

  it('mentions the DNF distance instead of a finish time', () => {
    const dnf: RunRecord = { ...run, status: 'DNF', distanceMiles: 22, finishTimeSec: 9460 };
    const html = renderSharedHtml(TEMPLATE, dnf, 'https://example.test/r/abc12345', 'https://example.test/og.png');
    expect(html).toContain('FirstTimer DNF&#39;d at Mile 22');
    expect(html).toContain('The marathon remains undefeated');
  });

  it('marks the page noindex: shared runs must not be indexed', () => {
    const html = renderSharedHtml(TEMPLATE, run, 'https://example.test/r/abc12345', 'https://example.test/og.png');
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
  });

  it('serialises the bootstrap payload so it cannot terminate the script tag', () => {
    const html = renderSharedHtml(
      TEMPLATE,
      { ...run, epitaph: '</script><script>alert(1)</script>' },
      'https://example.test/r/abc12345',
      'https://example.test/og.png',
    );
    const script = html.slice(html.indexOf('window.__SHARED_RUN__'));
    // The raw closing tag must not survive inside the inline script block.
    expect(script.slice(0, script.indexOf('</script>'))).not.toContain('</script>');
    expect(html).toContain('\\u003c/script\\u003e');
  });

  it('escapes quotes in a nickname so the og:title attribute stays intact', () => {
    const html = renderSharedHtml(
      TEMPLATE,
      { ...run, nickname: 'Dave "The Wall" B' },
      'https://example.test/r/abc12345',
      'https://example.test/og.png',
    );
    expect(html).toContain('Dave &quot;The Wall&quot; B');
    expect(html).not.toContain('content="Dave "The Wall" B');
  });
});

describe('toSharedPayload', () => {
  it('keeps the fields the client needs to render a shared run', () => {
    const payload = toSharedPayload(run);
    expect(payload).toMatchObject({
      id: 'abc12345',
      seed: 'daily-2026-12-02',
      nickname: 'FirstTimer',
      status: 'FINISHED',
      distanceMiles: 26.2,
      finishTimeSec: 10900,
    });
    expect(payload).not.toHaveProperty('dailyDate');
  });
});
