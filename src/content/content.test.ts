import { describe, expect, test } from 'vitest';
import { newCharacter } from '../character/model';
import { copyOf, newHomebrew, type Homebrew } from '../homebrew/model';
import { derive } from '../rules/derive';
import { valueAt, type ContentItem } from '../rules/types';
import { ATTRIBUTION, DISCLAIMER } from './attribution';
import { buildLibrary, builtIn as library, MAX_LEVEL } from './index';
import { armor } from './srd52/shared/armor';
import { languageChoice } from './srd52/shared/languages';
import { skills } from './srd52/shared/skills';
import { byId } from './testHelpers';

const items: ContentItem[] = [
  ...library.species,
  ...library.classes,
  ...library.subclasses,
  ...library.backgrounds,
];
// Looked up by id, so that more items break none of these.
const barbarian = byId(library.classes, 'barbarian');
const dwarf = byId(library.species, 'dwarf');

describe('valueAt', () => {
  test('reads the latest step reached, and 0 before the first', () => {
    expect(valueAt({ 1: 2, 3: 3 }, 2)).toBe(2);
    expect(valueAt({ 1: 2, 3: 3 }, 5)).toBe(3);
    expect(valueAt({ 3: 1 }, 2)).toBe(0);
  });
});

describe('library', () => {
  // What every item must be is in everyItem.test.ts.
  test('stops at level 20', () => {
    expect(MAX_LEVEL).toBe(20);
  });

  test('has the included items', () => {
    expect(items.map((i) => i.id)).toEqual(expect.arrayContaining(['dwarf', 'barbarian', 'berserker', 'soldier']));
  });

  test('has the nine species and four backgrounds of the SRD', () => {
    expect(library.species.map((s) => s.name)).toEqual([
      'Dragonborn', 'Dwarf', 'Elf', 'Gnome', 'Goliath', 'Halfling', 'Human', 'Orc', 'Tiefling',
    ]);
    expect(library.backgrounds.map((b) => b.name)).toEqual(['Acolyte', 'Criminal', 'Sage', 'Soldier']);
  });

  test('has the shared armour, skills and languages', () => {
    expect(library.armor).toBe(armor);
    expect(library.skills).toBe(skills);
    expect(library.common).toEqual([languageChoice]);
    expect(library.grantedLanguages).toEqual(['Common']);
  });

  test('carries the licence statement exactly', () => {
    expect(ATTRIBUTION).toBe(
      'This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    );
    expect(DISCLAIMER).toBe(
      'The material has been adapted. This app is independent and unofficial, and is 5E compatible.',
    );
  });
});

test('every spell to read from a feature exists, and is named in its text', () => {
  const named = items.flatMap((i) => i.features.flatMap((f) => (f.spellsToRead ?? []).map((id) => ({ id, text: f.text }))));
  expect(named.length).toBeGreaterThan(0);
  for (const { id, text } of named) expect(text, id).toContain(byId(library.spells, id).name);
});

describe('buildLibrary', () => {
  const named = <H extends Homebrew>(h: H, name: string): H => ({ ...h, item: { ...h.item, name } });

  test('without homebrew is the built-in content', () => {
    expect(buildLibrary([])).toEqual(library);
  });

  test('puts homebrew after the built-in items, by name, and leaves those alone', () => {
    const species = ['turnipfolk', 'Bogfolk', 'Émberfolk'].map((name) => named(newHomebrew('species'), name));
    const lib = buildLibrary([
      ...species, named(newHomebrew('class'), 'Lamplighter'), named(newHomebrew('background'), 'Toll Keeper'),
    ]);
    const builtInThen = (items: ContentItem[], ...his: string[]) => [...items.map((i) => i.name), ...his];
    expect(lib.species.map((s) => s.name)).toEqual(builtInThen(library.species, 'Bogfolk', 'Émberfolk', 'turnipfolk'));
    expect(lib.classes.map((c) => c.name)).toEqual(builtInThen(library.classes, 'Lamplighter'));
    expect(lib.backgrounds.map((b) => b.name)).toEqual(builtInThen(library.backgrounds, 'Toll Keeper'));
    expect(library.species.every((s) => s.source === 'srd')).toBe(true);
  });

  test('a homebrew species counts on the sheet', () => {
    const h = copyOf('species', { ...dwarf, name: 'Turnipfolk' });
    const sheet = derive({ ...newCharacter(), speciesId: h.id }, buildLibrary([h]));
    expect(sheet.speed).toBe(30);
    expect(sheet.features.map((f) => f.key)).toContain(`${h.id}:darkvision`);
    expect(sheet.holes.map((x) => x.id)).not.toContain('species');
  });

  test('a copied Barbarian can be a Berserker, and so can a copy of the copy', () => {
    const first = copyOf('class', barbarian);
    const second = copyOf('class', first.item);
    for (const h of [first, second]) {
      const c = {
        ...newCharacter(), level: 3, classId: h.id, choices: { [`${h.id}:subclass`]: ['berserker'] },
        trackersUsed: { [`${h.id}:rage`]: 1 },
      };
      const { features } = derive(c, buildLibrary([first, second]));
      expect(features.map((f) => f.feature.name)).toContain('Frenzy');
      expect(features.find((f) => f.feature.id === 'rage')!.tracker).toMatchObject({ max: 3, used: 1 });
    }
  });
});
