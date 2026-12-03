import { findGlossaryTerm, glossarySlug } from '@bq-or-bust/engine';

const SITE_ORIGIN = 'https://game.waystoneai.online';

export interface RouteMeta {
  /** Omitted when the server already rendered a per-page title (e.g. `/r/:id`). */
  title?: string;
  description?: string;
  /** Canonical path without the origin. Omitted for pages that must not be indexed. */
  canonicalPath?: string;
  noindex?: boolean;
}

const HOME_META: RouteMeta = {
  title: 'BQ or Bust — Marathon Survival Simulator',
  description:
    'BQ or Bust is a free marathon survival simulator. Manage stamina, GI distress, and hype across 26.2 miles of questionable decisions.',
  canonicalPath: '/',
};

const PAGE_META: Record<string, RouteMeta> = {
  '/glossary': {
    title: "Runner's Glossary: 20 Marathon Terms & Pace Chart | BQ or Bust",
    description:
      '20 marathon terms explained — from bonking and the Wall to negative splits and GI distress — plus a finish-time pace chart. A field manual for runners.',
    canonicalPath: '/glossary',
  },
  '/about': {
    title: 'About BQ or Bust — A Fan-Made Marathon Satire',
    description:
      'How BQ or Bust works: pick an archetype and goal, survive 13 checkpoints of course events, then share a 1080x1350 race card. An independent marathon parody.',
    canonicalPath: '/about',
  },
  '/privacy': {
    title: 'Privacy Policy | BQ or Bust',
    description:
      'What BQ or Bust stores in your browser, what a finished run sends to the server, and how advertising cookies are used. No account and no email required.',
    canonicalPath: '/privacy',
  },
  '/terms': {
    title: 'Terms of Use | BQ or Bust',
    description:
      'The house rules for BQ or Bust: entertainment only, not medical advice, 13 and over, and how submitted nicknames and run results are used.',
    canonicalPath: '/terms',
  },
};

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

/**
 * Per-term metadata for `/glossary/<slug>`.
 *
 * Derived from the same strings the server prerenders, so the title a crawler
 * indexes and the title the app sets on navigation cannot disagree.
 */
function termMeta(slug: string): RouteMeta | null {
  const term = findGlossaryTerm(slug);
  if (!term) return null;

  return {
    title: `${term.term} — A Runner's Definition | BQ or Bust`,
    description: term.definition.slice(0, 250),
    canonicalPath: `/glossary/${glossarySlug(term.term)}`,
  };
}

/**
 * Maps a client-side pathname to the title, description, canonical URL, and
 * robots directive it should expose. Pure so it can be unit tested.
 */
export function resolveRouteMeta(pathname: string): RouteMeta {
  const normalized = normalizePath(pathname);

  if (normalized === '/') return HOME_META;

  const page = PAGE_META[normalized];
  if (page) return page;

  const termMatch = /^\/glossary\/([a-z0-9-]+)$/.exec(normalized);
  if (termMatch) {
    const meta = termMeta(termMatch[1]);
    if (meta) return meta;
  }

  // `/r/:id` is rendered by the server with its own Open Graph tags. Keep it out
  // of the index (thin, ephemeral content) but still let crawlers follow links.
  if (normalized.startsWith('/r/')) return { noindex: true };

  // Unknown paths render the setup screen, so they would otherwise duplicate the
  // home page under unlimited URLs.
  return { noindex: true };
}

function setMeta(name: string, content: string | null): void {
  const existing = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (content === null) {
    existing?.remove();
    return;
  }
  const tag = existing ?? document.head.appendChild(document.createElement('meta'));
  tag.setAttribute('name', name);
  tag.setAttribute('content', content);
}

function setCanonical(href: string | null): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.head.appendChild(document.createElement('link'));
  link.setAttribute('rel', 'canonical');
  link.setAttribute('href', href);
}

export function applyRouteMeta(meta: RouteMeta): void {
  if (meta.title) document.title = meta.title;
  if (meta.description) setMeta('description', meta.description);
  setMeta('robots', meta.noindex ? 'noindex, follow' : null);
  setCanonical(meta.canonicalPath ? `${SITE_ORIGIN}${meta.canonicalPath}` : null);
}
