import type { Background } from '../../../rules/types';
import { abilityOptions } from '../shared/abilities';
import { alert } from '../shared/feats';

export const criminal: Background = {
  id: 'criminal',
  name: 'Criminal',
  edition: '5.5e',
  source: 'srd',
  skills: ['sleight-of-hand', 'stealth'],
  tools: ['Thieves’ Tools'],
  features: [alert],
  choices: [
    {
      id: 'ability-scores',
      label: 'Criminal ability scores',
      count: { 1: 3 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: abilityOptions('dex', 'con', 'int'),
    },
    {
      id: 'equipment',
      label: 'Criminal starting equipment',
      count: { 1: 1 },
      kind: 'equipment',
      options: [
        { id: 'a', name: 'A', text: '2 Daggers, Thieves’ Tools, Crowbar, 2 Pouches, Traveler’s Clothes, 16 GP' },
        { id: 'b', name: 'B', text: '50 GP' },
      ],
    },
  ],
};
