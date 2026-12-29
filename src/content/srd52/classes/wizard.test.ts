import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { editPicks } from '../../../rules/choices';
import { derive, rest } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, type CasterRow } from '../../testHelpers';
import { evoker, wizard } from './wizard';

const SUGGESTED = { str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 };
const OF_EVOCATION = { 'wizard:subclass': ['evoker'] };

/** A Dwarf Soldier Wizard with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Wim', speciesId: 'dwarf', classId: 'wizard', backgroundId: 'soldier', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const optionIds = (changes: Partial<Character>, key: string) => offers(changes, key).choice.options.map((o) => o.id);
const onSheet = (changes: Partial<Character>, key: string) => sheet(changes).features.find((f) => f.key === key);
const spellIds = (changes: Partial<Character>) => sheet(changes).spells.map((s) => s.spell.id);
const holes = (changes: Partial<Character>) => sheet(changes).holes.map((h) => [h.label, h.missing]);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The Wizard Features table, page 77, as printed: features, Cantrips, Prepared Spells, slots by spell level. It has no column of its own. */
const TABLE: CasterRow<null>[] = [
  [['Spellcasting', 'Ritual Adept', 'Arcane Recovery'], null, 3, 4, [2]],
  [['Scholar'], null, 3, 5, [3]],
  [['Wizard Subclass'], null, 3, 6, [4, 2]],
  [['Ability Score Improvement'], null, 4, 7, [4, 3]],
  [['Memorize Spell'], null, 4, 9, [4, 3, 2]],
  [[], null, 4, 10, [4, 3, 3]],
  [[], null, 4, 11, [4, 3, 3, 1]],
  [['Ability Score Improvement (level 8)'], null, 4, 12, [4, 3, 3, 2]],
  [[], null, 4, 14, [4, 3, 3, 3, 1]],
  [[], null, 5, 15, [4, 3, 3, 3, 2]],
  [[], null, 5, 16, [4, 3, 3, 3, 2, 1]],
  [['Ability Score Improvement (level 12)'], null, 5, 16, [4, 3, 3, 3, 2, 1]],
  [[], null, 5, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], null, 5, 18, [4, 3, 3, 3, 2, 1, 1]],
  [[], null, 5, 19, [4, 3, 3, 3, 2, 1, 1, 1]],
  [['Ability Score Improvement (level 16)'], null, 5, 21, [4, 3, 3, 3, 2, 1, 1, 1]],
  [[], null, 5, 22, [4, 3, 3, 3, 2, 1, 1, 1, 1]],
  [['Spell Mastery'], null, 5, 23, [4, 3, 3, 3, 3, 1, 1, 1, 1]],
  [['Epic Boon'], null, 5, 24, [4, 3, 3, 3, 3, 2, 1, 1, 1]],
  [['Signature Spells'], null, 5, 25, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
];

