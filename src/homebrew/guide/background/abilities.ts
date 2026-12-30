import { abilityOptions } from '../../../content/srd52/shared/abilities';
import { offersOf, type Offer } from './offers';

export const ABILITY_OFFERS: Offer[] = offersOf(abilityOptions(), {
  str: ['Big muscles, for lifting, shoving and breaking down doors.', 'fighting', 'making'],
  dex: ['Quick feet and steady hands.', 'sneaking', 'show', 'making'],
  con: ['Hard to knock out, and hardly ever off sick.', 'fighting', 'wild', 'travel'],
  int: ['Good at working things out, and at remembering them later.', 'books', 'magic', 'making'],
  wis: ['Notices things, and isn’t easily fooled.', 'wild', 'care', 'magic', 'travel'],
  cha: ['People listen, laugh or run away, whichever you wanted.', 'people', 'show'],
});
