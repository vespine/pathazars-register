import { describe, expect, test } from 'vitest';
import { newCharacter, parseCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest } from '../../../rules/derive';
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

  test('spells of each lineage, by level', () => {
    const spells = (lineage: string, level: number) =>
      derive({ ...character(lineage), level }, builtIn).spells.map((s) => s.spell.name);
    expect(['drow', 'high-elf', 'wood-elf'].map((id) => spells(id, 1))).toEqual([
      ['Dancing Lights'], ['Prestidigitation'], ['Druidcraft'],
    ]);
    expect(spells('drow', 3)).toEqual(['Dancing Lights', 'Faerie Fire']);
    expect(spells('drow', 5)).toEqual(['Dancing Lights', 'Faerie Fire', 'Darkness']);
    expect(spells('high-elf', 5)).toEqual(['Prestidigitation', 'Detect Magic', 'Misty Step']);
    expect(spells('wood-elf', 5)).toEqual(['Druidcraft', 'Longstrider', 'Pass without Trace']);
  });

  test('the two higher spells can each be cast once a day without a slot', () => {
    const c = {
      ...character('high-elf'),
      baseScores: { ...newCharacter().baseScores, wis: 14 },
      trackersUsed: { 'elf:elven-lineage/free-misty-step': 1 },
    };
    const sheet = derive(c, builtIn);
    expect(sheet.spells.map(({ from, ability, dc, attack, always }) => ({ from, ability, dc, attack, always }))).toEqual(
      Array(3).fill({ from: 'High Elf', ability: 'wis', dc: 13, attack: 5, always: true }),
    );
    expect(sheet.spells.map((s) => s.free)).toEqual([
      undefined,
      { key: 'elf:elven-lineage/free-detect-magic', max: 1, used: 0, shortRest: 0, longRest: 'all' },
      { key: 'elf:elven-lineage/free-misty-step', max: 1, used: 1, shortRest: 0, longRest: 'all' },
    ]);
    expect(rest(c, 'short', builtIn).trackersUsed['elf:elven-lineage/free-misty-step']).toBe(1);
    expect(rest(c, 'long', builtIn).trackersUsed['elf:elven-lineage/free-misty-step']).toBe(0);
  });

  test('one saved before there were spells opens as it was, with its spells', () => {
    // As the version before this one stored it.
    const saved = {
      schemaVersion: 1, id: '6b1f0c1e-3a52-4c0e-9d55-0f6f1f3f7a10', edition: '5.5e', name: 'Turnip', level: 5,
      speciesId: 'elf', classId: 'rogue', backgroundId: 'criminal',
      baseScores: { str: 8, dex: 15, con: 13, int: 14, wis: 10, cha: 12 },
      choices: {
        'elf:elven-lineage': ['high-elf'], 'elf:spellcasting-ability': ['int'], 'elf:keen-senses': ['insight'],
        'rogue:subclass': ['thief'],
      },
      armorId: 'leather', shield: false, trackersUsed: {}, currentHp: 20, overrides: {},
      createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z',
    };
    const parsed = parseCharacter(JSON.parse(JSON.stringify(saved)));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(JSON.parse(JSON.stringify(parsed.value))).toEqual(saved);
    const sheet = derive(parsed.value, builtIn);
    expect(sheet.choices.filter((a) => a.key in saved.choices).map((a) => [a.key, a.chosen])).toEqual(
      Object.entries(saved.choices),
    );
    expect(sheet.spells.map((s) => [s.spell.id, s.ability, s.dc])).toEqual([
      ['prestidigitation', 'int', 13], ['detect-magic', 'int', 13], ['misty-step', 'int', 13],
    ]);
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
