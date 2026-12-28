import { expect, test } from 'vitest';
import { fightingStyles } from './fightingStyles';

test('the four Fighting Styles, of which only Defense changes a number on the sheet', () => {
  expect(fightingStyles.map((o) => [o.id, o.name, o.effects])).toEqual([
    ['archery', 'Archery', undefined],
    ['defense', 'Defense', [{ kind: 'bonus', target: 'ac', value: 1, when: 'armored' }]],
    ['great-weapon-fighting', 'Great Weapon Fighting', undefined],
    ['two-weapon-fighting', 'Two-Weapon Fighting', undefined],
  ]);
});
