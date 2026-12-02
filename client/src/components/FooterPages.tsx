import { ArrowLeft, BookOpen, Info, ScrollText, ShieldCheck } from 'lucide-react';
import { GLOSSARY_CATEGORIES, GLOSSARY_TERMS, PACE_TARGETS } from '../data/glossary';
import { formatPace } from '../utils/formatters';
import { AdSlot } from './AdSlot';

export type FooterPageKind = 'glossary' | 'about' | 'privacy' | 'terms';

export const FOOTER_PAGE_KINDS: FooterPageKind[] = ['glossary', 'about', 'privacy', 'terms'];

const PAGE_META: Record<FooterPageKind, { kicker: string; title: string; subtitle: string }> = {
  glossary: {
    kicker: 'Field Manual // 20 Terms',
    title: "Runner's Glossary",
    subtitle:
      'A practical guide to the language of marathons, from Zone 2 to the exact moment your legs stop cooperating.',
  },
  about: {
    kicker: 'Project File // Satire',
    title: 'About BQ or Bust',
    subtitle: 'A love letter to running culture, questionable pacing decisions, and porta-potty queues.',
  },
  privacy: {
    kicker: 'Compliance // Plain English',
    title: 'Privacy Policy',
    subtitle: 'What we store, what we send, and why your nickname is the only identity you need.',
  },
  terms: {
    kicker: 'Compliance // House Rules',
    title: 'Terms of Use',
    subtitle: 'The short version: this is a game, not medical advice, and the marathon is fictional.',
  },
};

const ABOUT_SECTIONS: ContentSection[] = [
  {
    title: 'What is BQ or Bust?',
    paragraphs: [
      'BQ or Bust is a free, browser-based marathon survival simulator. You pick a runner archetype, choose a target time, and manage effort, stamina, GI distress, and hype across 13 checkpoints from Mile 0 to Mile 26.2.',
      'A run takes roughly 60 to 90 seconds. Random course events inspired by real marathon culture force trade-offs: take the birthday cake, chase the Strava segment, stop at the porta-potty, or send it into the Wall and hope the math works out.',
    ],
  },
  {
    title: 'How to play',
    paragraphs: [
      'Choose Standard Run for a fresh seeded course, or Daily Marathon to compete against everyone on today’s UTC course. Adjust your pacing strategy before each split, then resolve the event on screen. Stamina at zero is a Bonk: you get one sponsored rescue per run. Three Code Browns ends the race.',
      'Your result generates a 1080x1350 share card designed for X, Reddit, and Instagram Stories. The seed is printed on the card and included in the challenge link, so friends can attempt the exact same course.',
      'On supported devices the race switches to a low-poly 3D chase camera with lane dodging, weather, and a finish-line photo inset on the share card. The 3D layer is a parody visualization, not a real course map. If 3D or WebGL is unavailable, the classic text version takes over automatically.',
    ],
  },
  {
    title: 'A fan-made satire',
    paragraphs: [
      'BQ or Bust is an independent fan project. It is not affiliated with, endorsed by, or sponsored by Strava, Garmin, the Boston Athletic Association, Nike, Hoka, or any other brand referenced in the game. All trademarks belong to their respective owners.',
      'The game references real running culture with affection. It is not a training tool, a race predictor, or a substitute for professional coaching or medical advice.',
    ],
  },
  {
    title: 'Why it exists',
    paragraphs: [
      'Because marathon running is absurd in a way that deserves a video game. You pay real money to wake up before sunrise, eat strange gels, and negotiate with your digestive system for 26.2 miles. The least we can do is turn that into a leaderboard.',
    ],
  },
  {
    title: 'Contact',
    paragraphs: [
      'Questions, corrections, or a running joke we missed? Email hello@waystoneai.online. We read everything except your splits.',
    ],
  },
];

