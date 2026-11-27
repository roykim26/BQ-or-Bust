import { describe, expect, it } from 'vitest';
import { resolveRouteMeta } from './seo';

describe('resolveRouteMeta', () => {
  it('gives the home page a canonical URL and no robots directive', () => {
    const meta = resolveRouteMeta('/');
    expect(meta.title).toContain('BQ or Bust');
    expect(meta.canonicalPath).toBe('/');
    expect(meta.noindex).toBeUndefined();
  });

  it('normalizes trailing slashes', () => {
    expect(resolveRouteMeta('/glossary/')).toEqual(resolveRouteMeta('/glossary'));
  });

  it('gives every indexable page a unique title and description', () => {
    const paths = ['/', '/glossary', '/about', '/privacy', '/terms'];
    const metas = paths.map((path) => resolveRouteMeta(path));

    for (const meta of metas) {
      expect(meta.title).toBeTruthy();
      expect(meta.description).toBeTruthy();
      expect(meta.canonicalPath).toBeTruthy();
      expect(meta.noindex).toBeUndefined();
    }

    expect(new Set(metas.map((meta) => meta.title)).size).toBe(paths.length);
    expect(new Set(metas.map((meta) => meta.description)).size).toBe(paths.length);
  });

  it('marks shared run pages as noindex without overriding the server title', () => {
    const meta = resolveRouteMeta('/r/abc123');
    expect(meta.noindex).toBe(true);
    expect(meta.title).toBeUndefined();
    expect(meta.canonicalPath).toBeUndefined();
  });

  it('marks unknown paths as noindex so they do not duplicate the home page', () => {
    expect(resolveRouteMeta('/not-a-real-page').noindex).toBe(true);
  });
});
