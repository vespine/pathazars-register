// Ready-made traits to pick from. They are ideas, not rules: our own, or reworded from traits of the SRD.

import type { Effect, Feature } from '../../rules/types';
import { newInnerId } from '../model';
import { trackerFor, type HowOften } from './howOften';
import type { Tag } from './tags';

export interface Idea {
  id: string;
  name: string;
  tags: Tag[];
  /** One or two short sentences for the card. */
  about: string;
  often: HowOften;
  /** Such as 'a Dwarf’s Dwarven Toughness'. */
  like?: string;
  /** The rules text that goes on the sheet. */
  text: string;
  /** Kinds of damage to pick from as he adds it. The text has the first. */
  pick?: { name: string; about: string }[];
  /** 1 when missing. */
  level?: number;
  effects?: Effect[];
  column?: Feature['column'];
}

// The last words of the text of every idea with a limit, as the included traits have them.
const A_FEW_TIMES =
  '\nYou can use this trait a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.';
const ONCE = ' Once you use this trait, you can’t use it again until you finish a Long Rest.';

const skill = (id: string): Effect[] => [{ kind: 'training', training: { skills: [id] } }];

export const IDEAS: Idea[] = [
  {
    id: 'fearsome-face',
    name: 'Fearsome Face',
    tags: ['spooky'],
    about: 'Pull a terrible face at someone. They may be too scared to come closer.',
    often: 'few',
    like: 'a Dragonborn’s Breath Weapon',
    text: `As a Bonus Action, you pull a terrible face at one creature within 30 feet of you that can see you. The target must succeed on a Wisdom saving throw (DC 8 plus your Charisma modifier and Proficiency Bonus) or have the Frightened condition until the end of your next turn.${A_FEW_TIMES}`,
  },
  {
    id: 'creepy',
    name: 'Creepy',
    tags: ['spooky'],
    about: 'Something about you gives people the shivers. You are good at scaring them into doing what you want.',
    often: 'always',
    like: 'an Elf’s Keen Senses',
    text: 'You have proficiency in the Intimidation skill.',
    effects: skill('intimidation'),
  },
  {
    id: 'night-eyes',
    name: 'Night Eyes',
    tags: ['spooky', 'animal', 'sneaky'],
    about: 'You can see in the dark, as far as 60 feet away. That is as long as a bowling lane.',
    often: 'always',
    like: 'an Elf’s Darkvision',
    text: 'You have Darkvision with a range of 60 feet.',
  },
  {
    id: 'perfectly-still',
    name: 'Perfectly Still',
    tags: ['made', 'plant', 'sneaky'],
    about: 'Stand still, and everyone thinks you are just a thing, such as a statue or a bush.',
    often: 'always',
    like: 'a Halfling’s Naturally Stealthy',
    text: 'While you don’t move or speak, you look exactly like an ordinary thing that suits you, such as a statue or a bush. Creatures that didn’t see you move can’t tell what you really are, unless they touch you or look closely at you from within 5 feet.',
  },
  {
    id: 'no-need-to-breathe',
    name: 'No Need to Breathe',
    tags: ['made', 'spooky'],
    about: 'You never have to eat, drink or breathe. You could walk along the bottom of a lake.',
    often: 'always',
    like: 'an Elf’s Trance',
    text: 'You don’t need to eat, drink, or breathe, so you can’t suffocate.',
  },
  {
    id: 'soft-landing',
    name: 'Soft Landing',
    tags: ['made', 'animal'],
    about: 'Falling hurts you only half as much as it hurts other people.',
    often: 'always',
    text: 'When you take damage from falling, you take only half as much damage (round down).',
  },
  {
    id: 'patch-yourself-up',
    name: 'Patch Yourself Up',
    tags: ['made', 'tough'],
    about: 'Stitch, glue or hammer yourself back together in the middle of a fight, and get some Hit Points back.',
    often: 'once',
    like: 'an Orc’s Relentless Endurance',
    text: `As a Bonus Action, you regain a number of Hit Points equal to 1d8 plus your character level.${ONCE}`,
  },
  {
    id: 'hard-shell',
    name: 'Hard Shell',
    tags: ['animal', 'made', 'tough'],
    about: 'Your skin or shell is as good as armour, so you are harder to hit. It doesn’t add to armour that you wear.',
    often: 'always',
    text: 'While you aren’t wearing any armor, your base Armor Class equals 13 plus your Dexterity modifier. You can use a Shield and still gain this benefit.',
    effects: [{ kind: 'unarmoredAc', base: 13, abilities: ['dex'], shield: true }],
  },
  {
    id: 'tough-as-old-boots',
    name: 'Tough as Old Boots',
    tags: ['tough', 'plant'],
    about: 'You can take more hits than most. You get 1 extra Hit Point for every level you have.',
    often: 'always',
    like: 'a Dwarf’s Dwarven Toughness',
    text: 'Your Hit Point maximum increases by 1, and it increases by 1 again whenever you gain a level.',
    effects: [{ kind: 'bonus', target: 'hpPerLevel', value: 1 }],
  },
  {
    id: 'poison-proof',
    name: 'Poison Proof',
    tags: ['tough', 'plant', 'made'],
    about: 'Poison hurts you only half as much as it hurts other people.',
    often: 'always',
    like: 'a Dwarf’s Dwarven Resilience',
    text: 'You have Resistance to Poison damage.',
  },
  {
    id: 'fireproof',
    name: 'Fireproof',
    tags: ['magical', 'tough'],
    about: 'Fire hurts you only half as much as it hurts other people.',
    often: 'always',
    like: 'a Dragonborn’s Damage Resistance',
    text: 'You have Resistance to Fire damage.',
  },
  {
    id: 'frostproof',
    name: 'Frostproof',
    tags: ['magical', 'tough'],
    about: 'Ice and cold hurt you only half as much as they hurt other people.',
    often: 'always',
    like: 'a Dragonborn’s Damage Resistance',
    text: 'You have Resistance to Cold damage.',
  },
  {
    id: 'never-say-die',
    name: 'Never Say Die',
    tags: ['tough', 'spooky'],
    about: 'When a hit should knock you out, you stay on your feet with 1 Hit Point left.',
    often: 'once',
    like: 'an Orc’s Relentless Endurance',
    text: `When you are reduced to 0 Hit Points but not killed outright, you can drop to 1 Hit Point instead.${ONCE}`,
  },
  {
    id: 'burst-of-speed',
    name: 'Burst of Speed',
    tags: ['quick', 'animal'],
    about: 'Run twice as far on your turn, and still have time to do something else, such as attack.',
    often: 'few',
    like: 'an Orc’s Adrenaline Rush',
    text: `You can take the Dash action as a Bonus Action.${A_FEW_TIMES}`,
  },
  {
    id: 'long-legs',
    name: 'Long Legs',
    tags: ['quick', 'animal'],
    about: 'You can go 5 feet further than usual on every turn.',
    often: 'always',
    like: 'a Goliath’s Speed of 35',
    text: 'Your Speed increases by 5 feet.',
    effects: [{ kind: 'bonus', target: 'speed', value: 5 }],
  },
  {
    id: 'climber',
    name: 'Climber',
    tags: ['animal', 'sneaky', 'quick'],
    about: 'You climb walls and trees as fast as you walk. Most people climb at half their speed.',
    often: 'always',
    text: 'You have a Climb Speed equal to your Speed.',
  },
  {
    id: 'swimmer',
    name: 'Swimmer',
    tags: ['animal'],
    about: 'You swim as fast as you walk, and can stay underwater for 15 minutes.',
    often: 'always',
    text: 'You have a Swim Speed equal to your Speed, and you can hold your breath for 15 minutes.',
  },
  {
    id: 'take-wing',
    name: 'Take Wing',
    tags: ['animal', 'magical'],
    about: 'Spread your wings and fly for 10 minutes. Flying is so strong that you have to wait for it until level 5.',
    often: 'once',
    like: 'a Dragonborn’s Draconic Flight',
    level: 5,
    text: `When you reach character level 5, you can fly for a short time. As a Bonus Action, you spread wings that last for 10 minutes or until you fold them away (no action required) or have the Incapacitated condition. During that time, you have a Fly Speed equal to your Speed.${ONCE}`,
  },
  {
    id: 'claws',
    name: 'Claws',
    tags: ['animal', 'spooky'],
    about: 'You always have a weapon with you: your own sharp claws.',
    often: 'always',
    text: 'You have sharp claws. When you hit with your Unarmed Strike and deal damage, you can deal Slashing damage equal to 1d6 plus your Strength modifier instead of the normal damage of the Unarmed Strike.',
  },
  {
    id: 'sharp-nose',
    name: 'Sharp Nose',
    tags: ['animal', 'clever'],
    about: 'You sniff out things that others miss. You are good at noticing what is hidden.',
    often: 'always',
    like: 'an Elf’s Keen Senses',
    text: 'You have proficiency in the Perception skill.',
    effects: skill('perception'),
  },
  {
    id: 'slip-through',
    name: 'Slip Through',
    tags: ['sneaky', 'quick'],
    about: 'Dart between the legs of anyone bigger than you, even an enemy who is blocking the way.',
    often: 'always',
    like: 'a Halfling’s Halfling Nimbleness',
    text: 'You can move through the space of any creature that is at least one size larger than you, but you can’t stop in the same space.',
  },
  {
    id: 'light-feet',
    name: 'Light Feet',
    tags: ['sneaky', 'quick'],
    about: 'You hardly make a sound. You are good at hiding and creeping about.',
    often: 'always',
    like: 'an Elf’s Keen Senses',
    text: 'You have proficiency in the Stealth skill.',
    effects: skill('stealth'),
  },
  {
    id: 'vanish',
    name: 'Vanish',
    tags: ['sneaky', 'magical', 'spooky'],
    about: 'Turn invisible for a moment, to get away or creep up on someone. You can be seen again once you attack.',
    often: 'once',
    text: `As a Bonus Action, you give yourself the Invisible condition until the end of your next turn. The condition ends early immediately after you make an attack roll, deal damage, or cast a spell.${ONCE}`,
  },
  {
    id: 'puzzle-solver',
    name: 'Puzzle Solver',
    tags: ['clever'],
    about: 'You are good at finding clues and working out what they mean.',
    often: 'always',
    like: 'an Elf’s Keen Senses',
    text: 'You have proficiency in the Investigation skill.',
    effects: skill('investigation'),
  },
  {
    id: 'handy',
    name: 'Handy',
    tags: ['clever', 'made'],
    about: 'You are good at putting small things together, such as a bell, a lock or a lantern.',
    often: 'always',
    text: 'You have proficiency with Tinker’s Tools.',
    effects: [{ kind: 'training', training: { tools: ['Tinker’s Tools'] } }],
  },
  {
    id: 'stubborn-mind',
    name: 'Stubborn Mind',
    tags: ['clever', 'magical'],
    about: 'It is hard to put a charm on you. When someone tries, you roll two dice to resist and use the higher one.',
    often: 'always',
    like: 'an Elf’s Fey Ancestry',
    text: 'You have Advantage on saving throws you make to avoid or end the Charmed condition.',
  },
  {
    id: 'brave-heart',
    name: 'Brave Heart',
    tags: ['friendly', 'tough'],
    about: 'It is hard to frighten you. When something tries, you roll two dice to resist and use the higher one.',
    often: 'always',
    like: 'a Halfling’s Brave',
    text: 'You have Advantage on saving throws you make to avoid or end the Frightened condition.',
  },
  {
    id: 'lucky',
    name: 'Lucky',
    tags: ['friendly', 'clever'],
    about: 'When you roll a 1 on the twenty-sided die, you can roll it again.',
    often: 'always',
    like: 'a Halfling’s Luck',
    // Word for word, so that a copied Halfling's d20 isn't taken for damage dice when the species is looked over.
    text: 'When you roll a 1 on the d20 of a D20 Test, you can reroll the die, and you must use the new roll.',
  },
  {
    id: 'friendly-face',
    name: 'Friendly Face',
    tags: ['friendly'],
    about: 'People like you straight away. You are good at talking them into things.',
    often: 'always',
    like: 'an Elf’s Keen Senses',
    text: 'You have proficiency in the Persuasion skill.',
    effects: skill('persuasion'),
  },
  {
    id: 'helping-hand',
    name: 'Helping Hand',
    tags: ['friendly', 'clever'],
    about: 'When a friend’s roll goes wrong, help them. They add a small die to it, and it may go right after all.',
    often: 'few',
    text: `When an ally within 30 feet of you fails a D20 Test, you can take a Reaction to help them. The ally rolls 1d4 and adds the number rolled to the d20, potentially turning the failure into a success.${A_FEW_TIMES}`,
  },
  {
    id: 'talk-to-animals',
    name: 'Talk to Animals',
    tags: ['friendly', 'animal', 'plant'],
    about: 'Chat with animals for 10 minutes. Ask a mouse what it has seen today!',
    often: 'few',
    like: 'a Forest Gnome’s Speak with Animals',
    text: `As a Magic action, you gain the ability to talk with Beasts for 10 minutes. During that time, you understand Beasts, and they understand you. Most Beasts can tell you only about simple things, such as nearby places and creatures they have noticed in the past day.${A_FEW_TIMES}`,
  },
  {
    id: 'glow',
    name: 'Glow',
    tags: ['magical', 'made'],
    about: 'Light up like a lantern whenever you want, and go dark again when you don’t.',
    often: 'always',
    text: 'As a Bonus Action, you start to glow or stop glowing. While you glow, you shed Bright Light in a 10-foot radius and Dim Light for an additional 10 feet.',
  },
  {
    id: 'mighty-breath',
    name: 'Mighty Breath',
    tags: ['magical', 'spooky'],
    about: 'Breathe out fire, frost or something stranger, and hurt everyone just in front of you. You choose what it is.',
    often: 'few',
    like: 'a Dragonborn’s Breath Weapon',
    text: `When you take the Attack action on your turn, you can replace one of your attacks with a mighty breath in a 15-foot Cone. Each creature in that area must make a Dexterity saving throw (DC 8 plus your Constitution modifier and Proficiency Bonus). On a failed save, a creature takes 1d10 Fire damage. On a successful save, a creature takes half as much damage. This damage increases by 1d10 when you reach character levels 5 (2d10), 11 (3d10), and 17 (4d10).${A_FEW_TIMES}`,
    pick: [
      { name: 'Fire', about: 'Hot flames.' },
      { name: 'Cold', about: 'Ice and frost.' },
      { name: 'Lightning', about: 'Crackling sparks.' },
      { name: 'Acid', about: 'Slime that burns.' },
      { name: 'Poison', about: 'Nasty green gas.' },
      { name: 'Thunder', about: 'A terribly loud noise.' },
    ],
    column: { name: 'Damage', values: { 1: '1d10', 5: '2d10', 11: '3d10', 17: '4d10' } },
  },
  {
    id: 'grabbing-roots',
    name: 'Grabbing Roots',
    tags: ['plant', 'magical'],
    about: 'When you hit someone, roots grab their feet and hold them where they are for a moment.',
    often: 'few',
    like: 'a Goliath’s Frost’s Chill',
    text: `When you hit a creature with an attack roll, you can make roots grab it. The target’s Speed is 0 until the start of your next turn.${A_FEW_TIMES}`,
  },
  {
    id: 'sun-eater',
    name: 'Sun Eater',
    tags: ['plant'],
    about: 'Sit in the sun for an hour, and you won’t need any food that day.',
    often: 'always',
    like: 'an Elf’s Trance',
    text: 'If you spend at least 1 hour in sunlight, that counts as all the food you need for the day. You still need water.',
  },
  {
    id: 'prickly',
    name: 'Prickly',
    tags: ['plant', 'animal', 'tough'],
    about: 'You have thorns or spines. Anyone who hits you from close by may get hurt too.',
    often: 'few',
    like: 'a Goliath’s Storm’s Thunder',
    text: `When a creature within 5 feet of you hits you with an attack roll, you can take a Reaction to deal 1d6 Piercing damage to that creature.${A_FEW_TIMES}`,
  },
  {
    id: 'strong-back',
    name: 'Strong Back',
    tags: ['tough', 'made'],
    about: 'You can carry as much as someone a whole size bigger than you.',
    often: 'always',
    like: 'a Goliath’s Powerful Build',
    text: 'You count as one size larger when determining your carrying capacity.',
  },
];

