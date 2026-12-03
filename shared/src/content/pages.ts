/**
 * Static page copy, shared by the React page and the server-side prerender.
 *
 * These paragraphs are the site's only indexable text, so both renderers must
 * read the same strings. Editing a paragraph here updates the browser page and
 * the HTML a crawler receives in one move — there is no second copy to forget.
 */

export type FooterPageKind = 'glossary' | 'about' | 'privacy' | 'terms';

export const FOOTER_PAGE_KINDS: FooterPageKind[] = ['glossary', 'about', 'privacy', 'terms'];

export interface ContentSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  links?: { label: string; href: string }[];
}

export interface FooterPageMeta {
  kicker: string;
  title: string;
  subtitle: string;
  /** Meta description used for the prerendered <head>. */
  description: string;
}

export const FOOTER_PAGE_META: Record<FooterPageKind, FooterPageMeta> = {
  glossary: {
    kicker: 'Field Manual // 20 Terms',
    title: "Runner's Glossary",
    subtitle:
      'A practical guide to the language of marathons, from Zone 2 to the exact moment your legs stop cooperating.',
    description:
      'A runner’s glossary of 20 marathon terms: bonking, the Wall, Zone 2, BQ, GI distress, porta-potties, and everything else you learn between miles 18 and 22.',
  },
  about: {
    kicker: 'Project File // Satire',
    title: 'About BQ or Bust',
    subtitle: 'A love letter to running culture, questionable pacing decisions, and porta-potty queues.',
    description:
      'BQ or Bust is a free browser-based marathon survival simulator and a fan-made satire of running culture. How to play, why it exists, and what it is not.',
  },
  privacy: {
    kicker: 'Compliance // Plain English',
    title: 'Privacy Policy',
    subtitle: 'What we store, what we send, and why your nickname is the only identity you need.',
    description:
      'What BQ or Bust stores locally, what a finished run sends to the server, and how the cookie-less first-party analytics work. No accounts, no email, no selling.',
  },
  terms: {
    kicker: 'Compliance // House Rules',
    title: 'Terms of Use',
    subtitle: 'The short version: this is a game, not medical advice, and the marathon is fictional.',
    description:
      'Terms of use for BQ or Bust: entertainment only, not medical or coaching advice, 13+, and house rules for leaderboard nicknames.',
  },
};

/** Shown on the legal pages, matching the React version. */
export const LEGAL_UPDATED = 'November 27, 2026';

/** The footer nav, in order. Kept here so the prerender links match the app. */
export const FOOTER_NAV: { href: string; label: string; page: FooterPageKind }[] = [
  { href: '/glossary', label: 'Glossary', page: 'glossary' },
  { href: '/about', label: 'About', page: 'about' },
  { href: '/privacy', label: 'Privacy', page: 'privacy' },
  { href: '/terms', label: 'Terms', page: 'terms' },
];

export const ABOUT_SECTIONS: ContentSection[] = [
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

export const PRIVACY_SECTIONS: ContentSection[] = [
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

export const TERMS_SECTIONS: ContentSection[] = [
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

export function sectionsFor(page: FooterPageKind): ContentSection[] {
  if (page === 'about') return ABOUT_SECTIONS;
  if (page === 'privacy') return PRIVACY_SECTIONS;
  return TERMS_SECTIONS;
}
