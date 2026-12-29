import type { Species } from '../../../rules/types';

export const goliath: Species = {
  id: 'goliath',
  name: 'Goliath',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Medium',
  speed: 35,
  choices: [],
  features: [
    {
      id: 'giant-ancestry',
      name: 'Giant Ancestry',
      level: 1,
      text: 'You are descended from Giants. Choose one of the following benefits—a supernatural boon from your ancestry; you can use the chosen benefit a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest:',
      tracker: { id: 'giant-ancestry', name: 'Giant Ancestry', max: 'proficiencyBonus', shortRest: 0, longRest: 'all' },
      choices: [
        {
          id: 'giant-ancestry',
          label: 'Giant Ancestry',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'cloud',
              name: 'Cloud’s Jaunt (Cloud Giant)',
              text: 'As a Bonus Action, you magically teleport up to 30 feet to an unoccupied space you can see.',
            },
            {
              id: 'fire',
              name: 'Fire’s Burn (Fire Giant)',
              text: 'When you hit a target with an attack roll and deal damage to it, you can also deal 1d10 Fire damage to that target.',
            },
            {
              id: 'frost',
              name: 'Frost’s Chill (Frost Giant)',
              text: 'When you hit a target with an attack roll and deal damage to it, you can also deal 1d6 Cold damage to that target and reduce its Speed by 10 feet until the start of your next turn.',
            },
            {
              id: 'hill',
              name: 'Hill’s Tumble (Hill Giant)',
              text: 'When you hit a Large or smaller creature with an attack roll and deal damage to it, you can give that target the Prone condition.',
            },
            {
              id: 'stone',
              name: 'Stone’s Endurance (Stone Giant)',
              text: 'When you take damage, you can take a Reaction to roll 1d12. Add your Constitution modifier to the number rolled and reduce the damage by that total.',
            },
            {
              id: 'storm',
              name: 'Storm’s Thunder (Storm Giant)',
              text: 'When you take damage from a creature within 60 feet of you, you can take a Reaction to deal 1d8 Thunder damage to that creature.',
            },
          ],
        },
      ],
    },
    {
      id: 'large-form',
      name: 'Large Form',
      level: 5,
      text: 'Starting at character level 5, you can change your size to Large as a Bonus Action if you’re in a big enough space. This transformation lasts for 10 minutes or until you end it (no action required). For that duration, you have Advantage on Strength checks, and your Speed increases by 10 feet. Once you use this trait, you can’t use it again until you finish a Long Rest.',
      tracker: { id: 'large-form', name: 'Large Form', max: 1, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'powerful-build',
      name: 'Powerful Build',
      level: 1,
      text: 'You have Advantage on any ability check you make to end the Grappled condition. You also count as one size larger when determining your carrying capacity.',
    },
  ],
};
