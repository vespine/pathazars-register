// The sizes, types, dangers, speeds and kinds of hurt that the guide offers, each with what it means.

import { DANGER_WORDS } from '../byDanger';
import type { CreatureType, DamageType, Danger, Monster, Size } from '../model';
import type { MonsterTag } from './tags';

export interface MonsterCard<T> {
  value: T;
  name: string;
  about: string;
}

/** What each is compared with is that size in SRD 5.2.1. */
export const SIZE_CARDS: MonsterCard<Size>[] = [
  { value: 'Tiny', name: 'Tiny', about: 'Like a cat. It would fit in a bag, if it wanted to.' },
  { value: 'Small', name: 'Small', about: 'Like a goblin. It comes up to your belt.' },
  { value: 'Medium', name: 'Medium', about: 'Like a person, or a wolf.' },
  { value: 'Large', name: 'Large', about: 'Like a horse. 2 squares by 2 on the map.' },
  { value: 'Huge', name: 'Huge', about: 'Like an elephant. 3 squares by 3 on the map.' },
  { value: 'Gargantuan', name: 'Gargantuan', about: 'Like a kraken. 4 squares by 4 on the map, or more. Clear the table.' },
];

type TypeCard = MonsterCard<CreatureType> & { tags: MonsterTag[] };
const type = (value: CreatureType, about: string, ...tags: MonsterTag[]): TypeCard => ({ value, name: value, about, tags });

/** The rules' fourteen, the ones that suit most ideas first. */
const TYPE_CARDS: TypeCard[] = [
  type('Beast', 'An animal, even a giant one.', 'furry', 'feathered', 'scaly'),
  type('Monstrosity', 'A strange, made-up sort of animal, like an owlbear.', 'furry', 'feathered', 'scaly', 'terrifying'),
  type('Ooze', 'Living slime.', 'slimy'),
  type('Plant', 'A plant or a fungus that gets about.', 'plant'),
  type('Undead', 'Dead, but still up. Ghosts and skeletons.', 'dead'),
  type('Construct', 'Something that somebody made, by magic.', 'made'),
  type('Dragon', 'A dragon, or one of the family.', 'scaly'),
  type('Fey', 'Magical and wild, like a goblin or a dryad.', 'elsewhere', 'sneaky', 'silly'),
  type('Elemental', 'Made of fire, water, air or earth.', 'elsewhere'),
  type('Fiend', 'Wicked, from somewhere hot and nasty, like a demon.', 'elsewhere', 'terrifying'),
  type('Aberration', 'Very, very odd. Nothing like it lives here.', 'elsewhere', 'terrifying'),
  type('Celestial', 'From the heavens, like an angel or a pegasus.', 'elsewhere', 'feathered'),
  type('Giant', 'Like a person, but far too tall.'),
  type('Humanoid', 'A person of some kind, like a pirate or a wizard.'),
];
const SHOWN_FIRST = 6;

/** Those that suit his words first, and then the usual ones. The rest are behind a button. */
export function typeCardsFor(tags: MonsterTag[]): { first: TypeCard[]; more: TypeCard[] } {
  const shared = (t: TypeCard) => t.tags.filter((tag) => tags.includes(tag)).length;
  const sorted = [...TYPE_CARDS].sort((a, b) => shared(b) - shared(a));
  const shown = Math.max(SHOWN_FIRST, sorted.filter((t) => shared(t) > 0).length);
  return { first: sorted.slice(0, shown), more: sorted.slice(shown) };
}

/** By the first danger of each. */
const DANGER_ABOUT: Partial<Record<Danger, string>> = {
  '0': 'It might get you wet. Good for a joke, or a pet.',
  '1/8': 'One hero can shoo it off. Bring ten.',
  '1': 'A proper fight for brand-new heroes.',
  '3': 'Heroes who have done this before will still have to think.',
  '5': 'A big fight, for heroes with a few adventures behind them.',
  '11': 'Only famous heroes should try.',
  '17': 'There is nothing much worse than this. That is the point.',
};
/** The one to begin with, where that isn't the first. */
const BEGIN: Partial<Record<Danger, Danger>> = { '1/8': '1/4' };

