import { expect, test } from 'vitest';
import { abilityOptions } from './abilities';

test('offers all six abilities in the usual order', () => {
  expect(abilityOptions()).toEqual([
    { id: 'str', name: 'Strength' },
    { id: 'dex', name: 'Dexterity' },
    { id: 'con', name: 'Constitution' },
    { id: 'int', name: 'Intelligence' },
    { id: 'wis', name: 'Wisdom' },
    { id: 'cha', name: 'Charisma' },
  ]);
});

test('offers only the named abilities, in the usual order', () => {
  expect(abilityOptions('int', 'dex', 'con').map((o) => o.id)).toEqual(['dex', 'con', 'int']);
});
