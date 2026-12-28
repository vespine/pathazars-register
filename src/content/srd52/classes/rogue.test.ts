import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { builtIn as library } from '../../index';
import { choice, feature } from '../../testHelpers';
import { languageChoice, rareLanguages } from '../shared/languages';
import { rogue, thief } from './rogue';

const ROGUE_SKILLS = [
  'acrobatics', 'athletics', 'deception', 'insight', 'intimidation',
  'investigation', 'perception', 'persuasion', 'sleight-of-hand', 'stealth',
];

/** A level 5 Dragonborn Criminal Rogue. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  level: 5,
  speciesId: 'dragonborn',
  classId: 'rogue',
  backgroundId: 'criminal',
  baseScores: { str: 12, dex: 16, con: 13, int: 14, wis: 10, cha: 8 },
  ...changes,
});

const active = (c: Character, key: string) => derive(c, library).choices.find((a) => a.key === key)!;
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
/** A value at each level that changes it, as [level, value]. */
const steps = (at: (level: number) => unknown) =>
  Array.from({ length: 20 }, (_, i) => [i + 1, at(i + 1)] as const).filter(([l, v]) => l === 1 || v !== at(l - 1));
const stealth = (c: Character) => derive(c, library).skills.find((s) => s.id === 'stealth')!;