describe('Wizard', () => {
  test('core traits', () => {
    expect(wizard).toMatchObject({
      id: 'wizard', name: 'Wizard', hitDie: 6, fixedHp: 4, saves: ['int', 'wis'],
      weapons: ['Simple weapons'], armor: [], shields: false, tools: [], suggestedScores: SUGGESTED,
    });
  });

  test('still asks for all his prepared spells while the book has fewer', () => {
    const asks = (level: number, inBook: number, prepared: number) => {
      const book = optionIds({ level }, 'wizard:spellbook').slice(0, inBook);
      const choices = { 'wizard:spellbook': book, 'wizard:prepared': book.slice(0, prepared) };
      const { count, runsShort } = offers({ level, choices }, 'wizard:prepared');
      const missing = holes({ level, choices }).find(([label]) => label === 'Prepared Wizard spells')?.[1] ?? 0;
      return { count, runsShort, missing };
    };
    expect(asks(1, 0, 0)).toEqual({ count: 4, runsShort: undefined, missing: 4 });
    expect(asks(1, 3, 3)).toEqual({ count: 4, runsShort: undefined, missing: 1 });
    expect(asks(5, 6, 6)).toEqual({ count: 9, runsShort: undefined, missing: 3 });
    // With the book full, there is enough for all of them.
    expect(asks(1, 6, 0)).toEqual({ count: 4, runsShort: undefined, missing: 4 });
    expect(asks(5, 14, 9)).toEqual({ count: 9, runsShort: undefined, missing: 0 });
  });

  test('chooses 2 of its skills and an equipment package', () => {
    expect(choice(wizard, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(wizard, 'skills').options.map((o) => o.id)).toEqual([
      'arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion',
    ]);
    const equipment = choice(wizard, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', '2 Daggers, Arcane Focus (Quarterstaff), Robe, Spellbook, Scholar’s Pack, 5 GP'],
      ['B', '55 GP'],
    ]);
  });

  testCasterTable(wizard, () => null, TABLE);

  test('casts with Intelligence, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'wizard:spellcasting', ability: 'int', restore: 'long', dc: 12, attack: 4 }]);
  });

  test('has a spell save DC of 15 at level 5 with Intelligence 18', () => {
    expect(sheet({ level: 5, baseScores: { ...SUGGESTED, int: 18 } }).castings[0]!.dc).toBe(15);
  });

  test('Arcane Recovery works once a Long Rest', () => {
    expect(feature(wizard, 'arcane-recovery').tracker).toMatchObject({ max: 1, shortRest: 0, longRest: 'all' });
  });

  test('Arcane Recovery says how many levels of slots come back: half the level, rounded up', () => {
    const at = (level: number) => onSheet({ level }, 'wizard:arcane-recovery')!.column!.value;
    expect(steps(at)).toEqual([
      [1, '1'], [3, '2'], [5, '3'], [7, '4'], [9, '5'], [11, '6'], [13, '7'], [15, '8'], [17, '9'], [19, '10'],
    ]);
    expect(feature(wizard, 'arcane-recovery')).toMatchObject({
      column: { name: 'Slot levels to recover' }, tracker: { note: 'Untick the slots yourself.' },
    });
  });

  test('can cast Rituals from the book', () => {
    expect(sheet().ritualsFromBook).toBe(true);
    expect(sheet({ classId: 'bard' }).ritualsFromBook).toBe(false);
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and is told of Boon of Spell Recall', () => {
    expect(feature(wizard, 'ability-score-improvement').text).toContain('at Wizard levels 8, 12, and 16.');
    expect(feature(wizard, 'epic-boon').text).toContain('Boon of Spell Recall is recommended.');
  });
});

describe('the spellbook', () => {
  const BOOK = ['detect-magic', 'feather-fall', 'mage-armor', 'magic-missile', 'sleep', 'thunderwave'];
  const PREPARED = ['mage-armor', 'magic-missile', 'sleep', 'thunderwave'];
  const picks = { 'wizard:spellbook': BOOK, 'wizard:prepared': PREPARED };
  const inBook = (changes: Partial<Character>) => sheet(changes).book.map((s) => s.id);

  test('starts with 6 spells and gains 2 each level', () => {
    const { count } = choice(wizard, 'spellbook');
    expect(Array.from({ length: 20 }, (_, i) => valueAt(count, i + 1))).toEqual(Array.from({ length: 20 }, (_, i) => 6 + 2 * i));
  });

  test('takes Wizard spells of a level he has slots for, and no cantrips', () => {
    for (const key of ['wizard:spellbook', 'wizard:copied']) {
      expect(levelsOf(optionIds({}, key)), key).toEqual([1]);
      expect(levelsOf(optionIds({ level: 5 }, key)), key).toEqual([1, 2, 3]);
      expect(levelsOf(optionIds({ level: 20 }, key)), key).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      for (const id of optionIds({ level: 20 }, key)) expect(byId(library.spells, id).lists, id).toContain('wizard');
    }
  });

  test('is where he prepares spells from, and only there', () => {
    expect(optionIds({}, 'wizard:prepared')).toEqual([]);
    expect(optionIds({ choices: picks }, 'wizard:prepared').sort()).toEqual(BOOK);
    expect(spellIds({ choices: picks })).toEqual(PREPARED);
    expect(inBook({ choices: picks })).toEqual(['detect-magic', 'feather-fall']);
  });

  test('a spell taken out goes from the prepared ones too, and one put back returns to them', () => {
    const c = character({ choices: picks });
    const edit = (from: Character, chosen: string[]): Character => {
      const active = derive(from, library).choices.find((a) => a.key === 'wizard:spellbook')!;
      return { ...from, choices: { ...from.choices, 'wizard:spellbook': editPicks(from, active, chosen) } };
    };
    const out = edit(c, BOOK.filter((id) => id !== 'sleep'));
    expect(spellIds(out)).toEqual(['mage-armor', 'magic-missile', 'thunderwave']);
    expect(holes(out)).toEqual(expect.arrayContaining([['Spells in your spellbook', 1], ['Prepared Wizard spells', 1]]));
    expect(spellIds(edit(out, BOOK))).toEqual(PREPARED);
  });

  test('copied spells go in it, never show as still to choose, and are not on offer again', () => {
    const copied = { ...picks, 'wizard:copied': ['shield'] };
    const labels = (changes: Partial<Character>) => holes(changes).map(([label]) => label);
    for (const level of [1, 5, 20]) {
      expect(labels({ level }), `level ${level}`).not.toContain('Spells copied into your spellbook');
      expect(labels({ level, choices: copied }), `level ${level}`).not.toContain('Spells copied into your spellbook');
    }
    expect(inBook({ choices: copied })).toContain('shield');
    expect(optionIds({ choices: copied }, 'wizard:prepared')).toContain('shield');
    expect(offers({ choices: copied }, 'wizard:spellbook').unavailable).toEqual(['shield']);
    expect(offers({ choices: copied }, 'wizard:copied').unavailable.sort()).toEqual(BOOK);
  });

  test('has labels that say which list is which, in the order he fills them', () => {
    const wizardHoles = (changes: Partial<Character>) => sheet(changes).choices
      .filter((a) => a.choice.kind === 'spell').map((a) => a.choice.label);
    expect(wizardHoles({ level: 20, choices: OF_EVOCATION })).toEqual([
      'Wizard cantrips', 'Spells in your spellbook', 'Prepared Wizard spells', 'Spells copied into your spellbook',
      'Spell Mastery: level 1 spell', 'Spell Mastery: level 2 spell', 'Signature Spells',
      'Evocation spells for your spellbook',
    ]);
  });
});

