import { describe, expect, test } from 'vitest';
import { newCharacter } from '../character/model';
import { copyOf, newHomebrew, type Homebrew } from '../homebrew/model';
import { derive } from '../rules/derive';
import { valueAt, type Choice, type ContentItem } from '../rules/types';
import { ATTRIBUTION, DISCLAIMER } from './attribution';
import { buildLibrary, builtIn as library, MAX_LEVEL } from './index';

const items: ContentItem[] = [
  ...library.species,
  ...library.classes,
  ...library.subclasses,
  ...library.backgrounds,
];
const barbarian = library.classes[0]!;
const berserker = library.subclasses[0]!;
const dwarf = library.species[0]!;
const soldier = library.backgrounds[0]!;

const feature = (item: ContentItem, id: string) => item.features.find((f) => f.id === id)!;
const choicesOf = (item: ContentItem): Choice[] => [
  ...item.choices,
  ...item.features.flatMap((f) => f.choices ?? []),
];
const choice = (item: ContentItem, id: string) => choicesOf(item).find((c) => c.id === id)!;
const names = (c: Choice) => c.options.map((o) => o.name);
const unique = (ids: string[]) => expect(ids).toEqual([...new Set(ids)]);

const BARBARIAN_SKILLS = ['animal-handling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'];

describe('valueAt', () => {
  test('reads the latest step reached, and 0 before the first', () => {
    expect(valueAt({ 1: 2, 3: 3 }, 2)).toBe(2);
    expect(valueAt({ 1: 2, 3: 3 }, 5)).toBe(3);
    expect(valueAt({ 3: 1 }, 2)).toBe(0);
  });
});