describe('Rogue', () => {
  test('core traits', () => {
    expect(rogue).toMatchObject({
      id: 'rogue', name: 'Rogue', hitDie: 8, fixedHp: 5, saves: ['dex', 'int'],
      weapons: ['Simple weapons', 'Martial weapons that have the Finesse or Light property'],
      armor: ['light'], shields: false, tools: ['Thieves’ Tools'],
      suggestedScores: { str: 12, dex: 15, con: 13, int: 14, wis: 10, cha: 8 },
    });
  });

  test('chooses 4 skills and an equipment package', () => {
    const skills = choice(rogue, 'skills');
    expect(skills).toMatchObject({ kind: 'skill', count: { 1: 4 } });
    expect(skills.options.map((o) => o.id)).toEqual(ROGUE_SKILLS);
    const equipment = choice(rogue, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Leather Armor, 2 Daggers, Shortsword, Shortbow, 20 Arrows, Quiver, Thieves’ Tools, Burglar’s Pack, 8 GP'],
      ['B', '100 GP'],
    ]);
  });

  test('gains its features at the right levels', () => {
    expect(rogue.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [1, 'expertise', 'Expertise'], [1, 'sneak-attack', 'Sneak Attack'],
      [1, 'thieves-cant', 'Thieves’ Cant'], [1, 'weapon-mastery', 'Weapon Mastery'],
      [2, 'cunning-action', 'Cunning Action'],
      [3, 'rogue-subclass', 'Rogue Subclass'], [3, 'steady-aim', 'Steady Aim'],
      [4, 'ability-score-improvement', 'Ability Score Improvement'],
      [5, 'cunning-strike', 'Cunning Strike'], [5, 'uncanny-dodge', 'Uncanny Dodge'],
      [7, 'evasion', 'Evasion'], [7, 'reliable-talent', 'Reliable Talent'],
      [8, 'ability-score-improvement-8', 'Ability Score Improvement (level 8)'],
      [10, 'ability-score-improvement-10', 'Ability Score Improvement (level 10)'],
      [11, 'improved-cunning-strike', 'Improved Cunning Strike'],
      [12, 'ability-score-improvement-12', 'Ability Score Improvement (level 12)'],
      [14, 'devious-strikes', 'Devious Strikes'],
      [15, 'slippery-mind', 'Slippery Mind'],
      [16, 'ability-score-improvement-16', 'Ability Score Improvement (level 16)'],
      [18, 'elusive', 'Elusive'],
      [19, 'epic-boon', 'Epic Boon'],
      [20, 'stroke-of-luck', 'Stroke of Luck'],
    ]);
  });

  test('has the Sneak Attack column, under a label that does not repeat the name', () => {
    expect(feature(rogue, 'sneak-attack').column).toEqual({
      name: 'Extra damage',
      values: {
        1: '1d6', 3: '2d6', 5: '3d6', 7: '4d6', 9: '5d6', 11: '6d6', 13: '7d6', 15: '8d6', 17: '9d6', 19: '10d6',
      },
    });
  });

  test('chooses 2 skills for Expertise, and 2 more in the same choice at level 6', () => {
    expect(choice(rogue, 'expertise')).toMatchObject({ kind: 'expertise', options: [] });
    expect(steps((level) => sheet({ level }).choices.find((a) => a.key === 'rogue:expertise')?.count)).toEqual([
      [1, 2], [6, 4],
    ]);
  });

  test('improves ability scores again at levels 8, 10, 12 and 16, each with a choice of its own', () => {
    for (const level of [8, 10, 12, 16]) {
      const id = `ability-score-improvement-${level}`;
      expect(choice(rogue, id)).toMatchObject({
        kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2, label: `Ability Score Improvement (level ${level})`,
      });
    }
  });

  test('Slippery Mind trains Wisdom and Charisma saves at level 15', () => {
    const saves = (level: number) =>
      Object.entries(sheet({ level }).abilities).flatMap(([id, a]) => (a.saveProficient ? [id] : [])).join(' ');
    expect(steps(saves)).toEqual([[1, 'dex int'], [15, 'dex int wis cha']]);
  });

  test('has one Stroke of Luck at level 20, back after either rest', () => {
    expect(feature(rogue, 'stroke-of-luck').tracker).toEqual({
      id: 'stroke-of-luck', name: 'Stroke of Luck', max: { 1: 1 }, shortRest: 'all', longRest: 'all',
    });
    const spent = character({ level: 20, trackersUsed: { 'rogue:stroke-of-luck': 1 } });
    for (const kind of ['short', 'long'] as const) {
      expect(rest(spent, kind, library).trackersUsed['rogue:stroke-of-luck']).toBe(0);
    }
  });

  test('is recommended the Boon of the Night Spirit', () => {
    expect(feature(rogue, 'epic-boon').text).toContain('Boon of the Night Spirit is recommended.');
    expect(choice(rogue, 'epic-boon').label).toBe('Rogue Epic Boon');
  });

  test('knows Thieves’ Cant and chooses one other language', () => {
    expect(feature(rogue, 'thieves-cant').effects).toEqual([
      { kind: 'training', training: { languages: ['Thieves’ Cant'] } },
    ]);
    const language = choice(rogue, 'language');
    expect(language).toMatchObject({ kind: 'language', count: { 1: 1 } });
    expect(language.options).toEqual(
      [...languageChoice.options, ...rareLanguages].filter((o) => o.id !== 'thieves-cant'),
    );
    expect(language.options).toHaveLength(17);
  });

  test('chooses 2 weapons to master', () => {
    const mastery = choice(rogue, 'weapon-mastery');
    expect(mastery).toMatchObject({ kind: 'plain', count: { 1: 2 } });
    expect(mastery.options.map((o) => o.name)).toEqual([
      'Club', 'Dagger', 'Greatclub', 'Handaxe', 'Javelin', 'Light Hammer', 'Mace', 'Quarterstaff',
      'Sickle', 'Spear', 'Dart', 'Light Crossbow', 'Shortbow', 'Sling',
      'Rapier', 'Scimitar', 'Shortsword', 'Whip', 'Hand Crossbow',
    ]);
  });

  test('has level 3 and 4 choices', () => {
    expect(choice(rogue, 'subclass')).toMatchObject({ kind: 'subclass', count: { 1: 1 }, options: [] });
    expect(choice(rogue, 'ability-score-improvement')).toMatchObject({ kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2 });
    expect(feature(rogue, 'ability-score-improvement').text).toContain('at Rogue levels 8, 10, 12, and 16.');
  });

  test('a level 5 Rogue with Dexterity 16 and Expertise in Stealth has Stealth +9', () => {
    const c = character({ choices: { 'rogue:expertise': ['stealth'] } });
    expect(stealth(c)).toMatchObject({ bonus: 9, proficient: true, expert: true });
    expect(derive(c, library).abilities.int.saveProficient).toBe(true);
  });

  test('a Criminal Rogue has Thieves’ Tools once', () => {
    expect(derive(character(), library).proficiencies.tools).toEqual(['Thieves’ Tools']);
  });

  test('Stealth from Criminal can’t be picked again, but can be chosen for Expertise', () => {
    const c = character({ choices: { 'rogue:skills': ['stealth'] } });
    expect(active(c, 'rogue:skills').chosen).toEqual([]);
    expect(active(c, 'rogue:skills').unavailable).toEqual(['sleight-of-hand', 'stealth']);
    const expertise = active(c, 'rogue:expertise');
    expect(expertise.choice.options.map((o) => o.id)).toEqual(['sleight-of-hand', 'stealth']);
    expect(expertise.unavailable).toEqual([]);
  });

  test('a language already known can’t be picked', () => {
    const c = character({ choices: { 'rogue:language': ['elvish'], 'common:languages': ['elvish', 'orc'] } });
    expect(active(c, 'common:languages').chosen).toEqual(['orc']);
    expect(active(c, 'common:languages').unavailable).toContain('elvish');
    expect(active(c, 'rogue:language').unavailable).toEqual(['orc']);
    expect(derive(c, library).proficiencies.languages).toEqual(['Common', 'Thieves’ Cant', 'Elvish', 'Orc']);
  });

  test('a shield adds nothing to Armour Class', () => {
    expect(derive(character({ armorId: 'leather', shield: true }), library).ac).toBe(
      derive(character({ armorId: 'leather' }), library).ac,
    );
  });

  test('Thief gains its features at the right levels', () => {
    expect(thief).toMatchObject({ id: 'thief', name: 'Thief', classId: 'rogue' });
    expect(thief.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'fast-hands', 'Fast Hands'],
      [3, 'second-story-work', 'Second-Story Work'],
      [9, 'supreme-sneak', 'Supreme Sneak'],
      [13, 'use-magic-device', 'Use Magic Device'],
      [17, 'thiefs-reflexes', 'Thief’s Reflexes'],
    ]);
  });
});
