import { ArrowLeft, BookOpen, Info, ScrollText, ShieldCheck } from 'lucide-react';
import {
  FOOTER_NAV,
  FOOTER_PAGE_META,
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
  LEGAL_UPDATED,
  PACE_TARGETS,
  findGlossaryTerm,
  glossarySlug,
  glossaryTermsByCategory,
  sectionsFor,
  type ContentSection,
  type FooterPageKind,
  type GlossaryTerm,
} from '@bq-or-bust/engine';
import { formatPace } from '../utils/formatters';
import { AdSlot } from './AdSlot';

// Re-exported so existing imports of FOOTER_PAGE_KINDS keep working; the list
// itself lives in the shared workspace next to the copy it describes.
export { FOOTER_PAGE_KINDS } from '@bq-or-bust/engine';
export type { FooterPageKind } from '@bq-or-bust/engine';

const PAGE_META = FOOTER_PAGE_META;

function PageIcon({ page }: { page: FooterPageKind }) {
  const className = 'h-5 w-5';
  if (page === 'glossary') return <BookOpen className={className} />;
  if (page === 'privacy') return <ShieldCheck className={className} />;
  if (page === 'terms') return <ScrollText className={className} />;
  return <Info className={className} />;
}

function SectionBlock({ section }: { section: ContentSection }) {
  return (
    <section>
      <h2 className="text-lg font-black tracking-tight text-ink">{section.title}</h2>
      <div className="mt-2 space-y-3">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph} className="text-sm leading-relaxed text-slate-600">
            {paragraph}
          </p>
        ))}
        {section.bullets && (
          <ul className="space-y-2 border-l-2 border-strava pl-4">
            {section.bullets.map((bullet) => (
              <li key={bullet} className="text-sm leading-relaxed text-slate-600">
                {bullet}
              </li>
            ))}
          </ul>
        )}
        {section.links && (
          <div className="flex flex-col gap-y-1 pt-1 font-mono text-[11px] font-semibold uppercase tracking-wide sm:flex-row sm:flex-wrap sm:gap-x-4">
            {section.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center text-orange-700 underline decoration-2 underline-offset-4 hover:text-strava"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function GlossaryContent({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="space-y-8">
      <section className="animate-rise-in">
        <p className="text-sm leading-relaxed text-slate-600">
          Marathon culture has its own vocabulary, most of it invented between miles 18 and 22. This
          glossary covers the terms you need to understand the race, the jokes, and the quiet panic of
          a runner doing math out loud.
        </p>
      </section>

      <section className="animate-rise-in border-2 border-ink bg-white p-4 shadow-hard">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black tracking-tight text-ink">Pace chart</h2>
          <span className="bg-ink px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-white">
            No stops included
          </span>
        </div>
        <div className="mt-3 overflow-hidden border border-slate-200">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-100 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-3 py-2 font-semibold">Finish</th>
                <th className="px-3 py-2 font-semibold">Pace / mi</th>
                <th className="px-3 py-2 font-semibold">Vibe</th>
              </tr>
            </thead>
            <tbody>
              {PACE_TARGETS.map((target) => (
                <tr key={target.label} className="border-t border-slate-200 text-xs">
                  <td className="px-3 py-2 font-mono font-bold text-ink">{target.label}</td>
                  <td className="px-3 py-2 font-mono text-slate-600">
                    {formatPace(Math.round(target.seconds / 26.2))}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{target.vibe}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-mono text-[10px] leading-relaxed text-slate-400">
          Math only. Real courses include hills, wind, porta-potty queues, and at least one person
          dressed as a banana.
        </p>
      </section>

      {GLOSSARY_CATEGORIES.map((category, index) => {
        const terms = GLOSSARY_TERMS.filter((term) => term.category === category);
        if (terms.length === 0) return null;

        return (
          <section
            key={category}
            className="animate-rise-in"
            style={{ animationDelay: `${80 + index * 40}ms` }}
          >
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
                0{index + 1} // {category}
              </span>
              <span className="h-px flex-1 bg-slate-200" />
              <span className="font-mono text-[10px] text-slate-400">{terms.length} terms</span>
            </div>
            <div className="mt-3 space-y-3">
              {terms.map((term) => (
                <article key={term.term} className="border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-black tracking-tight text-ink">
                      <a
                        href={`/glossary/${glossarySlug(term.term)}`}
                        onClick={(event) => {
                          event.preventDefault();
                          onNavigate(`/glossary/${glossarySlug(term.term)}`);
                        }}
                        className="hover:text-strava"
                      >
                        {term.term}
                      </a>
                    </h3>
                    <span className="shrink-0 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                      {term.category}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{term.definition}</p>
                  <p className="mt-2 border-l-2 border-strava pl-3 font-mono text-[11px] leading-relaxed text-orange-700">
                    {term.gameNote}
                  </p>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                    <a
                      href={`/glossary/${glossarySlug(term.term)}`}
                      onClick={(event) => {
                        event.preventDefault();
                        onNavigate(`/glossary/${glossarySlug(term.term)}`);
                      }}
                      className="inline-flex min-h-11 items-center text-slate-400 hover:text-strava"
                    >
                      Read the full entry
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      <section className="animate-rise-in border border-amber-200 bg-amber-50 p-4">
        <h2 className="text-sm font-black uppercase tracking-wide text-amber-900">
          A note on real-world BQ standards
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-amber-900/80">
          Boston Qualifier times vary by age group, gender, and the annual cutoff. This page is
          educational entertainment. For official qualifying standards, check the Boston Athletic
          Association website.
        </p>
      </section>

      <div className="text-center">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 border-2 border-ink bg-strava px-5 py-3 text-sm font-black uppercase tracking-wide text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to the start line
        </button>
      </div>

      <AdSlot position="bottom" />
    </div>
  );
}

/**
 * A single glossary entry, at `/glossary/<slug>`.
 *
 * The server renders the same page for crawlers; this is the in-app version so
 * clicking a term does not reload the document. Both read the same strings.
 */
export function GlossaryTermPage({
  term,
  onNavigate,
}: {
  term: GlossaryTerm;
  onNavigate: (path: string) => void;
}) {
  const siblings = glossaryTermsByCategory(term.category).filter((entry) => entry.term !== term.term);
  const playHref = `/?seed=glossary-${glossarySlug(term.term)}&utm_source=glossary&utm_medium=internal&utm_campaign=${glossarySlug(term.term)}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative border-b border-slate-200 bg-white px-5 pb-6 pt-5">
        <div className="caution-stripes absolute inset-x-0 top-0 h-1.5" />
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/glossary')}
            className="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 hover:text-strava"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All 20 terms
          </button>
          <span className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center bg-strava text-[11px] font-black text-white">
              BQ
            </span>
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Field notes
            </span>
          </span>
        </div>
        <div className="mt-6 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
          Glossary // {term.category}
        </div>
        <h1 className="mt-2 text-4xl font-black leading-none tracking-tighter text-ink">
          {term.term}
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">
          What "{term.term}" means to a runner, and how it works in the simulator.
        </p>
      </header>

      <main className="flex-1 space-y-8 px-5 py-7">
        <section>
          <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
            The word
          </h2>
          <p className="mt-2 text-base leading-relaxed text-slate-700">{term.definition}</p>
        </section>

        <section>
          <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
            In the simulator
          </h2>
          <p className="mt-2 border-l-2 border-strava pl-3 text-sm leading-relaxed text-orange-700">
            {term.gameNote}
          </p>
        </section>

        {siblings.length > 0 && (
          <section>
            <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
              Also in {term.category}
            </h2>
            <ul className="mt-2 border border-slate-200 bg-white px-4">
              {siblings.map((entry) => (
                <li key={entry.term} className="border-b border-slate-200 last:border-0">
                  <a
                    href={`/glossary/${glossarySlug(entry.term)}`}
                    onClick={(event) => {
                      event.preventDefault();
                      onNavigate(`/glossary/${glossarySlug(entry.term)}`);
                    }}
                    className="inline-flex min-h-11 w-full items-center gap-2 text-sm font-bold text-ink hover:text-strava"
                  >
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-orange-700">
                      Read
                    </span>
                    {entry.term}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="border-2 border-ink bg-white p-4 shadow-hard">
          <h2 className="text-base font-black tracking-tight text-ink">
            Survive the race this word came from.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            26.2 miles, 13 checkpoints, one seeded course. Find out whether you qualify or end up in
            the porta-potty.
          </p>
          <p className="mt-3">
            <a
              href={playHref}
              onClick={(event) => {
                event.preventDefault();
                window.location.assign(playHref);
              }}
              className="inline-flex min-h-11 items-center border-2 border-ink bg-strava px-4 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              Start a run
            </a>
          </p>
        </section>

        <p className="text-center">
          <button
            type="button"
            onClick={() => onNavigate('/glossary')}
            className="inline-flex min-h-11 items-center font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 hover:text-strava"
          >
            Back to the glossary
          </button>
        </p>
      </main>

      <SiteFooter onNavigate={onNavigate} activePage="glossary" />
    </div>
  );
}

/** Resolves `/glossary/<slug>` to a term, or null when the slug is unknown. */
export function resolveGlossaryTerm(pathname: string): GlossaryTerm | null {
  const match = /^\/glossary\/([a-z0-9-]+)\/?$/.exec(pathname);
  if (!match) return null;
  return findGlossaryTerm(match[1]) ?? null;
}

export function SiteFooter({
  onNavigate,
  activePage,
}: {
  onNavigate: (path: string) => void;
  activePage?: FooterPageKind;
}) {
  const links = FOOTER_NAV;

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white px-5 py-6">
      <nav aria-label="Site information" className="flex flex-wrap gap-x-5 gap-y-1">
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={activePage === link.page ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(link.href);
            }}
            // inline-flex + min-h-11 gives the 10px label a 44px touch target
            // without changing the visual rhythm (audit P2-8).
            className={`inline-flex min-h-11 items-center font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors hover:text-strava ${
              activePage === link.page ? 'text-strava' : 'text-slate-500'
            }`}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
        Fan-made satire. Not affiliated with Strava, Garmin, or the B.A.A. Running is real; this
        leaderboard is not.
      </p>
      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
        © {new Date().getFullYear()} BQ OR BUST // 26.2 MI OF BAD IDEAS
      </p>
    </footer>
  );
}

export function FooterPage({
  page,
  onNavigate,
}: {
  page: FooterPageKind;
  onNavigate: (path: string) => void;
}) {
  const meta = PAGE_META[page];
  const updated = page === 'privacy' || page === 'terms' ? LEGAL_UPDATED : null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative border-b border-slate-200 bg-white px-5 pb-6 pt-5">
        <div className="caution-stripes absolute inset-x-0 top-0 h-1.5" />
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 hover:text-strava"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to the race
          </button>
          <span className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center bg-strava text-[11px] font-black text-white">
              BQ
            </span>
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Field notes
            </span>
          </span>
        </div>

        <div className="mt-6 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">
          <PageIcon page={page} />
          {meta.kicker}
        </div>
        <h1 className="mt-2 text-4xl font-black leading-none tracking-tighter text-ink">
          {meta.title}
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">{meta.subtitle}</p>
        {updated && (
          <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
            Last updated: {updated}
          </p>
        )}
      </header>

      <main className="flex-1 px-5 py-7">
        {page === 'glossary' ? (
          <GlossaryContent onNavigate={onNavigate} />
        ) : (
          <div className="space-y-8">
            {page === 'about' && (
              <div className="border-2 border-ink bg-white p-4 shadow-hard-orange">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700">
                  Disclaimer
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  BQ or Bust is a fan-made parody. It is not affiliated with, endorsed by, or
                  sponsored by Strava, Garmin, the Boston Athletic Association, or any shoe brand
                  mentioned in the game.
                </p>
              </div>
            )}

            {sectionsFor(page).map((section, index) => (
              <div
                key={section.title}
                className="animate-rise-in border-b border-slate-200 pb-6 last:border-0"
                style={{ animationDelay: `${index * 35}ms` }}
              >
                <SectionBlock section={section} />
              </div>
            ))}

            <div className="text-center">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-2 border-2 border-ink bg-ink px-5 py-3 text-sm font-black uppercase tracking-wide text-white shadow-hard-orange transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <ArrowLeft className="h-4 w-4" />
                Start a run
              </button>
            </div>

            <AdSlot position="bottom" />
          </div>
        )}
      </main>

      <SiteFooter onNavigate={onNavigate} activePage={page} />
    </div>
  );
}
