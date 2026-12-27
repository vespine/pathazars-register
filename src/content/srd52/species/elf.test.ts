import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, feature, names } from '../../testHelpers';
import { elf } from './elf';

const character = (lineage: string, speciesId = 'elf'): Character => ({
  ...newCharacter(),
  level: 5,
  speciesId,
  choices: {
    [`${speciesId}:elven-lineage`]: [lineage],
    [`${speciesId}:spellcasting-ability`]: ['wis'],
    [`${speciesId}:keen-senses`]: ['perception'],
  },
});

describe('Elf', () => {
  test('traits', () => {
    expect(elf).toMatchObject({ id: 'elf', name: 'Elf', creatureType: 'Humanoid', size: 'Medium', speed: 30 });
    expect(elf.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Darkvision'], [1, 'Elven Lineage'], [1, 'Fey Ancestry'], [1, 'Keen Senses'], [1, 'Trance'],
    ]);
    expect(feature(elf, 'darkvision').text).toBe('You have Darkvision with a range of 60 feet.');
  });

  test('one of three lineages, each with all it grants', () => {
    const lineage = choice(elf, 'elven-lineage');
    expect(lineage).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(lineage.options.map((o) => o.id)).toEqual(['drow', 'high-elf', 'wood-elf']);
    expect(names(lineage)).toEqual(['Drow', 'High Elf', 'Wood Elf']);
    const spells = lineage.options.map((o) => o.text!.split('\n').slice(1));
    expect(spells).toEqual([
      ['Level 3: Faerie Fire', 'Level 5: Darkness'],
      ['Level 3: Detect Magic', 'Level 5: Misty Step'],
      ['Level 3: Longstrider', 'Level 5: Pass without Trace'],
    ]);
  });

  test('other choices', () => {
    const ability = choice(elf, 'spellcasting-ability');
    expect(ability).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(ability.options.map((o) => o.id)).toEqual(['int', 'wis', 'cha']);
    const senses = choice(elf, 'keen-senses');
    expect(senses).toMatchObject({ kind: 'skill', count: { 1: 1 } });
    expect(senses.options.map((o) => o.id)).toEqual(['insight', 'perception', 'survival']);
  });

  test('only a Wood Elf is faster', () => {
    expect(derive(character('wood-elf'), builtIn).speed).toBe(35);
    expect(derive(character('drow'), builtIn).speed).toBe(30);
  });

  test('a skill from Keen Senses can’t be picked again for a class', () => {
    const { choices } = derive({ ...character('drow'), classId: 'barbarian' }, builtIn);
    expect(choices.find((a) => a.key === 'barbarian:skills')!.unavailable).toContain('perception');
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', elf);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character('wood-elf', h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'elf').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character('wood-elf'), builtIn));
  });
});
