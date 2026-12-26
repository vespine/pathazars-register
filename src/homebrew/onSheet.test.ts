import { describe, expect, test } from 'vitest';
import { newCharacter } from '../character/model';
import { buildLibrary, builtIn } from '../content';
import { derive } from '../rules/derive';
import type { Choice, Feature, Species } from '../rules/types';
import { copyOf, newHomebrew, type Homebrew } from './model';
import { forSheet } from './onSheet';

const TRAIT: Feature = { id: 'f', name: 'Rooted', level: 1, text: '' };
const PICK: Choice = { id: 'c', label: '', count: { 1: 1 }, kind: 'plain', options: [] };
const species = (features: Feature[], name = 'Turnipfolk'): Homebrew => {
  const h = newHomebrew('species');
  return { ...h, kind: 'species', item: { ...(h.item as Species), name, features } };
};
const only = (f: Partial<Feature>) => forSheet(species([{ ...TRAIT, ...f }])).features[0]!;
const pick = (change: Partial<Choice>) => only({ choices: [{ ...PICK, ...change }] }).choices![0]!;

test('finished homebrew is shown as it was written', () => {
  for (const h of [copyOf('species', builtIn.species[0]!), copyOf('class', builtIn.classes[0]!)]) {
    expect({ ...forSheet(h), choices: [] }).toEqual({ ...h.item, choices: [] });
  }
});

test('blank names get stand-ins, and the homebrew itself is left alone', () => {
  const h = species(
    [
      {
        id: 'f', name: ' ', level: 1, text: '',
        tracker: { id: 't', name: '', max: 1, shortRest: 0, longRest: 'all' },
        column: { name: '', values: { 1: 'd4' } },
        choices: [{ ...PICK, options: [{ id: 'o', name: '', text: 'Sweet' }] }],
      },
    ],
    '',
  );
  const before = structuredClone(h);
  const item = forSheet(h);
  expect(item.name).toBe('Unnamed species');
  expect(item.features[0]).toMatchObject({
    name: 'Unnamed trait',
    tracker: { name: 'Unnamed trait' },
    column: { name: 'Unnamed trait' },
    choices: [{ label: 'Unnamed trait', options: [{ name: 'Unnamed option' }] }],
  });
  expect(h).toEqual(before);
});

describe('unfinished parts are left out', () => {
  test('a pick is never for more than there is to pick from', () => {
    expect(pick({ count: { 1: 2, 3: 3 }, options: [{ id: 'a', name: 'A' }, { id: 'b', name: '', text: '' }] })).toMatchObject({
      count: { 1: 1, 3: 1 }, options: [{ id: 'a' }],
    });
    expect(pick({ count: { 1: 2 } })).toMatchObject({ count: { 1: 0 }, options: [] });
  });

  test('points for ability scores can always all be used', () => {
    const boost = (n: number) =>
      pick({ kind: 'abilityBoost', maxEach: 2, count: { 1: 3 }, options: ['str', 'dex', 'con'].slice(0, n).map((id) => ({ id, name: id })) }).count[1];
    expect([0, 1, 2, 3].map(boost)).toEqual([0, 2, 3, 3]);
  });

  test('equipment with no text, and tools with no name', () => {
    expect(pick({ kind: 'equipment', options: [{ id: 'a', name: 'A', text: ' ' }] }).options).toEqual([]);
    expect(pick({ kind: 'tool', options: [{ id: 'a', name: '', text: 'x' }] }).options).toEqual([]);
  });

  test('the blank limit of a counter', () => {
    const limit = (mode: 'uses' | 'counter', max: number) =>
      only({ tracker: { id: 't', name: 'T', mode, max, shortRest: 0, longRest: 0 } }).tracker!.max;
    expect([limit('counter', 0), limit('counter', 3), limit('uses', 0)]).toEqual([null, 3, 0]);
  });

  test('blank levels of a column', () => {
    expect(only({ column: { name: 'Toll', values: { 1: '1d6', 5: ' ' } } }).column!.values).toEqual({ 1: '1d6' });
  });

  test('so none of them makes a hole', () => {
    const h = species([{ ...TRAIT, name: '', choices: [PICK], column: { name: '', values: {} } }]);
    const character = { ...newCharacter(), speciesId: h.id };
    const sheet = derive(character, buildLibrary([h]));
    expect(sheet.holes.map((x) => x.id)).not.toContain(`${h.id}:c`);
    expect(sheet.features[0]).not.toHaveProperty('column');
  });
});

test('the choices of a copied background are named after the copy', () => {
  const h = copyOf('background', { ...builtIn.backgrounds[0]!, name: 'Toll Keeper' });
  expect(forSheet(h).choices.map((c) => c.label)).toEqual(['Soldier ability scores', 'Gaming Set', 'Soldier starting equipment']);
  const copy = copyOf('background', builtIn.backgrounds[0]!);
  copy.item.name = 'Toll Keeper';
  expect(forSheet(copy).choices.map((c) => c.label)).toEqual([
    'Toll Keeper ability scores', 'Gaming Set', 'Toll Keeper starting equipment',
  ]);
});
