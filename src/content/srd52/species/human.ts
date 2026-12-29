import type { Species } from '../../../rules/types';
import { originFeats } from '../shared/feats';
import { sizeChoice } from '../shared/lineages';
import { skillOptions } from '../shared/skills';

export const human: Species = {
  id: 'human',
  name: 'Human',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  // Blank until he chooses it.
  size: '',
  speed: 30,
  choices: [sizeChoice('about 4–7 feet tall', 'about 2–4 feet tall')],
  features: [
    {
      id: 'resourceful',
      name: 'Resourceful',
      level: 1,
      text: 'You gain Heroic Inspiration whenever you finish a Long Rest.',
    },
    {
      id: 'skillful',
      name: 'Skillful',
      level: 1,
      text: 'You gain proficiency in one skill of your choice.',
      choices: [{ id: 'skillful', label: 'Skillful', count: { 1: 1 }, kind: 'skill', options: skillOptions() }],
    },
    {
      id: 'versatile',
      name: 'Versatile',
      level: 1,
      text: 'You gain an Origin feat of your choice (see “Feats”). Skilled is recommended.',
      choices: [
        {
          id: 'versatile',
          label: 'Versatile',
          count: { 1: 1 },
          kind: 'plain',
          // So that a feat of his background isn’t offered.
          distinct: 'feat',
          options: originFeats,
          note: 'Skilled is recommended.',
        },
      ],
    },
  ],
};
