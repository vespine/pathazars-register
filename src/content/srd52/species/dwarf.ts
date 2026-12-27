import type { Species } from '../../../rules/types';

export const dwarf: Species = {
  id: 'dwarf',
  name: 'Dwarf',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Medium',
  speed: 30,
  choices: [],
  features: [
    {
      id: 'darkvision',
      name: 'Darkvision',
      level: 1,
      text: 'You have Darkvision with a range of 120 feet.',
    },
    {
      id: 'dwarven-resilience',
      name: 'Dwarven Resilience',
      level: 1,
      text: 'You have Resistance to Poison damage. You also have Advantage on saving throws you make to avoid or end the Poisoned condition.',
    },
    {
      id: 'dwarven-toughness',
      name: 'Dwarven Toughness',
      level: 1,
      text: 'Your Hit Point maximum increases by 1, and it increases by 1 again whenever you gain a level.',
      effects: [{ kind: 'bonus', target: 'hpPerLevel', value: 1 }],
    },
    {
      id: 'stonecunning',
      name: 'Stonecunning',
      level: 1,
      text: [
        'As a Bonus Action, you gain Tremorsense with a range of 60 feet for 10 minutes. You must be on a stone surface or touching a stone surface to use this Tremorsense. The stone can be natural or worked.',
        'You can use this Bonus Action a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.',
      ].join('\n'),
      tracker: {
        id: 'stonecunning', name: 'Stonecunning', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
      },
    },
  ],
};
