import type { Species } from '../../../rules/types';

export const orc: Species = {
  id: 'orc',
  name: 'Orc',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Medium',
  speed: 30,
  choices: [],
  features: [
    {
      id: 'adrenaline-rush',
      name: 'Adrenaline Rush',
      level: 1,
      text: [
        'You can take the Dash action as a Bonus Action. When you do so, you gain a number of Temporary Hit Points equal to your Proficiency Bonus.',
        'You can use this trait a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Short or Long Rest.',
      ].join('\n'),
      tracker: {
        id: 'adrenaline-rush', name: 'Adrenaline Rush', max: 'proficiencyBonus', shortRest: 'all', longRest: 'all',
      },
    },
    {
      id: 'darkvision',
      name: 'Darkvision',
      level: 1,
      text: 'You have Darkvision with a range of 120 feet.',
    },
    {
      id: 'relentless-endurance',
      name: 'Relentless Endurance',
      level: 1,
      text: 'When you are reduced to 0 Hit Points but not killed outright, you can drop to 1 Hit Point instead. Once you use this trait, you can’t do so again until you finish a Long Rest.',
      tracker: { id: 'relentless-endurance', name: 'Relentless Endurance', max: 1, shortRest: 0, longRest: 'all' },
    },
  ],
};
