import { describe, expect, it } from 'vitest';
import { newCharacter } from '../../character/model';
import { buildLibrary, builtIn } from '../../content';
import { copyOf, newHomebrew } from '../../homebrew/model';
import { FIGURES } from './figures';
import { shadowFor, type ShadowId } from './shadows';

const as = (classId: string | null) => ({ ...newCharacter(), classId });

const EXPECTED: Record<string, ShadowId> = {
  fighter: 'warrior', paladin: 'warrior', barbarian: 'axe', ranger: 'archer', wizard: 'mage', sorcerer: 'mage',
  warlock: 'mage', druid: 'mage', rogue: 'sneak', monk: 'sneak', bard: 'musician', cleric: 'traveller',
};

describe('shadowFor', () => {
  it('has a figure for every class in the app', () => {
    expect(Object.fromEntries(builtIn.classes.map((c) => [c.id, shadowFor(as(c.id), builtIn)]))).toEqual(EXPECTED);
    expect(Object.keys(FIGURES).sort()).toEqual([...new Set(Object.values(EXPECTED))].sort());
  });

  it('gives a copied class the figure of the class it came from, and so for a copy of the copy', () => {
    const copy = copyOf('class', builtIn.classes.find((c) => c.id === 'rogue')!);
    const second = copyOf('class', copy.item);
    const library = buildLibrary([copy, second]);
    expect([copy, second].map((h) => shadowFor(as(h.id), library))).toEqual(['sneak', 'sneak']);
  });

  it('gives the traveller to a class of his own, one that is missing, and none', () => {
    const own = newHomebrew('class');
    expect(shadowFor(as(own.id), buildLibrary([own]))).toBe('traveller');
    expect([null, 'hb-gone', 'constructor', ''].map((id) => shadowFor(as(id), builtIn))).toEqual(Array(4).fill('traveller'));
  });
});
