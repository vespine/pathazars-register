import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, testGivenSpells, type CasterRow } from '../../testHelpers';
import { druid, land } from './druid';

const SUGGESTED = { str: 8, dex: 12, con: 14, int: 13, wis: 15, cha: 10 };

/** A Dragonborn Criminal Druid with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Dara', speciesId: 'dragonborn', classId: 'druid', backgroundId: 'criminal', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const onSheet = (changes: Partial<Character>, key: string) => sheet(changes).features.find((f) => f.key === key);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The Druid Features table, page 41, as printed: features, Wild Shape, Cantrips, Prepared Spells, slots by spell level. */
const TABLE: CasterRow<number | null>[] = [
  [['Spellcasting', 'Druidic', 'Primal Order'], null, 2, 4, [2]],
  [['Wild Shape', 'Wild Companion'], 2, 2, 5, [3]],
  [['Druid Subclass'], 2, 2, 6, [4, 2]],
  [['Ability Score Improvement'], 2, 3, 7, [4, 3]],
  [['Wild Resurgence'], 2, 3, 9, [4, 3, 2]],
  [[], 3, 3, 10, [4, 3, 3]],
  [['Elemental Fury'], 3, 3, 11, [4, 3, 3, 1]],
  [['Ability Score Improvement (level 8)'], 3, 3, 12, [4, 3, 3, 2]],
  [[], 3, 3, 14, [4, 3, 3, 3, 1]],
  [[], 3, 4, 15, [4, 3, 3, 3, 2]],
  [[], 3, 4, 16, [4, 3, 3, 3, 2, 1]],
  [['Ability Score Improvement (level 12)'], 3, 4, 16, [4, 3, 3, 3, 2, 1]],
  [[], 3, 4, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 3, 4, 17, [4, 3, 3, 3, 2, 1, 1]],
  [['Improved Elemental Fury'], 3, 4, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [['Ability Score Improvement (level 16)'], 3, 4, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [[], 4, 4, 19, [4, 3, 3, 3, 2, 1, 1, 1, 1]],
  [['Beast Spells'], 4, 4, 20, [4, 3, 3, 3, 3, 1, 1, 1, 1]],
  [['Epic Boon'], 4, 4, 21, [4, 3, 3, 3, 3, 2, 1, 1, 1]],
  [['Archdruid'], 4, 4, 22, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
];

describe('Druid', () => {
  test('core traits', () => {
    expect(druid).toMatchObject({
      id: 'druid', name: 'Druid', hitDie: 8, fixedHp: 5, saves: ['int', 'wis'],
      weapons: ['Simple weapons'], armor: ['light'], shields: true, tools: ['Herbalism Kit'], suggestedScores: SUGGESTED,
    });
  });

  test('chooses 2 of its skills and an equipment package', () => {
    expect(choice(druid, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(druid, 'skills').options.map((o) => o.id)).toEqual([
      'animal-handling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival',
    ]);
    const equipment = choice(druid, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Leather Armor, Shield, Sickle, Druidic Focus (Quarterstaff), Explorer’s Pack, Herbalism Kit, 9 GP'],
      ['B', '50 GP'],
    ]);
  });

  testCasterTable(druid, (s) => s.features.find((f) => f.key === 'druid:wild-shape')?.tracker!.max ?? null, TABLE);

  test('casts with Wisdom, from the Druid list alone, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'druid:spellcasting', ability: 'wis', restore: 'long', dc: 12, attack: 4 }]);
    const ids = (key: string) => offers({ level: 5 }, key).choice.options.map((o) => o.id);
    expect(levelsOf(ids('druid:cantrips'))).toEqual([0]);
    expect(levelsOf(ids('druid:prepared'))).toEqual([1, 2, 3]);
    for (const id of [...ids('druid:cantrips'), ...ids('druid:prepared')]) {
      expect(byId(library.spells, id).lists, id).toContain('druid');
    }
  });

  test('Druidic is a language he knows, and Speak with Animals is always prepared', () => {
    const { proficiencies, spells } = sheet();
    expect(proficiencies.languages).toEqual(['Common', 'Druidic']);
    expect(spells).toMatchObject([{ spell: { id: 'speak-with-animals' }, from: 'Druidic', always: true, ability: 'wis' }]);
    expect(offers({}, 'druid:prepared').unavailable).toEqual(['speak-with-animals']);
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and Boon of Dimensional Travel is recommended', () => {
    expect(feature(druid, 'ability-score-improvement').text).toContain('at Druid levels 8, 12, and 16.');
    expect(feature(druid, 'epic-boon').text).toContain('Boon of Dimensional Travel is recommended.');
  });

  test('Elemental Fury is a pick of one at level 7', () => {
    expect(choice(druid, 'elemental-fury').options.map((o) => o.name)).toEqual(['Potent Spellcasting', 'Primal Strike']);
    expect(steps((level) => sheet({ level }).choices.find((a) => a.key === 'druid:elemental-fury')?.count)).toEqual([
      [1, undefined], [7, 1],
    ]);
  });
});

describe('Primal Order', () => {
  const cantrip = 'druid:primal-order/magician/cantrip';
  const as = (...order: string[]) => ({ 'druid:primal-order': order });

  test('Warden trains with Martial weapons and Medium armor', () => {
    const { proficiencies, trained, choices } = sheet({ choices: as('warden') });
    expect(proficiencies.weapons).toEqual(['Simple weapons', 'Martial weapons']);
    expect(trained).toEqual({ armor: ['light', 'medium'], shields: true });
    expect(choices.map((a) => a.key)).not.toContain(cantrip);
  });

  test('Magician knows one more cantrip, which can’t be one of the first two', () => {
    const choices = { ...as('magician'), 'druid:cantrips': ['druidcraft', 'message'] };
    const { holes, trained } = sheet({ choices });
    expect(holes).toContainEqual({ id: cantrip, label: 'Magician cantrip', missing: 1, choiceKey: cantrip });
    expect(trained.armor).toEqual(['light']);
    const offered = offers({ choices }, cantrip);
    expect(offered.unavailable).toEqual(['druidcraft', 'message']);
    expect(levelsOf(offered.choice.options.map((o) => o.id))).toEqual([0]);
    const cantrips = sheet({ choices: { ...choices, [cantrip]: ['guidance'] } }).spells.filter((s) => s.spell.level === 0);
    expect(cantrips.map((s) => [s.spell.id, s.ability])).toEqual([['druidcraft', 'wis'], ['guidance', 'wis'], ['message', 'wis']]);
  });

  test('Magician adds the Wisdom modifier, at least 1, to Arcana and Nature alone', () => {
    // With Intelligence 10, the bonus of an untrained skill is what is added.
    const added = (wis: number, id: string) =>
      byId(sheet({ baseScores: { ...SUGGESTED, int: 10, wis }, choices: as('magician') }).skills, id).bonus;
    expect([6, 10, 12, 15, 18].map((wis) => added(wis, 'arcana'))).toEqual([1, 1, 1, 2, 4]);
    expect([6, 18].map((wis) => added(wis, 'nature'))).toEqual([1, 4]);
    expect(['history', 'investigation', 'religion'].map((id) => added(18, id))).toEqual([0, 0, 0]);
  });
});

describe('Wild Shape', () => {
  const FORMS = 'druid:known-forms';
  const canPick = (level: number) => {
    const { choice: { options }, unavailable } = offers({ level }, FORMS);
    return options.filter((o) => !unavailable.includes(o.id));
  };

  test('gives one use back on a Short Rest, and all on a Long Rest', () => {
    const spent = character({ level: 6, trackersUsed: { 'druid:wild-shape': 3 } });
    const used = (kind: 'short' | 'long') =>
      derive(rest(spent, kind, library), library).features.find((f) => f.key === 'druid:wild-shape')!.tracker!.used;
    expect([used('short'), used('long')]).toEqual([2, 0]);
  });

  test('knows 4 forms, then 6 and 8, as in the Beast Shapes table', () => {
    expect(steps((level) => sheet({ level }).choices.find((a) => a.key === FORMS)?.count)).toEqual([
      [1, undefined], [2, 4], [4, 6], [8, 8],
    ]);
    expect(steps((level) => onSheet({ level }, 'druid:wild-shape')?.column?.value)).toEqual([
      [1, undefined], [2, '1/4'], [4, '1/2'], [8, '1'],
    ]);
  });

  test('never offers a beast above the rating, nor one that flies before level 8', () => {
    const highest = { 2: ['0', '1/8', '1/4'], 4: ['0', '1/8', '1/4', '1/2'], 8: ['0', '1/8', '1/4', '1/2', '1'] };
    for (let level = 2; level <= 20; level++) {
      const allowed = highest[level < 4 ? 2 : level < 8 ? 4 : 8];
      const texts = canPick(level).map((o) => o.text!);
      const ratings = new Set(texts.map((t) => /^CR ([\d/]+)/.exec(t)![1]!));
      expect([...ratings].sort(), `level ${level}`).toEqual([...allowed].sort());
      expect(texts.some((t) => t.includes('Fly Speed')), `level ${level}: flies`).toBe(level >= 8);
    }
    // All of them, once he is level 8.
    expect(canPick(8)).toHaveLength(64);
  });

  test('the picker says what CR means', () => {
    expect(choice(druid, 'known-forms').note).toBe('CR is Challenge Rating: how tough the beast is.');
  });

  test('Find Familiar can be read from Wild Companion, but isn’t a spell he has', () => {
    expect(feature(druid, 'wild-companion').spellsToRead).toEqual(['find-familiar']);
    expect(sheet({ level: 2 }).spells.map((s) => s.spell.id)).toEqual(['speak-with-animals']);
  });

  test('the four that are recommended can be picked at level 2', () => {
    expect(canPick(2).map((o) => o.name)).toEqual(expect.arrayContaining(['Rat', 'Riding Horse', 'Spider', 'Wolf']));
  });

  test('forms picked at level 8 wait at a lower level', () => {
    const forms = ['rat', 'lion', 'owl', 'wolf', 'warhorse', 'cat', 'frog', 'spider'];
    const chosen = (level: number) => offers({ level, choices: { [FORMS]: forms } }, FORMS).chosen;
    expect(chosen(8)).toEqual(forms);
    expect(chosen(4)).toEqual(['rat', 'wolf', 'warhorse', 'cat', 'frog', 'spider']);
    expect(chosen(2)).toEqual(['rat', 'wolf', 'cat', 'frog']);
  });

  test('Wild Resurgence and Nature Magician give a slot once a Long Rest', () => {
    for (const id of ['wild-resurgence', 'archdruid']) {
      expect(feature(druid, id).tracker, id).toMatchObject({ max: 1, shortRest: 0, longRest: 'all' });
    }
  });
});

describe('Circle of the Land', () => {
  const LAND = 'land:land';
  const of = (...lands: string[]) => ({ 'druid:subclass': ['land'], [LAND]: lands });
  /** The four tables, page 46. */
  const TABLES: Record<string, Record<number, string[]>> = {
    arid: { 3: ['blur', 'burning-hands', 'fire-bolt'], 5: ['fireball'], 7: ['blight'], 9: ['wall-of-stone'] },
    polar: { 3: ['fog-cloud', 'hold-person', 'ray-of-frost'], 5: ['sleet-storm'], 7: ['ice-storm'], 9: ['cone-of-cold'] },
    temperate: { 3: ['misty-step', 'shocking-grasp', 'sleep'], 5: ['lightning-bolt'], 7: ['freedom-of-movement'], 9: ['tree-stride'] },
    tropical: { 3: ['acid-splash', 'ray-of-sickness', 'web'], 5: ['stinking-cloud'], 7: ['polymorph'], 9: ['insect-plague'] },
  };
  const circleSpells = (level: number, choices: Character['choices']) =>
    sheet({ level, choices }).spells.filter((s) => s.from !== 'Druidic' && s.always).map((s) => s.spell.id).sort();

  test('gains its features at the right levels', () => {
    expect(land).toMatchObject({ id: 'land', name: 'Circle of the Land', classId: 'druid' });
    expect(land.description).toMatch(/^Celebrate Connection to the Natural World\nThe Circle of the Land comprises .* their communities\.$/);
    expect(land.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'circle-of-the-land-spells', 'Circle of the Land Spells'],
      [3, 'lands-aid', 'Land’s Aid'],
      [6, 'natural-recovery', 'Natural Recovery'],
      [6, 'natural-recovery-slots', 'Natural Recovery (spell slots)'],
      [10, 'natures-ward', 'Nature’s Ward'],
      [14, 'natures-sanctuary', 'Nature’s Sanctuary'],
    ]);
  });

  describe.each(Object.entries(TABLES))('%s', (id, table) => testGivenSpells(land, table, { [LAND]: [id] }));

  test.each(Object.entries(TABLES))('%s names the spells of its table, cast with Wisdom', (id, table) => {
    const { name, text } = byId(choice(land, 'land').options, id);
    for (const [level, ids] of Object.entries(table)) {
      expect(text).toContain(`Level ${level}: ${ids.map((s) => byId(library.spells, s).name).join(', ')}`);
    }
    for (const s of sheet({ level: 9, choices: of(id) }).spells.filter((x) => x.from !== 'Druidic')) {
      expect(s, s.key).toMatchObject({ from: name, ability: 'wis', dc: 14 });
    }
  });

  test('changing land changes the spells and leaves every other pick alone', () => {
    const others = {
      'druid:skills': ['nature', 'survival'],
      'druid:cantrips': ['druidcraft', 'message', 'guidance'],
      // Sleet Storm and Insect Plague are also spells of the polar and the tropical land.
      'druid:prepared': ['entangle', 'sleet-storm', 'insect-plague', 'moonbeam'],
      'druid:known-forms': ['rat', 'wolf'],
    };
    const at = (id: string) => sheet({ level: 9, choices: { ...others, ...of(id) } });
    const others9 = (id: string) => at(id).choices.filter((a) => a.key in others && a.key !== 'druid:prepared').map((a) => a.chosen);
    const prepared = (id: string) => at(id).choices.find((a) => a.key === 'druid:prepared')!.chosen;
    for (const id of Object.keys(TABLES)) {
      expect(others9(id), id).toEqual([['nature', 'survival'], ['druidcraft', 'message', 'guidance'], ['rat', 'wolf']]);
    }
    expect(circleSpells(9, { ...others, ...of('polar') })).not.toEqual(circleSpells(9, { ...others, ...of('tropical') }));
    // What the land gives takes no pick, and the pick is there again with another land.
    expect(prepared('arid')).toEqual(others['druid:prepared']);
    expect(prepared('polar')).toEqual(['entangle', 'insect-plague', 'moonbeam']);
    expect(prepared('tropical')).toEqual(['entangle', 'sleet-storm', 'moonbeam']);
  });

  test('Land’s Aid grows at levels 10 and 14', () => {
    expect(steps((level) => onSheet({ level, choices: of('arid') }, 'land:lands-aid')?.column?.value)).toEqual([
      [1, undefined], [3, '2d6'], [10, '3d6'], [14, '4d6'],
    ]);
  });

  test('Natural Recovery has a box for the free casting and one for the slots, both back on a Long Rest alone', () => {
    const keys = ['land:natural-recovery', 'land:natural-recovery-slots'];
    const spent = character({ level: 6, choices: of('arid'), trackersUsed: Object.fromEntries(keys.map((k) => [k, 1])) });
    const used = (c: Character) => derive(c, library).features.filter((f) => keys.includes(f.key)).map((f) => [f.tracker!.max, f.tracker!.used]);
    expect(used(spent)).toEqual([[1, 1], [1, 1]]);
    expect(used(rest(spent, 'short', library))).toEqual([[1, 1], [1, 1]]);
    expect(used(rest(spent, 'long', library))).toEqual([[1, 0], [1, 0]]);
  });

  test('Natural Recovery says how many levels of slots come back: half the level, rounded up', () => {
    const at = (level: number) =>
      sheet({ level, choices: of('arid') }).features.find((f) => f.key === 'land:natural-recovery-slots')?.column?.value;
    expect(steps(at)).toEqual([
      [1, undefined], [6, '3'], [7, '4'], [9, '5'], [11, '6'], [13, '7'], [15, '8'], [17, '9'], [19, '10'],
    ]);
    expect(feature(land, 'natural-recovery-slots')).toMatchObject({
      column: { name: 'Slot levels to recover' }, tracker: { note: 'Untick the slots yourself.' },
    });
  });
});

