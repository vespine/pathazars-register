import type { Background } from '../../../rules/types';
import { abilityOptions } from '../shared/abilities';
import { magicInitiate } from '../shared/feats';

export const sage: Background = {
  id: 'sage',
  name: 'Sage',
  edition: '5.5e',
  source: 'srd',
  skills: ['arcana', 'history'],
  tools: ['Calligrapher’s Supplies'],
  features: [magicInitiate('wizard')],
  choices: [
    {
      id: 'ability-scores',
      label: 'Sage ability scores',
      count: { 1: 3 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: abilityOptions('con', 'int', 'wis'),
    },
    {
      id: 'equipment',
      label: 'Sage starting equipment',
      count: { 1: 1 },
      kind: 'equipment',
      options: [
        { id: 'a', name: 'A', text: 'Quarterstaff, Calligrapher’s Supplies, Book (history), Parchment (8 sheets), Robe, 8 GP' },
        { id: 'b', name: 'B', text: '50 GP' },
      ],
    },
  ],
};