describe('library', () => {
  test('stops at level 5', () => {
    expect(MAX_LEVEL).toBe(5);
    for (const item of items) for (const f of item.features) expect(f.level).toBeLessThanOrEqual(MAX_LEVEL);
  });

  test('marks every item as 5.5e SRD content', () => {
    expect(items).toHaveLength(4);
    for (const item of items) expect(item).toMatchObject({ edition: '5.5e', source: 'srd' });
  });

  test('has unique ids', () => {
    unique(items.map((i) => i.id));
    for (const item of items) {
      unique(item.features.map((f) => f.id));
      unique(choicesOf(item).map((c) => c.id));
      unique(item.features.flatMap((f) => (f.tracker ? [f.tracker.id] : [])));
      for (const c of choicesOf(item)) unique(c.options.map((o) => o.id));
    }
    unique(library.common.map((c) => c.id));
    unique(library.armor.map((a) => a.id));
    unique(library.skills.map((s) => s.id));
  });

  test('has 18 skills', () => {
    expect(library.skills).toHaveLength(18);
    expect(library.skills.find((s) => s.id === 'animal-handling')).toEqual({
      id: 'animal-handling', name: 'Animal Handling', ability: 'wis',
    });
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

describe('Barbarian', () => {
  test('core traits', () => {
    expect(barbarian).toMatchObject({
      id: 'barbarian', hitDie: 12, fixedHp: 7, saves: ['str', 'con'],
      weapons: ['Simple weapons', 'Martial weapons'], armor: ['light', 'medium'], shields: true, tools: [],
      suggestedScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
    });
  });

  test('chooses 2 skills and an equipment package', () => {
    const skills = choice(barbarian, 'skills');
    expect(skills.kind).toBe('skill');
    expect(skills.count).toEqual({ 1: 2 });
    expect(skills.options.map((o) => o.id)).toEqual(BARBARIAN_SKILLS);
    const equipment = choice(barbarian, 'equipment');
    expect(equipment.kind).toBe('equipment');
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP'],
      ['B', '75 GP'],
    ]);
  });

  test('gains its features at the right levels', () => {
    expect(barbarian.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Rage'], [1, 'Unarmored Defense'], [1, 'Weapon Mastery'],
      [2, 'Danger Sense'], [2, 'Reckless Attack'],
      [3, 'Barbarian Subclass'], [3, 'Primal Knowledge'],
      [4, 'Ability Score Improvement'],
      [5, 'Extra Attack'], [5, 'Fast Movement'],
    ]);
  });

  test('tracks Rages', () => {
    expect(feature(barbarian, 'rage').tracker).toEqual({
      id: 'rage', name: 'Rages', max: { 1: 2, 3: 3 }, shortRest: 1, longRest: 'all',
    });
  });

  test('has the Rage Damage column of the features table', () => {
    expect(feature(barbarian, 'rage').column).toEqual({ name: 'Rage Damage', values: { 1: '+2', 9: '+3', 16: '+4' } });
    expect(feature(barbarian, 'rage').text).not.toContain('+2');
  });

  test('applies Unarmored Defense and Fast Movement', () => {
    expect(feature(barbarian, 'unarmored-defense').effects).toEqual([
      { kind: 'unarmoredAc', abilities: ['dex', 'con'] },
    ]);
    expect(feature(barbarian, 'fast-movement').effects).toEqual([
      { kind: 'bonus', target: 'speed', value: 10, when: 'notHeavy' },
    ]);
  });

  test('masters Simple or Martial Melee weapons', () => {
    const mastery = feature(barbarian, 'weapon-mastery').choices![0]!;
    expect(mastery).toMatchObject({ kind: 'plain', count: { 1: 2, 4: 3 } });
    // From the Weapons table: Simple Melee, then Martial Melee.
    expect(mastery.options.map((o) => [o.name, o.text])).toEqual(
      [
        ['Club', 'Slow'], ['Dagger', 'Nick'], ['Greatclub', 'Push'], ['Handaxe', 'Vex'],
        ['Javelin', 'Slow'], ['Light Hammer', 'Nick'], ['Mace', 'Sap'], ['Quarterstaff', 'Topple'],
        ['Sickle', 'Nick'], ['Spear', 'Sap'],
        ['Battleaxe', 'Topple'], ['Flail', 'Sap'], ['Glaive', 'Graze'], ['Greataxe', 'Cleave'],
        ['Greatsword', 'Graze'], ['Halberd', 'Cleave'], ['Lance', 'Topple'], ['Longsword', 'Sap'],
        ['Maul', 'Topple'], ['Morningstar', 'Sap'], ['Pike', 'Push'], ['Rapier', 'Vex'],
        ['Scimitar', 'Nick'], ['Shortsword', 'Vex'], ['Trident', 'Topple'], ['Warhammer', 'Push'],
        ['War Pick', 'Sap'], ['Whip', 'Slow'],
      ].map(([name, property]) => [name, `Mastery: ${property}`]),
    );
  });

  test('has level 3 and 4 choices', () => {
    expect(choice(barbarian, 'subclass')).toMatchObject({ kind: 'subclass', count: { 1: 1 }, options: [] });
    const primal = choice(barbarian, 'primal-knowledge');
    expect(primal).toMatchObject({ kind: 'skill', count: { 1: 1 } });
    expect(primal.options.map((o) => o.id)).toEqual(BARBARIAN_SKILLS);
    const asi = choice(barbarian, 'ability-score-improvement');
    expect(asi).toMatchObject({ kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2 });
    expect(asi.options.map((o) => o.id)).toEqual(['str', 'dex', 'con', 'int', 'wis', 'cha']);
  });

  test('offers each choice from the right level', () => {
    const offered = (level: number) =>
      derive({ ...newCharacter(), classId: 'barbarian', level }, library).choices
        .filter((a) => a.key.startsWith('barbarian:'))
        .map((a) => [a.key.slice('barbarian:'.length), a.count]);
    const first = [['skills', 2], ['equipment', 1], ['weapon-mastery', 2]];
    const third = [...first, ['subclass', 1], ['primal-knowledge', 1]];
    const fourth = [['skills', 2], ['equipment', 1], ['weapon-mastery', 3], ...third.slice(3), ['ability-score-improvement', 2]];
    expect([1, 2, 3, 4, 5].map(offered)).toEqual([first, first, third, fourth, fourth]);
  });

  test('a copy with the subclass feature moved to level 1 offers it at level 1', () => {
    const copy = copyOf('class', barbarian);
    copy.item.features.find((f) => f.id === 'barbarian-subclass')!.level = 1;
    const sheet = derive({ ...newCharacter(), classId: copy.id }, buildLibrary([copy]));
    expect(sheet.choices.find((a) => a.choice.kind === 'subclass')).toMatchObject({
      count: 1, choice: { options: [{ id: 'berserker' }] },
    });
  });

  test('Berserker gains Frenzy at level 3', () => {
    expect(berserker).toMatchObject({ id: 'berserker', classId: 'barbarian' });
    expect(berserker.features.map((f) => [f.level, f.name])).toEqual([[3, 'Frenzy']]);
  });
});

describe('Dwarf', () => {
  test('traits', () => {
    expect(dwarf).toMatchObject({ id: 'dwarf', creatureType: 'Humanoid', size: 'Medium', speed: 30 });
    expect(dwarf.features.map((f) => f.name)).toEqual([
      'Darkvision', 'Dwarven Resilience', 'Dwarven Toughness', 'Stonecunning',
    ]);
    expect(feature(dwarf, 'darkvision').text).toContain('120 feet');
    expect(feature(dwarf, 'dwarven-toughness').effects).toEqual([
      { kind: 'bonus', target: 'hpPerLevel', value: 1 },
    ]);
    expect(feature(dwarf, 'stonecunning').tracker).toEqual({
      id: 'stonecunning', name: 'Stonecunning', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
    });
  });
});

describe('Soldier', () => {
  test('grants skills and Savage Attacker', () => {
    expect(soldier).toMatchObject({ id: 'soldier', skills: ['athletics', 'intimidation'], tools: [] });
    expect(soldier.features.map((f) => [f.level, f.name])).toEqual([[1, 'Savage Attacker']]);
  });

  test('choices', () => {
    const boosts = choice(soldier, 'ability-scores');
    expect(boosts).toMatchObject({ kind: 'abilityBoost', count: { 1: 3 }, maxEach: 2 });
    expect(boosts.options.map((o) => o.id)).toEqual(['str', 'dex', 'con']);
    const gaming = choice(soldier, 'gaming-set');
    expect(gaming).toMatchObject({ kind: 'tool', count: { 1: 1 } });
    expect(gaming.options.map((o) => o.id)).toEqual(['dice', 'dragonchess', 'playing-cards', 'three-dragon-ante']);
    const equipment = choice(soldier, 'equipment');
    expect(equipment.kind).toBe('equipment');
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Spear, Shortbow, 20 Arrows, Gaming Set, Healer’s Kit, Quiver, Traveler’s Clothes, 14 GP'],
      ['B', '50 GP'],
    ]);
  });
});

