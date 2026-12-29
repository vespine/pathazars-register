// A trait from his own answers to the guide's four questions.

import type { Effect, Feature } from '../../rules/types';
import { LONGEST_TEXT, newInnerId } from '../model';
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

/** Ways to begin what it does, for him to finish. */
export const BEGINNINGS: Record<Does, string[]> = {
  hurt: ['As a Bonus Action, you ', 'When you hit someone, you '],
  protect: ['As a Bonus Action, you ', 'When someone hits you, you can take a Reaction to '],
  move: ['As a Bonus Action, you ', 'You can '],
  know: ['You can ', 'You always know '],
  other: ['You can ', 'As a Bonus Action, you '],
};
// The longest first, as one may be how another begins.
const ALL_BEGINNINGS = [...new Set(Object.values(BEGINNINGS).flat())].sort((a, b) => b.length - a.length);

/** What he wrote, with this beginning in front, or in place of the one it has. No longer than its box holds. */
export function withBeginning(text: string, beginning: string): string {
  const had = ALL_BEGINNINGS.find((b) => text.startsWith(b)) ?? '';
  return (beginning + text.slice(had.length)).slice(0, LONGEST_TEXT);
}

export type NumberPick = 'none' | 'hitPoints' | 'speed' | 'armor' | 'skill';

/** The numbers that are simple enough to pick here. The whole form has all of them. */
export const NUMBERS: { id: NumberPick; name: string; about: string }[] = [
  { id: 'none', name: 'No', about: 'Most don’t. The words are enough.' },
  { id: 'hitPoints', name: 'More Hit Points', about: '1 more for every level you have. Like a Dwarf.' },
  { id: 'speed', name: 'Faster', about: '5 feet more on every turn. Like a Goliath.' },
  { id: 'armor', name: 'Harder to hit', about: '1 more Armour Class.' },
  { id: 'skill', name: 'Good at a skill', about: 'You pick which one. Like an Elf, who notices things.' },
];

/** undefined when there is none, or a skill has not been picked yet. */
export function effectFor(pick: NumberPick, skillId?: string): Effect | undefined {
  switch (pick) {
    case 'none':
      return undefined;
    case 'hitPoints':
      return { kind: 'bonus', target: 'hpPerLevel', value: 1 };
    case 'speed':
      return { kind: 'bonus', target: 'speed', value: 5 };
    case 'armor':
      return { kind: 'bonus', target: 'ac', value: 1 };
    case 'skill':
      return skillId ? { kind: 'training', training: { skills: [skillId] } } : undefined;
  }
}

/** By skill id, what each is good for. */
export const SKILL_WORDS: Record<string, string> = {
  acrobatics: 'keeping your balance',
  'animal-handling': 'calming animals',
  arcana: 'knowing about magic',
  athletics: 'jumping and swimming',
  deception: 'telling lies',
  history: 'knowing about long ago',
  insight: 'telling how someone feels',
  intimidation: 'scaring people',
  investigation: 'working things out',
  medicine: 'knowing about illness',
  nature: 'knowing plants and animals',
  perception: 'noticing things',
  performance: 'acting, music and dance',
  persuasion: 'talking people round',
  religion: 'knowing about gods',
  'sleight-of-hand': 'picking pockets',
  stealth: 'hiding and creeping',
  survival: 'following tracks',
};
