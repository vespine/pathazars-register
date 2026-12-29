import type { Species } from '../../../rules/types';

export const halfling: Species = {
  id: 'halfling',
  name: 'Halfling',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Small',
  speed: 30,
  choices: [],
  features: [
    {
      id: 'brave',
      name: 'Brave',
      level: 1,
      text: 'You have Advantage on saving throws you make to avoid or end the Frightened condition.',
    },
    {
      id: 'halfling-nimbleness',
      name: 'Halfling Nimbleness',
      level: 1,
      text: 'You can move through the space of any creature that is a size larger than you, but you can’t stop in the same space.',
    },
    {
      id: 'luck',
      name: 'Luck',
      level: 1,
      text: 'When you roll a 1 on the d20 of a D20 Test, you can reroll the die, and you must use the new roll.',
    },
    {
      id: 'naturally-stealthy',
      name: 'Naturally Stealthy',
      level: 1,
      text: 'You can take the Hide action even when you are obscured only by a creature that is at least one size larger than you.',
    },
  ],
};
