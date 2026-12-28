import { expect, test } from 'vitest';
import { builtIn } from '../../content';
import type { Choice, Effect, Option } from '../../rules/types';
import { choiceRules, optionExtras } from './describe';

const extras = (change: Partial<Option>) => optionExtras({ id: 'o', name: 'Bright', ...change }, builtIn.skills);
const effect = (e: Effect) => extras({ effects: [e] })[0];

test.each<[string, Effect]>([
  ['Also changes: Speed +5.', { kind: 'bonus', target: 'speed', value: 5 }],
  ['Also changes: Speed −5, while wearing armour.', { kind: 'bonus', target: 'speed', value: -5, when: 'armored' }],
  ['Also changes: Initiative + your Proficiency Bonus.', { kind: 'bonus', target: 'initiative', value: { proficiencyBonus: true }, when: 'always' }],
  ['Also changes: Hit Point maximum + your Wisdom modifier (at least 1).', { kind: 'bonus', target: 'hpMax', value: { ability: 'wis', min: 1 } }],
  ['Also changes: Hit Point maximum +2 for every level.', { kind: 'bonus', target: 'hpMax', value: { perLevel: 2 } }],
  ['Also changes: Armour Class +1 from level 1, +2 from level 9.', { kind: 'bonus', target: 'ac', value: { byLevel: { 1: 1, 9: 2 } } }],
  ['Also changes: Charisma +1, up to 30.', { kind: 'ability', ability: 'cha', value: 1, max: 30 }],
  ['Also changes: Armour Class without armour is 13 + your Dexterity modifier.', { kind: 'unarmoredAc', base: 13, abilities: ['dex'] }],
  [
    'Also gives training: Sleight of Hand, Wisdom saving throws, Light armour, Shields, Nets, Abacus.',
    { kind: 'training', training: { skills: ['sleight-of-hand'], saves: ['wis'], armor: ['light'], shields: true, weapons: ['Nets'], tools: ['Abacus'] } },
  ],
  ['Also gives training: none yet.', { kind: 'training', training: {} }],
])('%s', (words, e) => {
  expect(effect(e)).toBe(words);
});

const PICK: Choice = { id: 'c', label: 'Lamp', count: { 1: 1 }, kind: 'plain', options: [{ id: 'a', name: 'Oil' }, { id: 'b', name: '' }] };

test('a pick inside an option', () => {
  expect(extras({})).toEqual([]);
  expect(extras({ choices: [PICK] })).toEqual(['Also has its own pick: Lamp (Oil, Not named yet).']);
  expect(extras({ choices: [{ ...PICK, label: '', options: [] }] })).toEqual(['Also has its own pick: Bright.']);
});

test('the rules of a choice that have no field', () => {
  expect(choiceRules(PICK)).toEqual([]);
  expect(choiceRules({ ...PICK, kind: 'abilityBoost', maxEach: 2 })).toEqual([
    'No more than 2 on any one ability.', "This can't raise a score above 20.",
  ]);
  expect(choiceRules({ ...PICK, kind: 'expertise' })).toHaveLength(1);
  expect(choiceRules({ ...PICK, distinct: 'lamp' })).toHaveLength(1);
});
