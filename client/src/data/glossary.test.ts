import { describe, expect, it } from 'vitest';
import {
  GLOSSARY_TERMS,
  findGlossaryTerm,
  glossarySlug,
  glossaryTermsByCategory,
} from './glossary';

/**
 * These slugs are live URLs (`/glossary/<slug>`). Pinning the exact list means a
 * copy edit to a term's name cannot silently 404 a page that search engines have
 * already indexed — it fails here first, and someone has to decide to redirect.
 */
const EXPECTED_SLUGS = [
  'bonking',
  'the-wall',
  'zone-2',
  'negative-split',
  'splits',
  'lactate-threshold',
  'bq',
  'carb-loading',
  'gi-distress',
  'aid-station',
  'porta-potty',
  'carbon-plate',
  'taper',
  'shakeout-run',
  'pr-pb',
  'strava-kudos',
  'cadence',
  'dnf',
  'doms',
  'pacer',
];

describe('glossary content', () => {
  it('keeps every term URL stable', () => {
    expect(GLOSSARY_TERMS.map((entry) => glossarySlug(entry.term))).toEqual(EXPECTED_SLUGS);
  });

  it('never produces a duplicate slug', () => {
    const slugs = GLOSSARY_TERMS.map((entry) => glossarySlug(entry.term));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('produces slugs safe to put in a path segment', () => {
    for (const entry of GLOSSARY_TERMS) {
      expect(glossarySlug(entry.term)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('looks a term up by slug', () => {
    expect(findGlossaryTerm('zone-2')?.term).toBe('Zone 2');
    expect(findGlossaryTerm('pr-pb')?.term).toBe('PR / PB');
    expect(findGlossaryTerm('nope')).toBeUndefined();
  });

  it('gives every term a definition worth citing', () => {
    for (const entry of GLOSSARY_TERMS) {
      expect(entry.definition.length).toBeGreaterThan(80);
      expect(entry.gameNote.length).toBeGreaterThan(20);
    }
  });

  it('groups by category without losing terms', () => {
    const grouped = glossaryTermsByCategory('Pacing');
    expect(grouped.length).toBeGreaterThan(0);
    expect(grouped.every((entry) => entry.category === 'Pacing')).toBe(true);
  });
});