export interface DangerCard {
  name: string;
  /** The rules' own number for it. */
  badge: string;
  about: string;
  dangers: Danger[];
  /** The one to begin with. */
  begin: Danger;
}

export const DANGER_CARDS: DangerCard[] = DANGER_WORDS.map(({ words, dangers }) => {
  const [first, last] = [dangers[0]!, dangers.at(-1)!];
  const range = last === '30' ? `${first} or more` : first === last ? first : `${first} to ${last}`;
  return { name: words, badge: `CR ${range}`, about: DANGER_ABOUT[first]!, dangers, begin: BEGIN[first] ?? first };
});

/** The kinds that the rules have, with their examples in our words. */
export const DAMAGE_CARDS: MonsterCard<DamageType>[] = [
  { value: 'Acid', name: 'Acid', about: 'Juice that eats through your boots.' },
  { value: 'Bludgeoning', name: 'Bludgeoning', about: 'Being bashed, squashed or sat on.' },
  { value: 'Cold', name: 'Cold', about: 'Ice, and water that is nearly ice.' },
  { value: 'Fire', name: 'Fire', about: 'Hot. Very hot. Ow.' },
  { value: 'Force', name: 'Force', about: 'Pure magic, with nothing else in it.' },
  { value: 'Lightning', name: 'Lightning', about: 'Electricity. Your hair stands up. You don’t.' },
  { value: 'Necrotic', name: 'Necrotic', about: 'It sucks the life out of you.' },
  { value: 'Piercing', name: 'Piercing', about: 'Teeth, spikes, and anything else with a point.' },
  { value: 'Poison', name: 'Poison', about: 'Venom, or a really bad gas.' },
  { value: 'Psychic', name: 'Psychic', about: 'It hurts inside your head.' },
  { value: 'Radiant', name: 'Radiant', about: 'Holy light, much too bright.' },
  { value: 'Slashing', name: 'Slashing', about: 'Claws, blades, and anything else that cuts.' },
  { value: 'Thunder', name: 'Thunder', about: 'A noise so loud that it hurts.' },
];

/** How far it walks in one turn, in feet. */
export const WALK_CARDS: MonsterCard<number>[] = [
  { value: 0, name: 'It doesn’t', about: 'It stays where it is, or gets about some other way.' },
  { value: 20, name: 'Slowly', about: '20 feet in a turn. You could stroll away from it.' },
  { value: 30, name: 'As fast as you', about: '30 feet in a turn, like most heroes.' },
  { value: 40, name: 'Faster than you', about: '40 feet in a turn, like a wolf.' },
  { value: 50, name: 'Much faster than you', about: '50 feet in a turn. Don’t bother running.' },
];

type OtherSpeed = Exclude<keyof Monster['speeds'], 'walk'>;

/** The other ways to get about, each with how far most of the rules' monsters go that have it. */
export const MOVE_CARDS: { value: OtherSpeed; name: string; feet: number }[] = [
  { value: 'fly', name: 'It flies', feet: 60 },
  { value: 'swim', name: 'It swims', feet: 40 },
  { value: 'climb', name: 'It climbs', feet: 30 },
  { value: 'burrow', name: 'It digs', feet: 30 },
];

/** How often it can do something, as the rules have it. */
export const OFTEN_CARDS: (MonsterCard<'always' | 'recharge' | 'once' | 'three'>)[] = [
  { value: 'always', name: 'Whenever it likes', about: 'Every turn, if it wants to.' },
  {
    value: 'recharge',
    name: 'It needs a moment',
    about: 'After it’s done it, roll a d6 at the start of each of its turns. On a 5 or 6 it is ready again.',
  },
  { value: 'once', name: 'Once a day', about: 'One go. Make it a good one.' },
  { value: 'three', name: 'Three times a day', about: 'Three goes, and then not until tomorrow.' },
];
