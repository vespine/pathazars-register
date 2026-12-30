// What each part of the homebrew forms is for, with examples from the included content.

import { builtIn } from '../content';
import type { ContentItem, Feature } from '../rules/types';
import type { HomebrewKind } from './model';

/** Where an example is: an included item, and one of its features. */
export interface Example {
  kind: HomebrewKind;
  itemId: string;
  featureId?: string;
  /** The few words in brackets. Tested against the content where they can be. */
  why: string;
}

export interface Hint {
  text: string;
  /** The first two are named in the hint, and all of them can be opened. */
  examples: Example[];
}

export type HintId =
  | 'traits' | 'creatureType' | 'size' | 'speed' | 'speciesChoices'
  | 'abilityScores' | 'backgroundSkills' | 'tool' | 'feat' | 'equipment'
  | 'hitDie' | 'saves' | 'weapons' | 'armor' | 'classSkills' | 'suggestedScores' | 'levels' | 'subclass' | 'parentClass'
  | OfferHintId;

/** Those of "Add to this...". Each has its example in its text. */
export type OfferHintId = 'uses' | 'counter' | 'bonus' | 'training' | 'pick' | 'grows';

const from = (kind: HomebrewKind) => (itemId: string, why: string, featureId?: string): Example => ({ kind, itemId, featureId, why });
const species = from('species');
const background = from('background');
const cls = from('class');
const subclass = from('subclass');

export const HINTS: Record<HintId, Hint> = {
  traits: {
    text: 'The included species have 3 to 5.',
    examples: [
      species('dwarf', 'more Hit Points', 'dwarven-toughness'),
      species('halfling', 'rerolls a 1', 'luck'),
      species('dragonborn', 'hurts everyone in its way', 'breath-weapon'),
    ],
  },
  creatureType: {
    text: 'Every included species is Humanoid. Some spells care: Hold Person only works on Humanoids.',
    examples: [],
  },
  size: { text: 'How big they are. Most are Medium.', examples: [species('dwarf', 'Medium'), species('halfling', 'Small')] },
  speed: { text: 'How far they can walk in one turn.', examples: [species('dwarf', '30 feet'), species('goliath', '35 feet')] },
  speciesChoices: {
    text: 'Something you pick on the sheet.',
    examples: [species('human', 'Medium or Small'), species('tiefling', 'that, and what casts their spells')],
  },

  abilityScores: {
    text: 'What this life made them good at.',
    examples: [background('sage', 'Constitution, Intelligence, Wisdom'), background('soldier', 'Strength, Dexterity, Constitution')],
  },
  backgroundSkills: {
    text: 'What they learnt before their adventures.',
    examples: [background('criminal', 'Sleight of Hand, Stealth'), background('sage', 'Arcana, History')],
  },
  tool: {
    text: 'What they know how to use.',
    examples: [background('criminal', 'Thieves’ Tools'), cls('druid', 'Herbalism Kit')],
  },
  feat: {
    text: 'Something extra that they can do.',
    examples: [background('soldier', 'hits harder', 'savage-attacker'), background('criminal', 'acts sooner in a fight', 'alert')],
  },
  equipment: {
    text: 'What they own when the story starts.',
    examples: [background('soldier', 'a Spear and a Shortbow, or 50 GP'), cls('barbarian', 'a Greataxe and 4 Handaxes, or 75 GP')],
  },

  hitDie: { text: 'Tougher classes have a bigger one.', examples: [cls('wizard', 'd6'), cls('barbarian', 'd12')] },
  saves: {
    text: 'What they are best at resisting.',
    examples: [cls('barbarian', 'Strength, Constitution'), cls('wizard', 'Intelligence, Wisdom')],
  },
  weapons: {
    text: 'What they know how to fight with.',
    examples: [cls('fighter', 'Simple weapons, Martial weapons'), cls('wizard', 'Simple weapons')],
  },
  armor: { text: 'What they know how to wear.', examples: [cls('fighter', 'all of it'), cls('wizard', 'none')] },
  classSkills: { text: 'Most classes pick 2.', examples: [cls('fighter', '2 from 9'), cls('rogue', '4 from 10')] },
  suggestedScores: {
    text: 'The highest goes where the class needs it most.',
    examples: [cls('barbarian', '15 in Strength'), cls('wizard', '15 in Intelligence')],
  },
  levels: {
    text: 'Begin with one big thing at level 1.',
    examples: [cls('rogue', 'extra damage', 'sneak-attack'), cls('barbarian', 'stronger, and harder to hurt', 'rage')],
  },
  subclass: {
    text: 'What they can do that others in their class can’t.',
    examples: [
      subclass('champion', 'a Critical Hit on a 19 too', 'improved-critical'),
      subclass('thief', 'picks a pocket as a Bonus Action', 'fast-hands'),
    ],
  },
  parentClass: { text: 'A subclass is one kind of a class.', examples: [subclass('champion', 'Fighter'), subclass('thief', 'Rogue')] },

  uses: {
    text: 'A Dragonborn can breathe fire only a few times a day.',
    examples: [
      species('dragonborn', 'a few times a day', 'breath-weapon'),
      species('orc', 'once a day', 'relentless-endurance'),
      cls('barbarian', 'more as you go up levels', 'rage'),
    ],
  },
  counter: {
    text: 'A Barbarian’s Relentless Rage gets harder each time it is used, so a counter keeps track of how many times.',
    examples: [
      cls('barbarian', 'counts the times it was used', 'relentless-rage'),
      cls('cleric', 'counts the Long Rests until it is back', 'greater-divine-intervention'),
    ],
  },
  bonus: { text: 'A Dwarf has more Hit Points.', examples: [species('dwarf', 'more Hit Points', 'dwarven-toughness')] },
  training: { text: 'An Elf notices more than most.', examples: [species('elf', 'good at one more skill', 'keen-senses')] },
  pick: {
    text: 'A Goliath chooses their giant.',
    examples: [species('goliath', 'one of six giants', 'giant-ancestry'), cls('fighter', 'one way of fighting', 'fighting-style')],
  },
  grows: {
    text: 'A Dragonborn’s breath does 1d10 damage, and 2d10 at level 5.',
    examples: [
      species('dragonborn', '1d10, then 2d10 at level 5', 'breath-weapon'),
      cls('rogue', '1d6, then 2d6 at level 3', 'sneak-attack'),
    ],
  },
};

const INCLUDED: Record<HomebrewKind, ContentItem[]> = {
  species: builtIn.species, background: builtIn.backgrounds, class: builtIn.classes, subclass: builtIn.subclasses,
};

/** The included item, and its feature if the example names one. */
export function lookUp({ kind, itemId, featureId }: Example): { item: ContentItem; feature?: Feature } {
  const item = INCLUDED[kind].find((i) => i.id === itemId);
  const feature = item?.features.find((f) => f.id === featureId);
  if (!item || (featureId !== undefined && !feature)) throw new Error(`No such example: ${itemId} ${featureId ?? ''}`);
  return { item, feature };
}
