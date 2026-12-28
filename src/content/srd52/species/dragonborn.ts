import type { Option, Species } from '../../../rules/types';

/** The Draconic Ancestors table: each option's text is its damage type. */
const ancestor = (id: string, name: string, damageType: string): Option => ({ id, name, text: damageType });

export const dragonborn: Species = {
  id: 'dragonborn',
  name: 'Dragonborn',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Medium',
  speed: 30,
  choices: [],
  features: [
    {
      id: 'draconic-ancestry',
      name: 'Draconic Ancestry',
      level: 1,
      text: 'Your lineage stems from a dragon progenitor. Choose the kind of dragon from the Draconic Ancestors table. Your choice affects your Breath Weapon and Damage Resistance traits as well as your appearance.',
      choices: [
        {
          id: 'draconic-ancestry',
          label: 'Draconic Ancestry',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            ancestor('black', 'Black', 'Acid'),
            ancestor('blue', 'Blue', 'Lightning'),
            ancestor('brass', 'Brass', 'Fire'),
            ancestor('bronze', 'Bronze', 'Lightning'),
            ancestor('copper', 'Copper', 'Acid'),
            ancestor('gold', 'Gold', 'Fire'),
            ancestor('green', 'Green', 'Poison'),
            ancestor('red', 'Red', 'Fire'),
            ancestor('silver', 'Silver', 'Cold'),
            ancestor('white', 'White', 'Cold'),
          ],
        },
      ],
    },
    {
      id: 'breath-weapon',
      name: 'Breath Weapon',
      level: 1,
      text: [
        'When you take the Attack action on your turn, you can replace one of your attacks with an exhalation of magical energy in either a 15-foot Cone or a 30-foot Line that is 5 feet wide (choose the shape each time). Each creature in that area must make a Dexterity saving throw (DC 8 plus your Constitution modifier and Proficiency Bonus). On a failed save, a creature takes 1d10 damage of the type determined by your Draconic Ancestry trait. On a successful save, a creature takes half as much damage. This damage increases by 1d10 when you reach character levels 5 (2d10), 11 (3d10), and 17 (4d10).',
        'You can use this Breath Weapon a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.',
      ].join('\n'),
      column: { name: 'Damage', values: { 1: '1d10', 5: '2d10', 11: '3d10', 17: '4d10' } },
      tracker: {
        id: 'breath-weapon', name: 'Breath Weapon', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
      },
    },
    {
      id: 'damage-resistance',
      name: 'Damage Resistance',
      level: 1,
      text: 'You have Resistance to the damage type determined by your Draconic Ancestry trait.',
    },
    {
      id: 'darkvision',
      name: 'Darkvision',
      level: 1,
      text: 'You have Darkvision with a range of 60 feet.',
    },
    {
      id: 'draconic-flight',
      name: 'Draconic Flight',
      level: 5,
      text: 'When you reach character level 5, you can channel draconic magic to give yourself temporary flight. As a Bonus Action, you sprout spectral wings on your back that last for 10 minutes or until you retract the wings (no action required) or have the Incapacitated condition. During that time, you have a Fly Speed equal to your Speed. Your wings appear to be made of the same energy as your Breath Weapon. Once you use this trait, you can’t use it again until you finish a Long Rest.',
      tracker: { id: 'draconic-flight', name: 'Draconic Flight', max: 1, shortRest: 0, longRest: 'all' },
    },
  ],
};