const PRIVACY_SECTIONS: ContentSection[] = [
  {
    title: 'The short version',
    paragraphs: [
      'We do not require an account. We do not ask for your email. We do not collect precise location data. The only identity attached to a run is the nickname you type on the setup screen, and you can type anything you like.',
    ],
  },
  {
    title: 'What we store on your device',
    paragraphs: [
      'BQ or Bust uses browser localStorage to remember your last nickname under the key bqb:nickname. This keeps the setup screen friendly when you return.',
      'Two presentation preferences are also stored locally: bqb:muted remembers your sound toggle, and bqb:quality remembers the 3D quality tier. You can delete them at any time through your browser settings.',
      'We do not use localStorage for advertising profiles or cross-site tracking.',
    ],
  },
  {
    title: '3D race, audio, and finish photo',
    paragraphs: [
      'When 3D mode is available, the race runs entirely in your browser using WebGL. Weather, particles, crowd ambience, footsteps, and other sound effects are generated on your device; no audio or video is streamed from our servers.',
      'The finish photo is captured from your own browser canvas at the end of a 3D run. It is used only to draw the share card preview on your device. The image is not uploaded, stored on our servers, or attached to your leaderboard entry.',
    ],
  },
  {
    title: 'What we send to the server',
    paragraphs: [
      'When you finish a run, the game submits your nickname, chosen archetype, shoe, seed, mode, result status, distance, finish time, hype score, Garmin-style status, and epitaph. This is used to display the anonymous daily leaderboard and to generate shareable run links.',
      'We do not collect your real name, email address, phone number, precise location, contacts, or payment information. Server logs may briefly include IP addresses for security, rate limiting, and abuse prevention.',
    ],
  },
  {
    title: 'Advertising and cookies',
    paragraphs: [
      'BQ or Bust may display advertising through Google AdSense and Google H5 Games Ads. Google and its partners may use cookies, local storage, and device identifiers to serve ads, measure performance, and limit how often you see the same ad.',
      'If you are in a region that requires consent, advertising partners are responsible for collecting consent in accordance with applicable law. You can learn more about Google’s advertising practices and manage personalized ads in your Google Ads Settings.',
    ],
    links: [
      { label: 'Google Ads Settings', href: 'https://adssettings.google.com/' },
      { label: 'About Google advertising', href: 'https://policies.google.com/technologies/ads' },
      { label: 'Industry opt-out (US)', href: 'https://optout.aboutads.info/' },
    ],
  },
  {
    title: 'Analytics and third parties',
    paragraphs: [
      'We use a first-party, cookie-less analytics system to understand how the game is played. It records page views, an anonymous visitor and session identifier stored in your browser, the referring site, device type, and aggregate gameplay events such as starting or finishing a run.',
      'We do not run a third-party analytics product, embed social media pixels, fingerprint devices, or sell personal information. Your nickname and email are never included in analytics. Network addresses are stored only as a daily-rotating salted hash that cannot be reversed. Raw analytics events are deleted after 90 days.',
      'You can opt out by adding ?notrack=1 to any URL, or by enabling Do Not Track or Global Privacy Control in your browser. Advertising and hosting providers process data under their own privacy policies.',
    ],
  },
  {
    title: 'Children’s privacy',
    paragraphs: [
      'BQ or Bust is not directed at children under 13 and does not knowingly collect personal information from them. If you believe a child has submitted personal information, contact us and we will delete it.',
    ],
  },
  {
    title: 'Your choices',
    paragraphs: [
      'You can clear the stored nickname and any browser data at any time. You can use an anonymous nickname. You can block advertising cookies in your browser, although some ad formats may not function as a result.',
      'To request removal of a leaderboard entry, email hello@waystoneai.online with the run ID or the nickname and approximate finish time. We will make a reasonable effort to remove it.',
    ],
  },
  {
    title: 'Changes to this policy',
    paragraphs: [
      'We may update this policy as the game evolves. The “last updated” date at the top of this page will change when we do. Continued use of the site after an update means you accept the revised policy.',
    ],
  },
  {
    title: 'Contact',
    paragraphs: ['Privacy questions can be sent to hello@waystoneai.online.'],
  },
];

