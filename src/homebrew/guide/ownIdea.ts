// A trait from his own answers to the guide's four questions.

import type { Effect, Feature } from '../../rules/types';
import { newInnerId } from '../model';
import { trackerFor, type HowOften } from './howOften';

/** Hurts or stops an enemy; keeps you safe or heals; moves or hides; notices, knows or talks. */
export type Does = 'hurt' | 'protect' | 'move' | 'know' | 'other';

export interface OwnIdea {
  does: Does;
  name: string;
  text: string;
  often: HowOften;
  effect?: Effect;
}

/** The answer to "how often" that suits what it does. */
export const goodFor = (does: Does): HowOften => (does === 'hurt' || does === 'protect' ? 'few' : 'always');

export function ownFeature({ name, text, often, effect }: OwnIdea): Feature {
  const tracker = trackerFor(often);
  return { id: newInnerId(), name, level: 1, text, ...(effect && { effects: [effect] }), ...(tracker && { tracker }) };
}
