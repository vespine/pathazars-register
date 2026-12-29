import { expect, test } from 'vitest';
import { choice } from '../../testHelpers';
import { champion, fighter } from '../classes/fighter';
import { cantripStyle, fightingStyles } from './fightingStyles';

test('the four Fighting Styles, of which only Defense changes a number on the sheet', () => {
  expect(fightingStyles.map((o) => [o.id, o.name, o.effects])).toEqual([
    ['archery', 'Archery', undefined],
    ['defense', 'Defense', [{ kind: 'bonus', target: 'ac', value: 1, when: 'armored' }]],
    ['great-weapon-fighting', 'Great Weapon Fighting', undefined],
    ['two-weapon-fighting', 'Two-Weapon Fighting', undefined],
  ]);
});

test('a Fighter is offered those four alone', () => {
  const four = ['archery', 'defense', 'great-weapon-fighting', 'two-weapon-fighting'];
  expect(choice(fighter, 'fighting-style').options.map((o) => o.id)).toEqual(four);
  expect(choice(champion, 'additional-fighting-style').options.map((o) => o.id)).toEqual(four);
});

test('a style of cantrips asks for two from its list', () => {
  expect(cantripStyle('turnip-warrior', 'Turnip Warrior', 'You learn two.', 'bard')).toEqual({
    id: 'turnip-warrior',
    name: 'Turnip Warrior',
    text: 'You learn two.',
    choices: [
      {
        id: 'cantrips', label: 'Turnip Warrior cantrips', count: { 1: 2 }, kind: 'spell', options: [],
        spells: { lists: { 1: ['bard'] }, min: 0, max: 0 },
      },
    ],
  });
});
