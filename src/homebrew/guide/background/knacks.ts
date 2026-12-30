// The Origin feats, which the guide calls knacks.

import { originFeats } from '../../../content/srd52/shared/feats';
import type { Feature } from '../../../rules/types';
import { withoutRepeatedNames } from '../../model';
import { isSame } from '../ideas';
import { offersOf, type Offer } from './offers';

export const KNACK_OFFERS: Offer[] = offersOf(originFeats, {
  alert: ['Quicker off the mark when a fight starts, and you can swap turns with a friend.', 'sneaking', 'fighting', 'travel', 'wild'],
  'magic-initiate-cleric': ['A temple taught you two small spells and one bigger one. Good for patching people up.', 'magic', 'care'],
  'magic-initiate-druid': ['Two little spells and a bigger one, learnt from people who talk to trees.', 'wild', 'magic'],
  'magic-initiate-wizard': ['You read the right book, and now you know three real wizard spells.', 'magic', 'books'],
  'savage-attacker': ['Once a turn, when your weapon hits, roll the damage twice and use the better one.', 'fighting', 'wild'],
  skilled: ['Pick 3 more skills or tools on the sheet. For someone who has tried a bit of everything.', 'making', 'people', 'show', 'books', 'travel', 'care'],
});

/** The included feat, as "Copy one to change" copies it. */
export function knackOf(id: string): Feature {
  const feat = originFeats.find((f) => f.id === id)!;
  return withoutRepeatedNames({ ...structuredClone(feat), text: feat.text!, level: 1 }, '');
}

/** The knack this feat is: the same name, whatever else he has changed. */
export const knackIn = (f: Feature): Offer | undefined => KNACK_OFFERS.find((k) => k.name === f.name);

/** Whether replacing this feat loses nothing, as picking the knack again gives the same. */
export function isKnackAsMade(f: Feature): boolean {
  const knack = knackIn(f);
  return knack !== undefined && isSame(f, knackOf(knack.id));
}