describe('Scholar', () => {
  const key = 'wizard:scholar';
  const at2 = (...skills: string[]): Partial<Character> => ({ level: 2, choices: { 'wizard:skills': skills } });

  test('offers its six skills, of those he is proficient in', () => {
    expect(optionIds(at2(), key)).toEqual([]);
    // The Soldier has Athletics and Intimidation.
    expect(optionIds(at2('insight', 'nature'), key)).toEqual(['nature']);
    expect(optionIds(at2('arcana', 'history'), key)).toEqual(['arcana', 'history']);
    expect(choice(wizard, 'scholar').options.map((o) => o.name)).toEqual([
      'Arcana', 'History', 'Investigation', 'Medicine', 'Nature', 'Religion',
    ]);
  });

  test('gives Expertise in the one he picks', () => {
    const { skills } = sheet({ level: 2, choices: { 'wizard:skills': ['arcana', 'history'], [key]: ['arcana'] } });
    expect(byId(skills, 'arcana')).toMatchObject({ expert: true, bonus: 6 }); // 2 + 2 + 2
    expect(byId(skills, 'history')).toMatchObject({ expert: false, bonus: 4 });
  });
});

describe('Spell Mastery and Signature Spells', () => {
  const choices = {
    'wizard:spellbook': [
      'magic-missile', 'shield', 'detect-magic', 'web', 'misty-step', 'invisibility', 'fireball', 'counterspell', 'fly', 'blight',
    ],
    'wizard:prepared': ['magic-missile', 'web', 'fireball', 'fly', 'blight'],
  };

  test('Spell Mastery offers a level 1 and a level 2 spell in the book that take an action', () => {
    expect(sheet({ level: 17, choices }).choices.map((a) => a.key)).not.toContain('wizard:spell-mastery-1');
    expect(optionIds({ level: 18, choices }, 'wizard:spell-mastery-1')).toEqual(['detect-magic', 'magic-missile']);
    expect(optionIds({ level: 18, choices }, 'wizard:spell-mastery-2')).toEqual(['invisibility', 'web']);
  });

  test('mastered spells are always prepared and cast at will, and free a prepared place', () => {
    const mastered = { ...choices, 'wizard:spell-mastery-1': ['magic-missile'], 'wizard:spell-mastery-2': ['invisibility'] };
    const { spells, choices: active } = sheet({ level: 18, choices: mastered });
    for (const id of ['magic-missile', 'invisibility']) {
      const all = spells.filter((s) => s.spell.id === id);
      expect(all, id).toMatchObject([{ from: 'Spell Mastery', always: true, free: 'atWill', ability: 'int' }]);
    }
    expect(active.find((a) => a.key === 'wizard:prepared')!.chosen).toEqual(['web', 'fireball', 'fly', 'blight']);
  });

  test('Signature Spells are two level 3 spells of the book, each free once a Short or Long Rest', () => {
    expect(optionIds({ level: 20, choices }, 'wizard:signature-spells')).toEqual(['counterspell', 'fireball', 'fly']);
    const key = (id: string) => `wizard:signature-spells/free-${id}`;
    const c = character({
      level: 20,
      choices: { ...choices, 'wizard:signature-spells': ['fireball', 'counterspell'] },
      trackersUsed: { [key('fireball')]: 1 },
    });
    const uses = (who: Character) => derive(who, library).spells.flatMap(({ spell, always, free }) =>
      typeof free === 'object' ? [[spell.id, always, free.max, free.used]] : [],
    );
    expect(uses(c)).toEqual([['counterspell', true, 1, 0], ['fireball', true, 1, 1]]);
    expect(uses(rest(c, 'short', library))).toEqual([['counterspell', true, 1, 0], ['fireball', true, 1, 0]]);
    expect(uses(rest(c, 'long', library))).toEqual([['counterspell', true, 1, 0], ['fireball', true, 1, 0]]);
  });
});

