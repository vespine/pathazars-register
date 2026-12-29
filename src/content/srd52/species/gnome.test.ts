import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, feature, names } from '../../testHelpers';
import { gnome } from './gnome';

const character = (lineage: string, level = 1, speciesId = 'gnome'): Character => ({
  ...newCharacter(),
  level,
  speciesId,
  baseScores: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 },
  choices: { [`${speciesId}:gnomish-lineage`]: [lineage], [`${speciesId}:spellcasting-ability`]: ['int'] },
});

describe('Gnome', () => {
  test('traits', () => {
    expect(gnome).toMatchObject({ id: 'gnome', name: 'Gnome', creatureType: 'Humanoid', size: 'Small', speed: 30 });
    expect(gnome.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Darkvision'], [1, 'Gnomish Cunning'], [1, 'Gnomish Lineage'],
    ]);
    expect(feature(gnome, 'darkvision').text).toBe('You have Darkvision with a range of 60 feet.');
  });

  test('one of two lineages, and an ability for its spells', () => {
    expect(choice(gnome, 'gnomish-lineage')).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(names(choice(gnome, 'gnomish-lineage'))).toEqual(['Forest Gnome', 'Rock Gnome']);
    expect(choice(gnome, 'spellcasting-ability').options.map((o) => o.id)).toEqual(['int', 'wis', 'cha']);
  });

  test('a Forest Gnome speaks with animals as often as his Proficiency Bonus', () => {
    const at = (level: number) => derive(character('forest-gnome', level), builtIn).spells;
    expect(at(1).map((s) => [s.spell.name, s.ability, s.dc, s.always])).toEqual([
      ['Minor Illusion', 'int', 13, true], ['Speak with Animals', 'int', 13, true],
    ]);
    const key = 'gnome:gnomish-lineage/free-speak-with-animals';
    expect(at(1).map((s) => s.free)).toEqual([undefined, { key, max: 2, used: 0, shortRest: 0, longRest: 'all' }]);
    expect(at(17)[1]!.free).toMatchObject({ max: 6 });

    const tired = { ...character('forest-gnome'), trackersUsed: { [key]: 2 } };
    expect(rest(tired, 'short', builtIn).trackersUsed[key]).toBe(2);
    expect(rest(tired, 'long', builtIn).trackersUsed[key]).toBe(0);
  });

  test('a Rock Gnome knows two cantrips', () => {
    const { spells } = derive(character('rock-gnome'), builtIn);
    expect(spells.map((s) => [s.spell.name, s.free])).toEqual([['Mending', undefined], ['Prestidigitation', undefined]]);
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', gnome);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character('forest-gnome', 5, h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'gnome').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character('forest-gnome', 5), builtIn));
  });
});
