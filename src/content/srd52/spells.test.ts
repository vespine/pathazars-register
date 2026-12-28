import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { byId } from '../testHelpers';
import { spells } from './spells';

const LISTS = { bard: 130, cleric: 109, druid: 124, paladin: 38, ranger: 48, sorcerer: 140, warlock: 72, wizard: 218 };

test('has every spell of each level', () => {
  expect(spells).toHaveLength(339);
  expect(Array.from({ length: 10 }, (_, level) => spells.filter((s) => s.level === level).length)).toEqual([
    27, 57, 57, 42, 34, 38, 31, 20, 17, 16,
  ]);
});

test('has every spell of each class list, and no other list', () => {
  const counts: Record<string, number> = {};
  for (const list of spells.flatMap((s) => s.lists)) counts[list] = (counts[list] ?? 0) + 1;
  expect(counts).toEqual(LISTS);
  expect(spells.filter((s) => s.lists.length === 0)).toEqual([]);
});

test('has 29 rituals, marked only as such', () => {
  expect(spells.filter((s) => s.ritual)).toHaveLength(29);
  expect(spells.filter((s) => s.time.includes('Ritual'))).toEqual([]);
});

test('ids are unique and kebab-case', () => {
  expect(new Set(spells.map((s) => s.id)).size).toBe(spells.length);
  expect(spells.filter((s) => !/^[a-z]+(-[a-z]+)*$/.test(s.id))).toEqual([]);
});

test('each has one of the eight schools', () => {
  const schools = [
    'abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
  ];
  expect([...new Set(spells.map((s) => s.school))].sort()).toEqual(schools);
});

// Changes only when the extraction from the SRD does. A spell's text is never edited by hand.
test('are exactly as extracted', () => {
  expect(createHash('sha256').update(JSON.stringify(spells)).digest('hex')).toBe('00ec4dbcfd8b55cf1a77e633913b9ab3d33a22a0d4998da7eb6acaf8f5b07ce2');
});

test('is by name', () => {
  const names = spells.map((s) => s.name);
  expect(names).toEqual([...names].sort());
});

test('marks concentration exactly where the duration says it', () => {
  expect(spells.filter((s) => (s.concentration === true) !== s.duration.startsWith('Concentration'))).toEqual([]);
});

test.each(spells.map((s) => [s.name, s] as const))('%s has nothing of the page left in it', (_, spell) => {
  for (const line of [spell.name, spell.time, spell.range, spell.components, spell.duration, ...spell.text.split('\n')]) {
    expect(line).toBe(line.trim());
    expect(line).not.toBe('');
    expect(line).not.toMatch(/ {2}|-$|[\u00ad\u200b-\u200d\ufeff]|System Reference Document|^\d+$/);
  }
});

test('Acid Arrow and Aid are as printed', () => {
  expect(byId(spells, 'acid-arrow')).toEqual({
    id: 'acid-arrow',
    name: 'Acid Arrow',
    level: 2,
    school: 'evocation',
    lists: ['wizard'],
    time: 'Action',
    range: '90 feet',
    components: 'V, S, M (powdered rhubarb leaf)',
    duration: 'Instantaneous',
    text: [
      'A shimmering green arrow streaks toward a target within range and bursts in a spray of acid. Make a ranged spell attack against the target. On a hit, the target takes 4d4 Acid damage and 2d4 Acid damage at the end of its next turn. On a miss, the arrow splashes the target with acid for half as much of the initial damage only.',
      'Using a Higher-Level Spell Slot. The damage (both initial and later) increases by 1d4 for each spell slot level above 2.',
    ].join('\n'),
    edition: '5.5e',
    source: 'srd',
  });
  expect(byId(spells, 'aid')).toEqual({
    id: 'aid',
    name: 'Aid',
    level: 2,
    school: 'abjuration',
    lists: ['bard', 'cleric', 'druid', 'paladin', 'ranger'],
    time: 'Action',
    range: '30 feet',
    components: 'V, S, M (a strip of white cloth)',
    duration: '8 hours',
    text: [
      'Choose up to three creatures within range. Each target’s Hit Point maximum and current Hit Points increase by 5 for the duration.',
      'Using a Higher-Level Spell Slot. Each target’s Hit Points increase by 5 for each spell slot level above 2.',
    ].join('\n'),
    edition: '5.5e',
    source: 'srd',
  });
});

test('a table has a row on each line', () => {
  expect(byId(spells, 'control-weather').text).toContain(
    '\nTemperature\nStage | Condition\n1 | Heat wave\n2 | Hot\n3 | Warm\n4 | Cool\n5 | Cold\n6 | Freezing\nWind\nStage | Condition\n1 | Calm\n',
  );
});

test('a stat block has a line for each of its parts', () => {
  expect(byId(spells, 'giant-insect').text).toContain(
    '\nSpeed 40 ft., Climb 40 ft., Fly 40 ft. (Wasp only)\nAbility | Score | Mod | Save\nStr | 17 | +3 | +3\nDex | 13 | +1 | +1\n',
  );
});
