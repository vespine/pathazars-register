import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, feature } from '../../testHelpers';
import { tiefling } from './tiefling';

const character = (legacy: string, level = 5, speciesId = 'tiefling'): Character => ({
  ...newCharacter(),
  level,
  speciesId,
  classId: 'wizard',
  baseScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 },
  choices: {
    [`${speciesId}:size`]: ['small'],
    [`${speciesId}:fiendish-legacy`]: [legacy],
    [`${speciesId}:spellcasting-ability`]: ['cha'],
  },
});

describe('Tiefling', () => {
  test('traits', () => {
    expect(tiefling).toMatchObject({ id: 'tiefling', name: 'Tiefling', creatureType: 'Humanoid', speed: 30 });
    expect(tiefling.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Darkvision'], [1, 'Fiendish Legacy'], [1, 'Otherworldly Presence'],
    ]);
    expect(feature(tiefling, 'darkvision').text).toBe('You have Darkvision with a range of 60 feet.');
  });

  test('is Small or Medium, and neither until he chooses', () => {
    expect(choice(tiefling, 'size').options.map((o) => [o.name, o.text])).toEqual([
      ['Medium', 'about 4–7 feet tall'], ['Small', 'about 3–4 feet tall'],
    ]);
    const c = character('infernal');
    expect(derive(c, builtIn).size).toBe('Small');
    expect(derive({ ...c, choices: {} }, builtIn).size).toBeNull();
    expect(derive({ ...c, choices: {} }, builtIn).holes.map((h) => h.id)).toContain('tiefling:size');
  });

  test('the Fiendish Legacies table', () => {
    expect(choice(tiefling, 'fiendish-legacy').options.map((o) => [o.name, ...o.text!.split('\n')])).toEqual([
      [
        'Abyssal', 'Level 1: You have Resistance to Poison damage. You also know the Poison Spray cantrip.',
        'Level 3: Ray of Sickness', 'Level 5: Hold Person',
      ],
      [
        'Chthonic', 'Level 1: You have Resistance to Necrotic damage. You also know the Chill Touch cantrip.',
        'Level 3: False Life', 'Level 5: Ray of Enfeeblement',
      ],
      [
        'Infernal', 'Level 1: You have Resistance to Fire damage. You also know the Fire Bolt cantrip.',
        'Level 3: Hellish Rebuke', 'Level 5: Darkness',
      ],
    ]);
  });

  test('spells of each legacy, by level', () => {
    const spells = (legacy: string, level: number) =>
      derive(character(legacy, level), builtIn).spells.map((s) => s.spell.name);
    expect(spells('abyssal', 2)).toEqual(['Poison Spray', 'Thaumaturgy']);
    expect(spells('abyssal', 4)).toEqual(['Poison Spray', 'Thaumaturgy', 'Ray of Sickness']);
    expect(spells('abyssal', 5)).toEqual(['Poison Spray', 'Thaumaturgy', 'Ray of Sickness', 'Hold Person']);
    expect(spells('chthonic', 5)).toEqual(['Chill Touch', 'Thaumaturgy', 'False Life', 'Ray of Enfeeblement']);
    expect(spells('infernal', 5)).toEqual(['Fire Bolt', 'Thaumaturgy', 'Hellish Rebuke', 'Darkness']);
  });

  test('all of them use the ability he chose, Thaumaturgy too', () => {
    const c = character('infernal');
    const { spells } = derive(c, builtIn);
    expect(spells.map((s) => [s.from, s.ability, s.dc, s.attack])).toEqual([
      ['Infernal', 'cha', 14, 6], ['Otherworldly Presence', 'cha', 14, 6],
      ['Infernal', 'cha', 14, 6], ['Infernal', 'cha', 14, 6],
    ]);
    const undecided = { ...c, choices: { 'tiefling:fiendish-legacy': ['infernal'] } };
    expect(derive(undecided, builtIn).spells.map((s) => s.ability)).toEqual([null, null, null, null]);
  });

  test('asks for the legacy before its ability, and says what that is for', () => {
    const { holes, choices } = derive({ ...newCharacter(), speciesId: 'tiefling' }, builtIn);
    expect(holes.map((h) => h.id).filter((id) => id.startsWith('tiefling:'))).toEqual([
      'tiefling:size', 'tiefling:fiendish-legacy', 'tiefling:spellcasting-ability',
    ]);
    expect(choices.find((a) => a.key === 'tiefling:spellcasting-ability')!.choice.note).toBe(
      'Used for the spells of your legacy, and for Thaumaturgy.',
    );
  });

  test('the two higher spells can each be cast once a day without a slot', () => {
    const c = { ...character('infernal'), trackersUsed: { 'tiefling:fiendish-legacy/free-darkness': 1 } };
    expect(derive(c, builtIn).spells.map((s) => s.free)).toEqual([
      undefined, undefined,
      { key: 'tiefling:fiendish-legacy/free-hellish-rebuke', max: 1, used: 0, shortRest: 0, longRest: 'all' },
      { key: 'tiefling:fiendish-legacy/free-darkness', max: 1, used: 1, shortRest: 0, longRest: 'all' },
    ]);
    expect(rest(c, 'long', builtIn).trackersUsed['tiefling:fiendish-legacy/free-darkness']).toBe(0);
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', tiefling);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character('chthonic', 5, h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'tiefling').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character('chthonic'), builtIn));
  });
});