describe('Evoker', () => {
  test('gains its features at the right levels', () => {
    expect(evoker).toMatchObject({ id: 'evoker', name: 'Evoker', classId: 'wizard' });
    expect(evoker.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'evocation-savant', 'Evocation Savant'],
      [3, 'potent-cantrip', 'Potent Cantrip'],
      [6, 'sculpt-spells', 'Sculpt Spells'],
      [10, 'empowered-evocation', 'Empowered Evocation'],
      [14, 'overchannel', 'Overchannel'],
    ]);
  });

  test('is introduced by its tagline and paragraph', () => {
    const [tagline, first, ...more] = evoker.description!.split('\n');
    expect(tagline).toBe('Create Explosive Elemental Effects');
    expect(first).toMatch(/^Your studies focus on magic .* seek their own gain\.$/);
    expect(more).toEqual([]);
  });

  test('Evocation Savant puts 2 Evocation spells in the book, and 1 more with each new level of slots', () => {
    const at = (level: number) => sheet({ level, choices: OF_EVOCATION }).choices.find((a) => a.key === 'evoker:evocation-savant');
    expect(steps((level) => at(level)?.count)).toEqual([
      [1, undefined], [3, 2], [5, 3], [7, 4], [9, 5], [11, 6], [13, 7], [15, 8], [17, 9],
    ]);
    const offered = at(3)!.choice.options.map((o) => byId(library.spells, o.id));
    expect(levelsOf(offered.map((s) => s.id))).toEqual([1, 2]);
    for (const s of offered) expect(s, s.id).toMatchObject({ school: 'evocation', lists: expect.arrayContaining(['wizard']) });
    const choices = { ...OF_EVOCATION, 'evoker:evocation-savant': ['shatter', 'scorching-ray'] };
    expect(sheet({ level: 3, choices }).book.map((s) => s.id).sort()).toEqual(['scorching-ray', 'shatter']);
    expect(optionIds({ level: 3, choices }, 'wizard:prepared').sort()).toEqual(['scorching-ray', 'shatter']);
    expect(offers({ level: 3, choices }, 'wizard:spellbook').unavailable.sort()).toEqual(['scorching-ray', 'shatter']);
  });

  test('gives no spells outright, at any level', () => {
    for (let level = 1; level <= 20; level++) expect(spellIds({ level, choices: OF_EVOCATION }), `level ${level}`).toEqual([]);
  });

  test('Overchannel says in a paragraph of its own what each more use costs', () => {
    const paragraphs = feature(evoker, 'overchannel').text.split('\n');
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[2]).toMatch(/^Each time you use this feature again .* increases by 1d12\.$/);
  });

  test('Overchannel counts its uses, as each hurts more, until a Long Rest', () => {
    const key = 'evoker:overchannel';
    const used = (c: Character) => derive(c, library).features.find((f) => f.key === key)!.tracker;
    const c = character({ level: 14, choices: OF_EVOCATION, trackersUsed: { [key]: 3 } });
    expect(used(c)).toEqual({ key, max: null, used: 3 });
    expect(used(rest(c, 'short', library))!.used).toBe(3);
    expect(used(rest(c, 'long', library))!.used).toBe(0);
  });
});

