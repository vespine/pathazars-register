import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, names } from '../../testHelpers';
import { human } from './human';

const VERSATILE = 'human:versatile';
const character = (choices: Character['choices'] = {}, more: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  speciesId: 'human',
  baseScores: { str: 10, dex: 14, con: 10, int: 16, wis: 12, cha: 8 },
  choices: { 'human:size': ['medium'], ...choices },
  ...more,
});
const active = (c: Character, key: string) => derive(c, builtIn).choices.find((a) => a.key === key)!;

describe('Human', () => {
  test('traits', () => {
    expect(human).toMatchObject({ id: 'human', name: 'Human', creatureType: 'Humanoid', speed: 30 });
    expect(human.features.map((f) => [f.level, f.name])).toEqual([[1, 'Resourceful'], [1, 'Skillful'], [1, 'Versatile']]);
    expect(choice(human, 'skillful')).toMatchObject({ kind: 'skill', count: { 1: 1 } });
    expect(names(choice(human, 'skillful'))).toHaveLength(18);
  });

  test('is Small or Medium, and neither until he chooses', () => {
    expect(choice(human, 'size').options.map((o) => [o.name, o.text])).toEqual([
      ['Medium', 'about 4–7 feet tall'], ['Small', 'about 2–4 feet tall'],
    ]);
    expect(derive(character(), builtIn).size).toBe('Medium');
    expect(derive(character({ 'human:size': ['small'] }), builtIn).size).toBe('Small');
    expect(derive(character({ 'human:size': [] }), builtIn).size).toBeNull();
  });

  test('offers every Origin feat, with Magic Initiate once for each list', () => {
    expect(names(choice(human, 'versatile'))).toEqual([
      'Alert', 'Magic Initiate (Cleric)', 'Magic Initiate (Druid)', 'Magic Initiate (Wizard)', 'Savage Attacker', 'Skilled',
    ]);
    expect(choice(human, 'versatile').note).toBe('Skilled is recommended.');
  });

  test('Alert raises his Initiative', () => {
    expect(derive(character(), builtIn).initiative).toBe(2);
    expect(derive(character({ [VERSATILE]: ['alert'] }), builtIn).initiative).toBe(4);
  });

  test('Savage Attacker is there to read', () => {
    const { features } = derive(character({ [VERSATILE]: ['savage-attacker'] }), builtIn);
    expect(features.find((f) => f.feature.id === 'versatile')!.picks.map((o) => o.name)).toEqual(['Savage Attacker']);
  });

  test.each([
    ['cleric', ['guidance', 'light'], 'bless'],
    ['druid', ['druidcraft', 'guidance'], 'goodberry'],
    ['wizard', ['fire-bolt', 'light'], 'sleep'],
  ])('Magic Initiate gives two cantrips and a spell of the %s', (list, cantrips, spell) => {
    const key = `${VERSATILE}/magic-initiate-${list}`;
    const c = character({
      [VERSATILE]: [`magic-initiate-${list}`],
      [`${key}/cantrips`]: cantrips, [`${key}/level-1-spell`]: [spell], [`${key}/spellcasting-ability`]: ['int'],
    });
    const { spells, holes } = derive(c, builtIn);
    expect(holes.filter((h) => h.id.startsWith(VERSATILE))).toEqual([]);
    expect(spells.map((s) => [s.spell.id, s.ability, s.dc, s.always, s.free])).toEqual([
      ...cantrips.map((id) => [id, 'int', 13, false, undefined]),
      [spell, 'int', 13, true, { key: `${key}/level-1-spell/free-${spell}`, max: 1, used: 0, shortRest: 0, longRest: 'all' }],
    ]);
    const offered = active(c, `${key}/level-1-spell`).choice.options.map((o) => o.id);
    expect(offered).toEqual(builtIn.spells.filter((s) => s.level === 1 && s.lists.includes(list)).map((s) => s.id));
  });

  test('Skilled gives three skills or tools', () => {
    const c = character({ [VERSATILE]: ['skilled'], [`${VERSATILE}/skilled/skilled`]: ['arcana', 'thieves-tools', 'lute'] });
    const sheet = derive(c, builtIn);
    expect(sheet.skills.filter((s) => s.proficient).map((s) => s.id)).toEqual(['arcana']);
    expect(sheet.proficiencies.tools).toEqual(['Thieves’ Tools', 'Musical Instrument (Lute)']);
    expect(sheet.holes.map((h) => h.id)).not.toContain(`${VERSATILE}/skilled/skilled`);
  });

  test('a feat of his background isn’t offered again', () => {
    const versatile = (backgroundId: string) => active(character({ [VERSATILE]: ['alert'] }, { backgroundId }), VERSATILE);
    expect(versatile('soldier')).toMatchObject({ chosen: ['alert'], unavailable: ['savage-attacker'] });
    expect(versatile('criminal')).toMatchObject({ chosen: [], unavailable: ['alert'] });
    expect(versatile('acolyte').unavailable).toEqual(['magic-initiate-cleric']);
    expect(versatile('sage').unavailable).toEqual(['magic-initiate-wizard']);
    // So the Proficiency Bonus is added once.
    expect(derive(character({ [VERSATILE]: ['alert'] }, { backgroundId: 'criminal' }), builtIn).initiative).toBe(4);
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', human);
    expect(parseHomebrew(h).ok).toBe(true);
    const choices = (id: string) => ({
      [`${id}:size`]: ['small'], [`${id}:skillful`]: ['stealth'], [`${id}:versatile`]: ['skilled'],
      [`${id}:versatile/skilled/skilled`]: ['arcana', 'lute'],
    });
    const copied = derive({ ...character(), speciesId: h.id, choices: choices(h.id) }, buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'human').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive({ ...character(), choices: choices('human') }, builtIn));
  });
});
