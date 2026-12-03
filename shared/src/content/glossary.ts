/**
 * Glossary content. Lives in the shared workspace because two renderers need it:
 * the React page in the browser, and the server-side prerender that puts the
 * same text into the HTML so crawlers and AI answer engines can actually read it.
 *
 * Nothing here may import a browser or Node API: it is data plus pure helpers.
 */

export type GlossaryCategory = 'Pacing' | 'Fueling' | 'Training' | 'Culture' | 'Survival';

export interface GlossaryTerm {
  term: string;
  category: GlossaryCategory;
  /** The general-audience definition. This is the paragraph worth citing. */
  definition: string;
  /** How the term maps onto the simulator's rules. */
  gameNote: string;
}

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Pacing',
  'Fueling',
  'Training',
  'Culture',
  'Survival',
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    term: 'Bonking',
    category: 'Survival',
    definition:
      'A sudden, dramatic energy crash caused by depleted muscle glycogen. Runners describe it as hitting a wall made of wet cardboard: the legs stop responding, the brain gets foggy, and every mile suddenly costs three.',
    gameNote:
      'In BQ or Bust, bonking happens when Stamina reaches zero. You get one sponsored second wind per run. After that, the medical tent is your only friend.',
  },
  {
    term: 'The Wall',
    category: 'Survival',
    definition:
      'The notorious stretch around miles 18 to 22 where fatigue, glycogen depletion, and questionable life choices arrive at the same time. It is less a physical object and more a group project from your legs.',
    gameNote:
      'The engine applies a Wall penalty after mile 20 if your Stamina is below 35: pace slows by 45 seconds per mile and stamina drains faster.',
  },
  {
    term: 'Zone 2',
    category: 'Pacing',
    definition:
      'A low-intensity aerobic effort where conversation is possible and your watch keeps suggesting you are not trying hard enough. Zone 2 builds endurance, spares glycogen, and makes you insufferable at parties.',
    gameNote:
      'Zone 2 effort adds 45 seconds per mile to your base pace but drains only 3.5 stamina per mile. It is the safest way to reach the finish line with a pulse.',
  },
  {
    term: 'Negative Split',
    category: 'Pacing',
    definition:
      'Running the second half of a race faster than the first. It is the mark of mature pacing, excellent discipline, and a runner who ignored every impulse to sprint at the start.',
    gameNote:
      'Starting conservatively and saving Send It energy for the final miles is one of the few reliable ways to chase a Boston Qualifier without a dramatic collapse.',
  },
  {
    term: 'Splits',
    category: 'Pacing',
    definition:
      'Your elapsed time for each mile or segment. Splits reveal whether your race plan is working or whether the first mile was a cry for help disguised as confidence.',
    gameNote:
      'Every checkpoint in BQ or Bust logs a split with pace, effort level, and whether the Wall has started charging rent.',
  },
  {
    term: 'Lactate Threshold',
    category: 'Pacing',
    definition:
      'The highest steady effort your body can sustain before lactate accumulates faster than it can be cleared. Training at threshold improves the pace you can hold without exploding.',
    gameNote:
      'Steady effort sits near threshold: normal base pace, 6 stamina per mile, and a manageable GI cost. Send It pushes beyond it for speed at a steep physiological price.',
  },
  {
    term: 'BQ',
    category: 'Culture',
    definition:
      'Boston Qualifier. A finish time fast enough to enter the Boston Marathon, subject to age and gender standards and a cutoff that changes every year. Earning one is a rite of passage; telling everyone about it is a second rite.',
    gameNote:
      'Your selected goal is the target time. Finish at or under it and the result screen upgrades from a normal marathon finish to a BQ. Garmin may still call the effort unproductive.',
  },
  {
    term: 'Carb Loading',
    category: 'Fueling',
    definition:
      'Increasing carbohydrate intake in the days before a race to maximize stored glycogen. Done well, it fills the tank. Done poorly, it becomes a pasta-based personality crisis and a digestive experiment.',
    gameNote:
      'Every gel, donut, and birthday cake in the event pool trades Stamina against GI Distress. The body keeps a receipt.',
  },
  {
    term: 'GI Distress',
    category: 'Fueling',
    definition:
      'Gastrointestinal trouble during a run, often caused by concentrated gels, unusual fluids, or a pre-race meal that seemed reasonable at the time. It is the least glamorous part of endurance sport and the most democratic.',
    gameNote:
      'When GI Distress reaches 100, you suffer a Code Brown: a three-minute porta-potty penalty, a reset to 30, and a hype penalty. Three Code Browns end your race.',
  },
  {
    term: 'Aid Station',
    category: 'Fueling',
    definition:
      'A course table stocked with water, electrolytes, gels, and volunteers with the patience of saints. Proper aid station etiquette involves grabbing, drinking, thanking, and not launching a cup into someone shin.',
    gameNote:
      'Aid stations appear in events as risky opportunities: hydration and energy, with an occasional side of lukewarm Gatorade and regret.',
  },
  {
    term: 'Porta-Potty',
    category: 'Survival',
    definition:
      'A portable toilet placed at strategic points on a race course. It is a sanctuary, a social equalizer, and a place where time slows down in every possible sense.',
    gameNote:
      'Stopping costs three minutes and resets GI Distress to 30. Holding it keeps your pace but raises GI Distress. The choice is yours, and so are the consequences.',
  },
  {
    term: 'Carbon Plate',
    category: 'Culture',
    definition:
      'A stiff plate embedded in many modern racing shoes to improve running economy. It can feel like free speed, a trampoline, or a very expensive way to discover that your calves have opinions.',
    gameNote:
      'The Carbon Plate Bro archetype starts with a fast base pace but a fragile GI system. The shoes are fast. The stomach has not read the marketing materials.',
  },
  {
    term: 'Taper',
    category: 'Training',
    definition:
      'A planned reduction in training volume before a race so the body can recover and absorb weeks of work. The taper is also a psychological event in which every minor sensation becomes evidence of imminent disaster.',
    gameNote:
      'Tapering happens before the race starts. By mile 2, the phantom injuries have usually been replaced by real ones.',
  },
  {
    term: 'Shakeout Run',
    category: 'Training',
    definition:
      'A short, easy run in the days before a race to loosen the legs and calm the nerves. It should feel almost embarrassingly easy, yet somehow every runner turns it into a pace experiment.',
    gameNote:
      'Think of the first two miles as the shakeout. There is no prize for winning them, and the course photographer is not even there yet.',
  },
  {
    term: 'PR / PB',
    category: 'Culture',
    definition:
      'Personal Record or Personal Best. The fastest time you have run a given distance under legitimate conditions, with a course, a watch, and at least one witness who will dispute the GPS data.',
    gameNote:
      'Every run is seed-based. The same seed and the same choices produce the same race, which makes seed challenges the purest form of bragging rights.',
  },
  {
    term: 'Strava Kudos',
    category: 'Culture',
    definition:
      'The small digital affirmations runners give each other after an activity. They do not improve fitness, but they do improve mood, which is arguably the entire point of the internet.',
    gameNote:
      'Hype is the in-game equivalent of Kudos. It does not make you faster, but it makes the finish card look better and the epitaph land harder.',
  },
  {
    term: 'Cadence',
    category: 'Pacing',
    definition:
      'Steps per minute. A higher cadence often means a shorter stride, less braking force, and a smoother ride. It is not a magic number, despite what every running video on the internet claims.',
    gameNote:
      'Pacing strategy changes your effective pace and stamina drain. There is no perfect cadence, only the one that gets you to mile 26.2 without a dramatic monologue.',
  },
  {
    term: 'DNF',
    category: 'Survival',
    definition:
      'Did Not Finish. A result that means the race ended before the finish line. It is not a moral failure, but it does tend to produce a very specific kind of silence in the group chat.',
    gameNote:
      'You can DNF by quitting a Bonk rescue, by bonking a second time, or by collecting three Code Browns. The share card will document the exact mile.',
  },
  {
    term: 'DOMS',
    category: 'Training',
    definition:
      'Delayed Onset Muscle Soreness. The stiffness and tenderness that arrive a day or two after hard effort, usually just in time for a flight of stairs to become a philosophical challenge.',
    gameNote: 'Not simulated. Your legs in the real world will handle this part for free.',
  },
  {
    term: 'Pacer',
    category: 'Culture',
    definition:
      'A runner or group tasked with holding a target finish time. A good pacer is a metronome with a personality. A bad pacer is a cautionary tale carrying a balloon.',
    gameNote:
      'Pacers can help you lock into a split or bonk spectacularly and leave you holding the balloon. Events include both outcomes.',
  },
];

