import type { Background } from '../../../rules/types';
import { abilityOptions } from '../shared/abilities';
import { magicInitiate } from '../shared/feats';

export const acolyte: Background = {
  id: 'acolyte',
  name: 'Acolyte',
  edition: '5.5e',
  source: 'srd',
  skills: ['insight', 'religion'],
  tools: ['Calligrapher’s Supplies'],
  features: [magicInitiate('cleric')],
  choices: [
    {
      id: 'ability-scores',
      label: 'Acolyte ability scores',
      count: { 1: 3 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: abilityOptions('int', 'wis', 'cha'),
    },
    {
      id: 'equipment',
      label: 'Acolyte starting equipment',
      count: { 1: 1 },
      kind: 'equipment',
      options: [
        { id: 'a', name: 'A', text: 'Calligrapher’s Supplies, Book (prayers), Holy Symbol, Parchment (10 sheets), Robe, 8 GP' },
        { id: 'b', name: 'B', text: '50 GP' },
      ],
    },
  ],
};
