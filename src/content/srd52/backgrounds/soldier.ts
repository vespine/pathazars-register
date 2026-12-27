import type { Background } from '../../../rules/types';
import { savageAttacker } from '../shared/feats';

export const soldier: Background = {
  id: 'soldier',
  name: 'Soldier',
  edition: '5.5e',
  source: 'srd',
  skills: ['athletics', 'intimidation'],
  // The only tool is the Gaming Set, which is chosen below.
  tools: [],
  features: [{ ...savageAttacker, level: 1 }],
  choices: [
    {
      id: 'ability-scores',
      label: 'Soldier ability scores',
      count: { 1: 3 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: [
        { id: 'str', name: 'Strength' },
        { id: 'dex', name: 'Dexterity' },
        { id: 'con', name: 'Constitution' },
      ],
    },
    {
      id: 'gaming-set',
      label: 'Gaming Set',
      count: { 1: 1 },
      kind: 'tool',
      options: [
        { id: 'dice', name: 'Gaming Set (Dice)' },
        { id: 'dragonchess', name: 'Gaming Set (Dragonchess)' },
        { id: 'playing-cards', name: 'Gaming Set (Playing Cards)' },
        { id: 'three-dragon-ante', name: 'Gaming Set (Three-Dragon Ante)' },
      ],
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