/**
 * URL slug for a term. Deterministic and collision-free for the current list
 * (`PR / PB` becomes `pr-pb`, `Zone 2` becomes `zone-2`). Kept derived rather
 * than stored so a copy edit can never silently change a live URL by accident —
 * and a unit test pins the exact 20 slugs so a real rename is a deliberate act.
 */
export function glossarySlug(term: string): string {
  return term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function findGlossaryTerm(slug: string): GlossaryTerm | undefined {
  return GLOSSARY_TERMS.find((entry) => glossarySlug(entry.term) === slug);
}

export function glossaryTermsByCategory(category: GlossaryCategory): GlossaryTerm[] {
  return GLOSSARY_TERMS.filter((entry) => entry.category === category);
}

export interface PaceTarget {
  label: string;
  seconds: number;
  vibe: string;
}

export const PACE_TARGETS: PaceTarget[] = [
  { label: '3:00:00', seconds: 10800, vibe: 'BQ territory' },
  { label: '3:30:00', seconds: 12600, vibe: 'Masters BQ' },
  { label: '4:00:00', seconds: 14400, vibe: 'Respectable' },
  { label: '4:30:00', seconds: 16200, vibe: 'Survival' },
  { label: '5:00:00', seconds: 18000, vibe: 'Character building' },
];
