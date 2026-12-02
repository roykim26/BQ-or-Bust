export type EpitaphOutcome = 'BQ_QUALIFIED' | 'FINISHED' | 'DNF';

export const EPITAPHS: Record<EpitaphOutcome, readonly string[]> = {
  BQ_QUALIFIED: [
    'Boston says hi. Your watch says UNPRODUCTIVE.',
    'You qualified for Boston and told everyone within a five-mile radius.',
    '26.2 miles of suffering, redeemed by one green spreadsheet cell.',
    'BQ secured. Your Garmin has never been more disappointed.',
    'You are going to Boston. Your hamstrings have filed a formal objection.',
    'Qualified. Still no Strava kudos from your dad.',
    'The B.A.A. has been notified. Your group chat has not been spared.',
    'You ran the perfect race, then the porta-potty line took twenty minutes.',
    'Boston bound. Your credit card is already looking at hotel prices.',
  ],
  FINISHED: [
    'You finished the marathon. The marathon also finished you.',
    '26.2 miles completed. Zero of them looked fast.',
    'A marathon is just a 10K with a really bad sense of direction.',
    'You paid $250 to be humbled by concrete.',
    'Finished. Your legs are now legally considered independent contractors.',
    'You did it. Your GPS is still charging.',
    'The finish line photo suggests you were being chased.',
    'Medal acquired. Walking downstairs is now a tactical operation.',
    'You ran 26.2 miles and still had to drive yourself to brunch.',
    'Finish line crossed. Personality not found.',
  ],
  DNF: [
    'DNF: The couch made a compelling counteroffer.',
    'You retired early. The porta-potty sends its regards.',
    'DNF: Legs voted no with a unanimous supermajority.',
    'The marathon won. Please direct all complaints to the asphalt.',
    'DNF: You discovered the wall has a bouncer.',
    'You left it all on the course. Mostly your dignity.',
    'DNF: The only thing you qualified for was a nap.',
    'Your bib is now a souvenir and your watch is still judging you.',
  ],
};