describe('what is still to choose for his spells', () => {
  const first = {
    'wizard:cantrips': ['light', 'mage-hand', 'ray-of-frost'],
    'wizard:spellbook': ['detect-magic', 'feather-fall', 'mage-armor', 'magic-missile', 'sleep', 'thunderwave'],
    'wizard:prepared': ['mage-armor', 'magic-missile', 'sleep', 'thunderwave'],
    'wizard:skills': ['arcana', 'history'],
  };
  const spellHoles = (level: number, choices = {}) =>
    holes({ level, choices }).filter(([label]) => /spell|cantrip|Scholar/i.test(label as string));

  test('level 1: cantrips, then the book, then the prepared ones', () => {
    expect(spellHoles(1)).toEqual([['Wizard cantrips', 3], ['Spells in your spellbook', 6], ['Prepared Wizard spells', 4]]);
    expect(spellHoles(1, first)).toEqual([]);
  });

  test('level 2: two more for the book, one more prepared, and a skill', () => {
    expect(spellHoles(2, first)).toEqual([
      ['Spells in your spellbook', 2], ['Prepared Wizard spells', 1], ['Scholar: a skill for Expertise', 1],
    ]);
  });

  test('level 3: and the Evoker’s own two', () => {
    expect(spellHoles(3, { ...first, ...OF_EVOCATION })).toEqual([
      ['Spells in your spellbook', 4], ['Prepared Wizard spells', 2], ['Scholar: a skill for Expertise', 1],
      ['Evocation spells for your spellbook', 2],
    ]);
  });
});

