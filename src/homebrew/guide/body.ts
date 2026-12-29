// The size, speed and creature types the guide offers, each with what it means in play.

import type { Tag } from './tags';

export interface BodyCard<T> {
  value: T;
  name: string;
  about: string;
  /** What most of the included species have. */
  usual?: true;
}

export const SIZES: BodyCard<string>[] = [
  { value: 'Small', name: 'Small', about: 'Up to a grown-up’s waist, like a Halfling. A big dog could carry you!' },
  { value: 'Medium', name: 'Medium', about: 'As big as a grown-up, or nearly. Like an Elf or a Dwarf.', usual: true },
  { value: 'Tiny', name: 'Tiny', about: 'As small as a cat. You can carry only half as much. No included species is this small.' },
  { value: 'Large', name: 'Large', about: 'As big as a horse. You fill four squares on the map, and can carry twice as much. No included species is this big.' },
];

export const SPEEDS: BodyCard<number>[] = [
  { value: 25, name: '25 feet', about: 'A bit slow. 5 squares on the map in one turn.' },
  { value: 30, name: '30 feet', about: '6 squares on the map in one turn.', usual: true },
  { value: 35, name: '35 feet', about: 'A bit quick, like a Goliath. 7 squares on the map in one turn.' },
];

type TypeCard = BodyCard<string> & { tag?: Tag };
const type = (value: string, about: string, tag?: Tag): TypeCard => ({ value, name: value, about, tag });

/** The SRD's fourteen. */
export const CREATURE_TYPES: TypeCard[] = [
  { ...type('Humanoid', 'A person of some kind, like an Elf or a Dwarf.'), usual: true },
  type('Beast', 'An animal. The spell Speak with Animals lets people talk with you.', 'animal'),
  type('Plant', 'A plant that walks and talks. Look out for the spell Blight: you can’t resist it.', 'plant'),
  type('Construct', 'Something that was made. Look out for the spell Shatter: it is harder for you to resist.', 'made'),
  type('Undead', 'Dead, but still up and about, like a skeleton. A Cleric can make you run away.', 'spooky'),
  type('Fey', 'Magical folk, like fairies. The spell Detect Evil and Good shows where you are.', 'magical'),
  type('Dragon', 'A real dragon, or one of its family.'),
  type('Giant', 'Big and strong, like an ogre.'),
  type('Elemental', 'Made of fire, water, air or earth.'),
  type('Celestial', 'From the heavens, like an angel.'),
  type('Fiend', 'Wicked, like a demon or a devil.'),
  type('Monstrosity', 'A strange monster, like an owlbear.'),
  type('Ooze', 'Living slime.'),
  type('Aberration', 'Something very odd, from very far away.'),
];
const SHOWN_FIRST = 6;

/** Humanoid, then those that fit his tags, then other common ones. The rest are behind a button. */
export function typesFor(tags: Tag[]): { first: TypeCard[]; more: TypeCard[] } {
  const [humanoid, ...others] = CREATURE_TYPES.slice(0, SHOWN_FIRST);
  const fits = (t: TypeCard) => t.tag !== undefined && tags.includes(t.tag);
  return {
    first: [humanoid!, ...others.filter(fits), ...others.filter((t) => !fits(t))],
    more: CREATURE_TYPES.slice(SHOWN_FIRST),
  };
}
