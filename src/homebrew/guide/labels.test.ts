import { expect, test } from 'vitest';
import { builtIn } from '../../content';
import type { Feature, Species } from '../../rules/types';
import { copyOf } from '../model';
import { trackerFor } from './howOften';
import { isCopied, oftenNameOf } from './labels';

const TRAIT: Feature = { id: 'a', name: 'Rooted', level: 1, text: 'You stay put.' };
const included = (species: string, id: string) => builtIn.species.find((s) => s.id === species)!.features.find((f) => f.id === id)!;

test('how often is said only where it is known', () => {
  expect(oftenNameOf(TRAIT)).toBe('Always');
  expect(oftenNameOf({ ...TRAIT, tracker: trackerFor('few') })).toBe('A few times a day');
  expect(oftenNameOf({ ...TRAIT, tracker: { ...trackerFor('few')!, max: 3 } })).toBeUndefined();
  // Something to pick, or spells, may have limits of their own.
  expect(oftenNameOf(included('goliath', 'giant-ancestry'))).not.toBe('Always');
  expect(oftenNameOf(included('dragonborn', 'draconic-ancestry'))).toBeUndefined();
  expect(oftenNameOf({ ...TRAIT, effects: [{ kind: 'spells' } as never] })).toBeUndefined();
  for (const s of builtIn.species) {
    for (const f of s.features) if (oftenNameOf(f) === 'Always') expect([f.tracker, f.choices, f.spellcasting, f.spellsToRead], f.name).toEqual([undefined, undefined, undefined, undefined]);
  }
});

test('a trait of an included species is copied until he rewrites it, and his own never is', () => {
  for (const s of builtIn.species) for (const f of (copyOf('species', s).item as Species).features) expect(isCopied(f), f.name).toBe(true);
  const mine = { ...included('dwarf', 'dwarven-toughness'), text: 'Mine.' };
  expect(isCopied(mine)).toBe(false);
  expect(isCopied({ ...included('dwarf', 'dwarven-toughness'), name: 'Turnip Toughness' })).toBe(false);
  expect(isCopied(TRAIT)).toBe(false);
});
