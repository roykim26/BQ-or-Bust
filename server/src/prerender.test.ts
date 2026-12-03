import { describe, expect, it } from 'vitest';
import { GLOSSARY_TERMS, glossarySlug } from '@bq-or-bust/engine';
import { renderLlmsTxt, renderSitemap, sitemapPaths, SITEMAP_DAILY_DAYS } from './seoFiles.js';
import { recentDailyDates } from './dailyPage.js';
import { prerenderInputFor, renderPrerenderedPage } from './prerender.js';

/**
 * The prerenderer is the only thing standing between "20 useful definitions" and
 * "20 pages a crawler sees as empty". These tests pin the contract the probes
 * check in a browser, so a regression fails in CI instead of in Search Console.
 */

const SHELL = `<!doctype html><html lang="en"><head><meta charset="UTF-8" />
<meta name="description" content="old description" />
<title>Old Title</title></head>
<body><div id="root"></div>
<script type="module" crossorigin src="/assets/index-abc123.js"></script></body></html>`;

function render(path: string): { html: string } {
  const input = prerenderInputFor(path);
  if (!input) throw new Error(`no prerender input for ${path}`);
  return { html: renderPrerenderedPage(SHELL, input, 'https://example.test') };
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('prerenderInputFor', () => {
  it('covers the five fixed pages', () => {
    for (const path of ['/', '/glossary', '/about', '/privacy', '/terms']) {
      expect(prerenderInputFor(path)).not.toBeNull();
    }
  });

  it('tolerates a trailing slash', () => {
    expect(prerenderInputFor('/glossary/')?.route).toBe('/glossary');
    expect(prerenderInputFor('/glossary/bonking/')?.route).toBe('/glossary/bonking');
  });

  it('returns null for paths the app has to render', () => {
    expect(prerenderInputFor('/r/abc12345')).toBeNull();
    expect(prerenderInputFor('/nope')).toBeNull();
  });

  it('returns null for an unknown glossary slug', () => {
    expect(prerenderInputFor('/glossary/not-a-term')).toBeNull();
  });

  it('links the home page to the daily archive', () => {
    // A generated page nobody links to is a page nobody crawls.
    const html = prerenderInputFor('/')?.bodyHtml ?? '';
    const dailyLinks = [...html.matchAll(/href="\/daily\/(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
    expect(dailyLinks.length).toBeGreaterThan(0);
    expect(dailyLinks).toContain(new Date().toISOString().slice(0, 10));
  });

  it('links the glossary index to every term', () => {
    const html = prerenderInputFor('/glossary')?.bodyHtml ?? '';
    for (const term of GLOSSARY_TERMS) {
      expect(html).toContain(`href="/glossary/${glossarySlug(term.term)}"`);
    }
  });

  it('gives every term its own canonical path', () => {
    const seen = new Set<string>();

    for (const term of GLOSSARY_TERMS) {
      const input = prerenderInputFor(`/glossary/${glossarySlug(term.term)}`);
      expect(input).not.toBeNull();
      expect(input?.canonicalPath).toBe(`/glossary/${glossarySlug(term.term)}`);
      seen.add(input?.canonicalPath ?? '');
    }

    expect(seen.size).toBe(GLOSSARY_TERMS.length);
  });

  it('gives every term a distinct, term-specific title', () => {
    const titles = new Set(
      GLOSSARY_TERMS.map((term) => prerenderInputFor(`/glossary/${glossarySlug(term.term)}`)?.title),
    );
    expect(titles.size).toBe(GLOSSARY_TERMS.length);
  });
});

describe('renderPrerenderedPage', () => {
  it('fills the mount point with readable text', () => {
    const { html } = render('/glossary');
    expect(html).not.toContain('<div id="root"></div>');
    expect(visibleText(html).split(/\s+/).length).toBeGreaterThan(800);
  });

  it('keeps the module script so the app still boots', () => {
    const { html } = render('/');
    expect(html).toContain('src="/assets/index-abc123.js"');
  });

  it('replaces rather than appends the description and title', () => {
    const { html } = render('/glossary');
    expect((html.match(/name="description"/g) ?? []).length).toBe(1);
    expect((html.match(/<title>/g) ?? []).length).toBe(1);
    expect(html).not.toContain('old description');
    expect(html).not.toContain('Old Title');
  });

  it('adds one self-referencing canonical', () => {
    const { html } = render('/about');
    expect(html).toContain('<link rel="canonical" href="https://example.test/about" />');
  });

  it('escapes a term that contains markup characters', () => {
    const { html } = render('/glossary/dnf');
    expect(html).not.toMatch(/<script>[\s\S]*DNF[\s\S]*<\/script>/);
  });

  it('ships parseable JSON-LD on the home page', () => {
    const { html } = render('/');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(blocks.length).toBe(1);
    expect(JSON.parse(blocks[0][1])['@type']).toBe('VideoGame');
  });

  it('ships a DefinedTerm per glossary entry', () => {
    const { html } = render('/glossary/bonking');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(blocks.length).toBe(1);

    const parsed = JSON.parse(blocks[0][1]);
    expect(parsed['@type']).toBe('DefinedTerm');
    expect(parsed.name).toBe('Bonking');
    expect(parsed.description.length).toBeGreaterThan(40);
  });

  it('links a term page back to the index and its siblings', () => {
    const { html } = render('/glossary/bonking');
    expect(html).toContain('href="/glossary"');
    expect((html.match(/href="\/glossary\/[a-z0-9-]+"/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('carries a seeded play link so a reader can start the race', () => {
    const { html } = render('/glossary/bonking');
    expect(html).toContain('seed=glossary-bonking');
    expect(html).toContain('utm_source=glossary');
  });
});

describe('renderSitemap', () => {
  it('lists the five fixed pages, every term, and the recent daily pages', () => {
    // The daily archive grows by one page per day, so the count is derived
    // rather than fixed. `recentDailyDates` already caps at the epoch.
    expect(sitemapPaths()).toHaveLength(
      5 + GLOSSARY_TERMS.length + recentDailyDates(SITEMAP_DAILY_DAYS).length,
    );
  });

  it('lists at most the advertised number of daily pages', () => {
    const daily = sitemapPaths().filter((path) => path.startsWith('/daily/'));
    expect(daily.length).toBeLessThanOrEqual(SITEMAP_DAILY_DAYS);
    expect(daily.length).toBeGreaterThan(0);
  });

  it('has no duplicate URLs', () => {
    const paths = sitemapPaths();
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('uses absolute URLs', () => {
    const xml = renderSitemap();
    for (const loc of [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])) {
      expect(loc.startsWith('https://game.waystoneai.online/')).toBe(true);
    }
  });

  it('is well-formed enough to parse', () => {
    const xml = renderSitemap();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect((xml.match(/<url>/g) ?? []).length).toBe((xml.match(/<\/url>/g) ?? []).length);
  });
});

describe('renderLlmsTxt', () => {
  it('opens with an H1 and a summary', () => {
    const text = renderLlmsTxt();
    expect(text.startsWith('# BQ or Bust')).toBe(true);
    expect(/^> /m.test(text)).toBe(true);
  });

  it('links every glossary entry', () => {
    const text = renderLlmsTxt();
    expect((text.match(/^- \[[^\]]+\]\(https:\/\/game\.waystoneai\.online\/glossary\//gm) ?? []).length).toBe(
      GLOSSARY_TERMS.length,
    );
  });
});