/** Those that share the most tags first, otherwise in the order of IDEAS. */
export function ideasFor(tags: Tag[]): { fitting: Idea[]; others: Idea[] } {
  const shared = (idea: Idea) => idea.tags.filter((t) => tags.includes(t)).length;
  return {
    // Sorting keeps the order of those that share as many.
    fitting: IDEAS.filter((i) => shared(i) > 0).sort((a, b) => shared(b) - shared(a)),
    others: IDEAS.filter((i) => shared(i) === 0),
  };
}

/** With the kind of damage that he picked, if there is one to pick. */
export function textOf({ text, pick: [first] = [] }: Idea, picked = first?.name): string {
  return first ? text.replace(`${first.name} damage`, `${picked} damage`) : text;
}

/** `picked` is the name of one of the kinds in `pick`. */
export function featureOf(idea: Idea, picked?: string): Feature {
  const { name, level = 1, often, effects, column } = idea;
  const text = textOf(idea, picked);
  const tracker = trackerFor(often);
  return {
    id: newInnerId(),
    name,
    level,
    text,
    ...(column && { column: structuredClone(column) }),
    ...(effects && { effects: structuredClone(effects) }),
    ...(tracker && { tracker }),
  };
}

/** The idea this trait came from: the same name, whatever else he has changed. */
export const ideaOf = (f: Feature): Idea | undefined => IDEAS.find((i) => i.name === f.name);

/** The same, apart from ids, which are new each time. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => key !== 'id');
  return keys.every((key) => isSame(a[key as keyof typeof a], b[key as keyof typeof b]));
}

/** Whether taking this trait off loses nothing, as adding the idea again gives the same. */
export const isAsMade = (f: Feature, idea: Idea): boolean =>
  (idea.pick ?? [undefined]).some((kind) => isSame(f, featureOf(idea, kind?.name)));