describe('Wim, a finished Dwarf Soldier Evoker', () => {
  // Every pick he makes by level 20, in the order he makes them. Lower levels use the first of them.
  const choices = {
    ...OF_EVOCATION,
    'common:languages': ['elvish', 'halfling'],
    'soldier:ability-scores': ['con', 'con', 'dex'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['a'],
    'wizard:skills': ['arcana', 'investigation'],
    'wizard:equipment': ['a'],
    'wizard:scholar': ['arcana'],
    'wizard:cantrips': ['light', 'mage-hand', 'ray-of-frost', 'fire-bolt', 'minor-illusion'],
    'wizard:spellbook': [
      'detect-magic', 'feather-fall', 'mage-armor', 'magic-missile', 'sleep', 'thunderwave', // 6 at level 1
      'shield', 'find-familiar', 'misty-step', 'web', 'invisibility', 'hold-person', 'counterspell', 'fly', // 14 at level 5
      'haste', 'dispel-magic', 'polymorph', 'banishment', 'greater-invisibility', 'dimension-door',
      'hold-monster', 'telekinesis', 'scrying', 'dominate-person', 'disintegrate', 'globe-of-invulnerability', // 26 at level 11
      'true-seeing', 'mass-suggestion', 'teleport', 'plane-shift', 'etherealness', 'finger-of-death',
      'maze', 'mind-blank', 'power-word-stun', 'dominate-monster', 'wish', 'time-stop', 'foresight', 'gate',
      'shapechange', 'prismatic-wall', 'true-polymorph', 'weird', // 44 at level 20
    ],
    'evoker:evocation-savant': [
      'burning-hands', 'shatter', 'fireball', 'ice-storm', 'cone-of-cold', 'chain-lightning', 'delayed-blast-fireball', 'sunburst', 'meteor-swarm',
    ],
    'wizard:prepared': [
      'mage-armor', 'magic-missile', 'sleep', 'thunderwave', // 4 at level 1
      'shield', 'misty-step', 'shatter', 'fireball', 'counterspell', // 9 at level 5
      'fly', 'polymorph', 'ice-storm', 'cone-of-cold', 'hold-monster', 'telekinesis', 'disintegrate', // 16 at level 11
      'teleport', 'maze', 'sunburst', 'wish', 'time-stop', 'foresight', 'gate', 'meteor-swarm', 'chain-lightning', // 25 at level 19 or before
      'web', 'haste', 'banishment', 'scrying', // in place of those always prepared by level 20
    ],
    'wizard:spell-mastery-1': ['magic-missile'],
    'wizard:spell-mastery-2': ['web'],
    'wizard:signature-spells': ['fireball', 'fly'],
    'wizard:ability-score-improvement': ['int', 'int'],
    'wizard:ability-score-improvement-8': ['int', 'dex'],
    'wizard:ability-score-improvement-12': ['int', 'int'],
    'wizard:ability-score-improvement-16': ['dex', 'con'],
    'wizard:epic-boon': ['spell-recall'],
    'wizard:epic-boon/spell-recall/ability-score': ['int'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices });
    const [casting] = s.castings;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      skills: Object.fromEntries(
        ['arcana', 'investigation', 'history', 'athletics', 'intimidation'].map((id) => [id, byId(s.skills, id).bonus]),
      ),
      // Cantrips, those he prepared, those always prepared, and the rest of the book.
      spells: [
        s.spells.filter((x) => x.spell.level === 0).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).length,
        s.book.length,
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Dex 12 + 1 = 13 (+1), Con 13 + 2 = 15 (+2), Int 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [8, 13, 15, 15, 14, 10],
      saves: [-1, 1, 2, 4, 4, 0], // Int 2 + 2, Wis 2 + 2
      hp: 9, // 6 + 2, and 1 for Dwarven Toughness
      ac: 11, // 10 + 1
      initiative: 1,
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      skills: { arcana: 4, investigation: 4, history: 2, athletics: 1, intimidation: 2 }, // 2 + 2, 2 + 2, 2, -1 + 2, 0 + 2
      spells: [3, 4, 0, 2],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Int 15 + 2 = 17 (+3).
    expect(numbers(5)).toEqual({
      scores: [8, 13, 15, 17, 14, 10],
      saves: [-1, 1, 2, 6, 5, 0], // Int 3 + 3, Wis 2 + 3
      hp: 37, // 9, then 4 × (4 + 2 + 1)
      ac: 11,
      initiative: 1,
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 3, 2],
      skills: { arcana: 9, investigation: 6, history: 3, athletics: 2, intimidation: 3 }, // Expertise: 3 + 3 + 3
      spells: [4, 9, 0, 8], // 14 and 3 in the book, 9 of them prepared
    });
  });

  test('level 11', () => {
    // Proficiency +4. Int 17 + 1 = 18 (+4), Dex 13 + 1 = 14 (+2).
    expect(numbers(11)).toEqual({
      scores: [8, 14, 15, 18, 14, 10],
      saves: [-1, 2, 2, 8, 6, 0], // Int 4 + 4, Wis 2 + 4
      hp: 79, // 9, then 10 × (4 + 2 + 1)
      ac: 12, // 10 + 2
      initiative: 2,
      dc: 16, attack: 8, // 8 + 4 + 4, and 4 + 4
      slots: [4, 3, 3, 3, 2, 1],
      skills: { arcana: 12, investigation: 8, history: 4, athletics: 3, intimidation: 4 },
      spells: [5, 16, 0, 16], // 26 and 6 in the book, 16 of them prepared
    });
  });

  test('level 20', () => {
    // Proficiency +6. Int 18 + 2 = 20, and 21 (+5) with the boon. Dex 14 + 1 = 15 (+2), Con 15 + 1 = 16 (+3).
    expect(numbers(20)).toEqual({
      scores: [8, 15, 16, 21, 14, 10],
      saves: [-1, 2, 3, 11, 8, 0], // Int 5 + 6, Wis 2 + 6
      hp: 162, // 6 + 3 + 1, then 19 × (4 + 3 + 1)
      ac: 12,
      initiative: 2,
      dc: 19, attack: 11, // 8 + 6 + 5, and 6 + 5
      slots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      skills: { arcana: 17, investigation: 11, history: 5, athletics: 5, intimidation: 6 },
      spells: [5, 25, 4, 24], // 44 and 9 in the book, 25 of them prepared and 4 always prepared
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
  });
});
