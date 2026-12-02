import type { Archetype } from './types.js';

export const ARCHETYPES: readonly Archetype[] = [
  {
    id: 'zone2-purist',
    name: 'Zone 2 Purist',
    tagline: 'Has a lactate test, a spreadsheet, and zero interest in your race plan.',
    basePaceSec: 440,
    maxStamina: 100,
    giResistance: 0.9,
    startingShoe: 'Hoka Clifton 9',
  },
  {
    id: 'carbon-plate-bro',
    name: 'Carbon Plate Bro',
    tagline: 'The shoes cost more than rent. The ego is faster than the legs.',
    basePaceSec: 400,
    maxStamina: 100,
    giResistance: 1.1,
    startingShoe: 'Alphafly 3',
  },
  {
    id: 'barefoot-lunatic',
    name: 'Barefoot Lunatic',
    tagline: 'Feet like leather, opinions like a four-hour podcast.',
    basePaceSec: 540,
    maxStamina: 100,
    giResistance: 0.8,
    startingShoe: 'Callused Soles (Custom)',
  },
  {
    id: 'hybrid-athlete',
    name: 'Hybrid Athlete',
    tagline: 'Runs a marathon, then does a CrossFit WOD. Nobody asked.',
    basePaceSec: 480,
    maxStamina: 100,
    giResistance: 1.15,
    startingShoe: 'Nike Pegasus 41',
  },
];
