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

export type HintId = HomebrewHintId | MonsterHintId;

export type HomebrewHintId =
  | 'traits' | 'creatureType' | 'size' | 'speed' | 'speciesChoices'
  | 'abilityScores' | 'backgroundSkills' | 'tool' | 'feat' | 'equipment'
  | 'hitDie' | 'saves' | 'weapons' | 'armor' | 'classSkills' | 'suggestedScores' | 'levels' | 'subclass' | 'parentClass'
  | OfferHintId;

/** Those of the form for a monster. No included content is a monster, so they have no examples to open. */
export type MonsterHintId =
  | 'look' | 'pitch' | 'secret' | 'danger' | 'armorClass' | 'hitPoints' | 'attacks' | 'scores' | 'speeds' | 'resists' | 'immune' | 'hates'
  | 'conditions' | 'monsterSkills' | 'senses' | 'languages' | 'monsterTraits' | 'actions' | 'bonusActions' | 'reactions' | 'often' | 'share'
  | 'area' | 'damage';

/** Those of "Add to this...". Each has its example in its text. */
export type OfferHintId = 'uses' | 'counter' | 'bonus' | 'training' | 'pick' | 'grows';

const from = (kind: HomebrewKind) => (itemId: string, why: string, featureId?: string): Example => ({ kind, itemId, featureId, why });
const species = from('species');
const background = from('background');
const cls = from('class');
const subclass = from('subclass');

export const HINTS: Record<HomebrewHintId, Hint> = {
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

/** `HINTS` is for the homebrew forms, and this for the form for a monster. */
const MONSTER_HINTS: Record<MonsterHintId, string> = {
  look: 'It is on its page for everybody, so keep the secret out of it.',
  pitch: 'It is on its page for everybody too.',
  secret: 'Only the Dungeon Master’s side of its page has this.',
  danger: 'The rules call it the Challenge Rating. The number is the level of four heroes who could take it on.',
  armorClass: 'What an attack roll has to come to if it is to hit.',
  hitPoints: 'How much hurt it can take. Dice such as 3d8 + 6, or a plain number.',
  attacks: 'With 2 or more, its page says which it makes, under Multiattack.',
  scores: 'These come from what kind of creature it is, and how dangerous. 10 is an ordinary person. If you set its Strength or Dexterity yourself, its bonus to hit and its damage stay as the danger gives them. Set those in each attack, under Actions.',
  speeds: 'How many feet it can go in one turn. 30 is usual. Leave out the ways that it can’t go.',
  resists: 'It takes half the damage. The rules call it Resistance.',
  immune: 'It takes no damage. The rules call it Immunity.',
  hates: 'It takes twice the damage. The rules call it Vulnerability.',
  conditions: 'These never work on it. A skeleton can’t be Poisoned, for one.',
  monsterSkills: 'Those that it is better at than its ability scores make it.',
  senses: 'How it finds you when it can’t see. The usual one is Darkvision 60 ft.',
  languages: 'Plenty have none, and just growl.',
  monsterTraits: 'What is true of it all the time. Most monsters have two at most.',
  actions: 'What it can do on its turn.',
  bonusActions: 'One quick extra thing on its turn, as well as its action.',
  reactions: 'Something it does the moment another thing happens, such as being hit. Then not again until its next turn starts.',
  often: 'The big things need a moment. The small ones don’t.',
  share: 'A small one does half the usual damage, and a big one half as much again.',
  area: 'It hits everybody at once, so “the usual” is as much as all the attacks of a turn. If it can do it every turn, make it a small one.',
  damage: 'Dice such as 2d6 + 3, or a plain number.',
};

export const hintOf = (id: HintId): Hint =>
  id in HINTS ? HINTS[id as HomebrewHintId] : { text: MONSTER_HINTS[id as MonsterHintId], examples: [] };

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