describe('Dara, a finished Dragonborn Criminal of the Circle of the Land', () => {
  // Every pick she makes by level 20, in the order she makes them. Lower levels use the first of them.
  const choices = {
    'dragonborn:draconic-ancestry': ['brass'],
    'common:languages': ['elvish', 'halfling'],
    'criminal:ability-scores': ['con', 'con', 'dex'],
    'criminal:equipment': ['a'],
    'druid:skills': ['nature', 'perception'],
    'druid:equipment': ['a'],
    'druid:cantrips': ['druidcraft', 'produce-flame', 'guidance', 'shillelagh'],
    'druid:primal-order': ['magician'],
    'druid:primal-order/magician/cantrip': ['message'],
    'druid:prepared': [
      'animal-friendship', 'cure-wounds', 'faerie-fire', 'thunderwave', // 4 at level 1
      'entangle', 'moonbeam', 'barkskin', 'call-lightning', 'conjure-animals', // 9 at level 5
      'dispel-magic', 'stoneskin', 'wall-of-fire', 'giant-insect', 'awaken', 'scrying', 'heal', // 16 at level 11
      'wind-walk', 'fire-storm', 'regenerate', 'sunburst', 'shapechange', 'foresight', // 22 at level 20
    ],
    'druid:known-forms': ['rat', 'riding-horse', 'spider', 'wolf', 'black-bear', 'warhorse', 'lion', 'owl'],
    'druid:subclass': ['land'],
    'land:land': ['polar'],
    'druid:elemental-fury': ['primal-strike'],
    'druid:ability-score-improvement': ['wis', 'wis'],
    'druid:ability-score-improvement-8': ['wis', 'dex'],
    'druid:ability-score-improvement-12': ['wis', 'wis'],
    'druid:ability-score-improvement-16': ['con', 'con'],
    'druid:epic-boon': ['dimensional-travel'],
    'druid:epic-boon/dimensional-travel/ability-score': ['wis'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'leather', shield: true });
    const [casting] = s.castings;
    const shape = onSheet({ level, choices }, 'druid:wild-shape');
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      wildShape: [shape?.tracker?.max, shape?.column?.value, shape?.picks.length],
      skills: Object.fromEntries(
        ['nature', 'arcana', 'perception', 'stealth', 'religion'].map((id) => [id, byId(s.skills, id).bonus]),
      ),
      // Cantrips, those she prepared, and those always prepared. The polar land gives a cantrip too.
      spells: [
        s.spells.filter((x) => x.spell.level === 0 && !x.always).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).length,
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Dex 12 + 1 = 13 (+1), Con 14 + 2 = 16 (+3), Int 13 (+1), Wis 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [8, 13, 16, 13, 15, 10],
      saves: [-1, 1, 3, 3, 4, 0], // Int 1 + 2, Wis 2 + 2
      hp: 11, // 8 + 3
      ac: 14, // leather 11 + 1, and 2 for the shield
      initiative: 3, // 1, and 2 for Alert
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      wildShape: [undefined, undefined, undefined],
      skills: {
        nature: 5, arcana: 3, // Magician: 1 + 2 + 2, and 1 + 2
        perception: 4, // 2 + 2
        stealth: 3, // from the Criminal: 1 + 2
        religion: 1,
      },
      spells: [3, 4, 1],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Wis 15 + 2 = 17 (+3).
    expect(numbers(5)).toEqual({
      scores: [8, 13, 16, 13, 17, 10],
      saves: [-1, 1, 3, 4, 6, 0], // Int 1 + 3, Wis 3 + 3
      hp: 43, // 11, then 4 × (5 + 3)
      ac: 14,
      initiative: 4, // 1 + 3
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 3, 2],
      wildShape: [2, '1/2', 6],
      skills: {
        nature: 7, arcana: 4, // Magician: 1 + 3 + 3, and 1 + 3
        perception: 6, stealth: 4, religion: 1, // 3 + 3, 1 + 3 and 1
      },
      spells: [4, 9, 5],
    });
  });

  test('level 11', () => {
    // Proficiency +4. Wis 17 + 1 = 18 (+4), Dex 13 + 1 = 14 (+2).
    expect(numbers(11)).toEqual({
      scores: [8, 14, 16, 13, 18, 10],
      saves: [-1, 2, 3, 5, 8, 0], // Int 1 + 4, Wis 4 + 4
      hp: 91, // 11, then 10 × (5 + 3)
      ac: 15, // leather 11 + 2, and 2
      initiative: 6, // 2 + 4
      dc: 16, attack: 8, // 8 + 4 + 4, and 4 + 4
      slots: [4, 3, 3, 3, 2, 1],
      wildShape: [3, '1', 8],
      skills: {
        nature: 9, arcana: 5, // Magician: 1 + 4 + 4, and 1 + 4
        perception: 8, stealth: 6, religion: 1, // 4 + 4, 2 + 4 and 1
      },
      spells: [5, 16, 7],
    });
  });

  test('level 20', () => {
    // Proficiency +6. Wis 18 + 2 = 20, and 21 (+5) with the boon. Con 16 + 2 = 18 (+4).
    expect(numbers(20)).toEqual({
      scores: [8, 14, 18, 13, 21, 10],
      saves: [-1, 2, 4, 7, 11, 0], // Int 1 + 6, Wis 5 + 6
      hp: 183, // 8 + 4, then 19 × (5 + 4)
      ac: 15,
      initiative: 8, // 2 + 6
      dc: 19, attack: 11, // 8 + 6 + 5, and 6 + 5
      slots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      wildShape: [4, '1', 8],
      skills: {
        nature: 12, arcana: 6, // Magician: 1 + 6 + 5, and 1 + 5
        perception: 11, stealth: 8, religion: 1, // 5 + 6, 2 + 6 and 1
      },
      spells: [5, 22, 7],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(druid, 'prepared').count, 20)).toBe(choices['druid:prepared'].length);
  });
});
