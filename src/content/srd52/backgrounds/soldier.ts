import type { Background } from '../../../rules/types';
import { abilityOptions } from '../shared/abilities';
import { savageAttacker } from '../shared/feats';
import { gamingSets } from '../shared/tools';

export const soldier: Background = {
  id: 'soldier',
  name: 'Soldier',
  edition: '5.5e',
  source: 'srd',
  skills: ['athletics', 'intimidation'],
  // The only tool is the Gaming Set, which is chosen below.
  tools: [],
  features: [savageAttacker],
  choices: [
    {
      id: 'ability-scores',
      label: 'Soldier ability scores',
      count: { 1: 3 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: abilityOptions('str', 'dex', 'con'),
    },
    {
      id: 'gaming-set',
      label: 'Gaming Set',
      count: { 1: 1 },
      kind: 'tool',
      options: gamingSets,
    },
    {
      id: 'equipment',
      label: 'Soldier starting equipment',
      count: { 1: 1 },
      kind: 'equipment',
      options: [
        { id: 'a', name: 'A', text: 'Spear, Shortbow, 20 Arrows, Gaming Set, Healer’s Kit, Quiver, Traveler’s Clothes, 14 GP' },
        { id: 'b', name: 'B', text: '50 GP' },
      ],
    },
  ],
};
