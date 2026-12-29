// How often a trait can be used, in the three answers that suit nearly all of them.

import type { Feature, Tracker } from '../../rules/types';
import { newInnerId } from '../model';

export type HowOften = 'always' | 'few' | 'once';

export const HOW_OFTEN: { id: HowOften; name: string; when: string; like: string }[] = [
  { id: 'always', name: 'Always', when: 'For small things.', like: 'Like a Dwarf’s resistance to poison.' },
  { id: 'few', name: 'A few times a day', when: 'For strong things, such as hurting enemies.', like: 'Like a Dragonborn’s breath.' },
  { id: 'once', name: 'Once a day', when: 'For lifesavers.', like: 'Like an Orc who refuses to drop.' },
];

/** undefined for 'always'. The name is blank, so that it follows the trait's. */
export function trackerFor(often: HowOften): Tracker | undefined {
  if (often === 'always') return undefined;
  return {
    id: newInnerId(), name: '', mode: 'uses', max: often === 'few' ? 'proficiencyBonus' : 1, shortRest: 0, longRest: 'all',
  };
}

/** The trait with this limit in place of its own. Its id stays, so that characters keep their ticks. */
export function withLimit({ tracker, ...rest }: Feature, often: HowOften): Feature {
  const next = trackerFor(often);
  return next ? { ...rest, tracker: { ...next, id: tracker?.id ?? next.id } } : rest;
}

/** null when it is anything else, such as 3 uses. */
export function howOftenOf(tracker: Tracker | undefined): HowOften | null {
  if (!tracker) return 'always';
  const { mode = 'uses', max, shortRest, longRest, note } = tracker;
  if (mode !== 'uses' || shortRest !== 0 || longRest !== 'all' || note !== undefined) return null;
  if (max === 1) return 'once';
  // The form writes it one way, and the included content the other.
  return max === 'proficiencyBonus' || (max !== null && typeof max === 'object' && 'proficiencyBonus' in max) ? 'few' : null;
}