describe('every character', () => {
  test('knows Common and chooses 2 standard languages', () => {
    expect(library.grantedLanguages).toEqual(['Common']);
    expect(library.common).toHaveLength(1);
    expect(library.common[0]).toMatchObject({ id: 'languages', kind: 'language', count: { 1: 2 } });
    expect(names(library.common[0]!)).toEqual([
      'Common Sign Language', 'Draconic', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc',
    ]);
  });
});

describe('armour', () => {
  test('light and medium', () => {
    expect(library.armor.map((a) => [a.id, a.category, a.base, a.maxDex, a.stealthDisadvantage])).toEqual([
      ['padded', 'light', 11, null, true],
      ['leather', 'light', 11, null, false],
      ['studded-leather', 'light', 12, null, false],
      ['hide', 'medium', 12, 2, false],
      ['chain-shirt', 'medium', 13, 2, false],
      ['scale-mail', 'medium', 14, 2, true],
      ['breastplate', 'medium', 14, 2, false],
      ['half-plate', 'medium', 15, 2, true],
    ]);
  });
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
    expect(lib.species.map((s) => s.name)).toEqual(['Dwarf', 'Bogfolk', 'Émberfolk', 'turnipfolk']);
    expect(lib.classes.map((c) => c.name)).toEqual(['Barbarian', 'Lamplighter']);
    expect(lib.backgrounds.map((b) => b.name)).toEqual(['Soldier', 'Toll Keeper']);
    expect(library.species).toEqual([dwarf]);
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
