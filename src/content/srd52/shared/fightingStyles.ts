import type { Option } from '../../../rules/types';

/** The Fighting Style feats. */
export const fightingStyles: Option[] = [
  {
    id: 'archery',
    name: 'Archery',
    text: 'You gain a +2 bonus to attack rolls you make with Ranged weapons.',
  },
  {
    id: 'defense',
    name: 'Defense',
    text: 'While you’re wearing Light, Medium, or Heavy armor, you gain a +1 bonus to Armor Class.',
    effects: [{ kind: 'bonus', target: 'ac', value: 1, when: 'armored' }],
  },
  {
    id: 'great-weapon-fighting',
    name: 'Great Weapon Fighting',
    text: 'When you roll damage for an attack you make with a Melee weapon that you are holding with two hands, you can treat any 1 or 2 on a damage die as a 3. The weapon must have the Two-Handed or Versatile property to gain this benefit.',
  },
  {
    id: 'two-weapon-fighting',
    name: 'Two-Weapon Fighting',
    text: 'When you make an extra attack as a result of using a weapon that has the Light property, you can add your ability modifier to the damage of that attack if you aren’t already adding it to the damage.',
  },
];

/** What a class may offer beside those: a style that teaches two cantrips from the list of another class. */
export const cantripStyle = (id: string, name: string, text: string, list: string): Option => ({
  id,
  name,
  text,
  choices: [
    {
      id: 'cantrips',
      label: `${name} cantrips`,
      count: { 1: 2 },
      kind: 'spell',
      options: [],
      spells: { lists: { 1: [list] }, min: 0, max: 0 },
    },
  ],
});