const TERMS_SECTIONS: ContentSection[] = [
  {
    title: 'Acceptance of terms',
    paragraphs: [
      'By accessing or playing BQ or Bust, you agree to these Terms of Use. If you do not agree, please do not use the site.',
    ],
  },
  {
    title: 'Entertainment, not medical advice',
    paragraphs: [
      'BQ or Bust is a work of satire and entertainment. Nothing on this site is medical, nutritional, coaching, or safety advice. Do not use the game to plan a real marathon, diagnose an injury, or justify a questionable fueling strategy.',
      'Consult a qualified professional before beginning any training program. Your real legs are not simulated and do not come with a sponsored revive.',
    ],
  },
  {
    title: 'Eligibility',
    paragraphs: [
      'You must be at least 13 years old to submit a run or appear on a leaderboard. If you are under the age of majority where you live, use the site with the involvement of a parent or guardian.',
    ],
  },
  {
    title: 'Nicknames and submitted runs',
    paragraphs: [
      'You are responsible for the nickname and content you submit. Do not submit hateful, harassing, sexually explicit, impersonating, or unlawful content. We may remove leaderboard entries or block access at our discretion.',
      'By submitting a run, you grant us a non-exclusive, worldwide, royalty-free license to display the submitted nickname and run statistics on the leaderboard and in shareable result cards.',
    ],
  },
  {
    title: 'Intellectual property',
    paragraphs: [
      'The game code, writing, visual design, and original assets are owned by the project. Brand names and trademarks referenced in the game, including Strava, Garmin, Nike, Hoka, and the Boston Athletic Association, belong to their respective owners and are used for commentary and satire.',
      'You may share your generated result card and challenge links freely. You may not copy or redistribute the game itself for commercial purposes without permission.',
    ],
  },
  {
    title: 'Third-party services and advertising',
    paragraphs: [
      'The site may display third-party advertising and may link to third-party websites. We do not control those services and are not responsible for their content, availability, or privacy practices. Your interactions with advertisers are solely between you and them.',
    ],
  },
  {
    title: 'No warranty',
    paragraphs: [
      'The site is provided “as is” and “as available,” without warranties of any kind, express or implied. We do not guarantee uninterrupted access, bug-free operation, accurate race simulations, or that your Garmin will ever describe a marathon as productive.',
    ],
  },
  {
    title: 'Limitation of liability',
    paragraphs: [
      'To the maximum extent permitted by law, the project and its contributors are not liable for indirect, incidental, special, consequential, or punitive damages arising from your use of the site. This includes lost data, lost leaderboard rank, and any argument about whether a hot dog counts as race fuel.',
    ],
  },
  {
    title: 'Changes to the game and terms',
    paragraphs: [
      'We may update, suspend, or discontinue parts of the game at any time. We may also revise these terms. The “last updated” date at the top of this page will reflect the latest version.',
    ],
  },
  {
    title: 'Contact',
    paragraphs: ['Questions about these terms can be sent to hello@waystoneai.online.'],
  },
];

interface ContentSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  links?: { label: string; href: string }[];
}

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
                    <h3 className="text-base font-black tracking-tight text-ink">{term.term}</h3>
                    <span className="shrink-0 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                      {term.category}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{term.definition}</p>
                  <p className="mt-2 border-l-2 border-strava pl-3 font-mono text-[11px] leading-relaxed text-orange-700">
                    {term.gameNote}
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

export function SiteFooter({
  onNavigate,
  activePage,
}: {
  onNavigate: (path: string) => void;
  activePage?: FooterPageKind;
}) {
  const links: { href: string; label: string; page?: FooterPageKind }[] = [
    { href: '/glossary', label: 'Glossary', page: 'glossary' },
    { href: '/about', label: 'About', page: 'about' },
    { href: '/privacy', label: 'Privacy', page: 'privacy' },
    { href: '/terms', label: 'Terms', page: 'terms' },
  ];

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
  const updated = page === 'privacy' || page === 'terms' ? 'November 27, 2026' : null;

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

            {(page === 'about' ? ABOUT_SECTIONS : page === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS).map(
              (section, index) => (
                <div
                  key={section.title}
                  className="animate-rise-in border-b border-slate-200 pb-6 last:border-0"
                  style={{ animationDelay: `${index * 35}ms` }}
                >
                  <SectionBlock section={section} />
                </div>
              ),
            )}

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
