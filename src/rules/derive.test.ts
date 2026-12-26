import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { library } from '../content';
import { derive, rest } from './derive';
import type { Library } from './types';

/** A level 5 Barbarian with DEX 14 and CON 16, and no species or background. */
const hero = (overrides: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  name: 'Brunna',
  level: 5,
  classId: 'barbarian',
  baseScores: { str: 15, dex: 14, con: 16, int: 10, wis: 12, cha: 8 },
  ...overrides,
});

const complete = (overrides: Partial<Character> = {}): Character =>
  hero({
    speciesId: 'dwarf',
    backgroundId: 'soldier',
    choices: {
      'barbarian:skills': ['perception', 'survival'],
      'barbarian:equipment': ['a'],
      'barbarian:weapon-mastery': ['greataxe', 'handaxe', 'javelin'],
      'barbarian:subclass': ['berserker'],
      'barbarian:primal-knowledge': ['nature'],
      'barbarian:ability-score-improvement': ['str', 'con'],
      'soldier:ability-scores': ['str', 'str', 'con'],
      'soldier:gaming-set': ['dice'],
      'soldier:equipment': ['b'],
      'common:languages': ['dwarvish', 'giant'],
    },
    ...overrides,
  });

const sheetOf = (c: Character, lib: Library = library) => derive(c, lib);
const holeIds = (c: Character) => sheetOf(c).holes.map((h) => h.id);
const choice = (c: Character, key: string) => sheetOf(c).choices.find((a) => a.key === key);
const skill = (c: Character, id: string) => sheetOf(c).skills.find((s) => s.id === id)!;
const featureKeys = (c: Character) => sheetOf(c).features.map((f) => f.key);
const rage = (c: Character) => sheetOf(c).features.find((f) => f.key === 'barbarian:rage')?.tracker;

describe('numbers', () => {
  it('works out hit points', () => {
    expect(sheetOf(hero()).hpMax).toBe(55);
    expect(sheetOf(hero({ level: 3 })).hpMax).toBe(35);
    expect(sheetOf(hero({ level: 3, speciesId: 'dwarf' })).hpMax).toBe(38);
  });

  it('gains at least 1 hit point a level', () => {
    const frail = { str: 10, dex: 10, con: 1, int: 10, wis: 10, cha: 10 };
    const weak: Library = { ...library, classes: [{ ...library.classes[0]!, hitDie: 4, fixedHp: 3 }] };
    // 4 - 5 = -1, then four levels of 1.
    expect(sheetOf(hero({ baseScores: frail }), weak).hpMax).toBe(3);
    expect(sheetOf(hero({ level: 1, baseScores: frail }), weak).hpMax).toBe(1);
  });

  it('works out armour class', () => {
    expect(sheetOf(hero()).ac).toBe(15);
    expect(sheetOf(hero({ shield: true })).ac).toBe(17);
    expect(sheetOf(hero({ armorId: 'half-plate' })).ac).toBe(17);
    expect(sheetOf(hero({ armorId: 'leather' })).ac).toBe(13);
    expect(sheetOf(hero({ armorId: 'no-such-armour' })).ac).toBe(15);
  });

  it('counts a shield only with training, or before a class is chosen', () => {
    const untrained: Library = { ...library, classes: [{ ...library.classes[0]!, shields: false }] };
    expect(sheetOf(hero({ shield: true }), untrained).ac).toBe(15);
    expect(sheetOf(hero({ shield: true, armorId: 'leather' }), untrained).ac).toBe(13);
    expect(sheetOf(hero({ shield: true, classId: null })).ac).toBe(14);
  });

  it('gives the species’ size, and whether worn armour hinders Stealth', () => {
    expect(sheetOf(hero())).toMatchObject({ size: null, stealthDisadvantage: false });
    expect(sheetOf(hero({ speciesId: 'dwarf', armorId: 'hide' }))).toMatchObject({
      size: 'Medium', stealthDisadvantage: false,
    });
    expect(sheetOf(hero({ armorId: 'half-plate' })).stealthDisadvantage).toBe(true);
  });

  it('replaces the unarmoured armour class with worn armour, even when lower', () => {
    const c = hero({ armorId: 'hide' });
    c.baseScores.dex = 20;
    expect(sheetOf(c).ac).toBe(14);
  });

  it('ignores Dexterity, penalties included, in heavy armour', () => {
    const plate: Library = {
      ...library,
      armor: [{ id: 'plate', name: 'Plate', category: 'heavy', base: 18, maxDex: 0, stealthDisadvantage: true }],
    };
    for (const dex of [6, 18]) {
      const c = hero({ armorId: 'plate' });
      c.baseScores.dex = dex;
      expect(sheetOf(c, plate).ac).toBe(18);
    }
  });

  it('adds armour class, initiative and hit point bonuses', () => {
    const [dwarf] = library.species;
    const boons: Library = {
      ...library,
      species: [{
        ...dwarf!,
        features: [{
          id: 'boons', name: 'Boons', level: 1, text: '',
          effects: [
            { kind: 'bonus', target: 'ac', value: 1 },
            { kind: 'bonus', target: 'initiative', value: 4 },
            { kind: 'bonus', target: 'hpMax', value: 7 },
          ],
        }],
      }],
    };
    const s = sheetOf(hero({ speciesId: 'dwarf' }), boons);
    expect([s.ac, s.initiative, s.hpMax]).toEqual([16, 6, 62]);
  });

  it('uses the best armour class it can when CON is blank', () => {
    const c = hero();
    c.baseScores.con = null;
    expect(sheetOf(c).ac).toBe(12);
    expect(sheetOf(c).hpMax).toBeNull();
  });

  it('works out speed', () => {
    expect(sheetOf(hero({ level: 5, speciesId: 'dwarf' })).speed).toBe(40);
    expect(sheetOf(hero({ level: 4, speciesId: 'dwarf' })).speed).toBe(30);
    expect(sheetOf(hero()).speed).toBeNull();
  });

  it('works out modifiers, saves, skills, initiative and hit dice', () => {
    const s = sheetOf(hero({ backgroundId: 'soldier' }));
    expect(s.proficiencyBonus).toBe(3);
    expect(s.abilities.str).toEqual({ score: 15, mod: 2, save: 5, saveProficient: true });
    expect(s.abilities.cha).toEqual({ score: 8, mod: -1, save: -1, saveProficient: false });
    expect(s.skills.find((k) => k.id === 'athletics')).toMatchObject({ bonus: 5, proficient: true });
    expect(s.skills.find((k) => k.id === 'stealth')).toMatchObject({ bonus: 2, proficient: false });
    expect(s.initiative).toBe(2);
    expect(s.hitDice).toBe('5d12');
    expect(sheetOf(hero({ level: 4 })).proficiencyBonus).toBe(2);
  });

  it('treats a silly score as blank', () => {
    const c = hero();
    c.baseScores.str = 99;
    const s = sheetOf(c);
    expect(s.abilities.str).toMatchObject({ score: null, mod: null, save: null });
    expect(s.holes.find((h) => h.id === 'abilities')?.missing).toBe(1);
    expect(skill(c, 'athletics').bonus).toBeNull();
  });

  it('clamps current hit points', () => {
    expect(sheetOf(hero()).currentHp).toBe(55);
    expect(sheetOf(hero({ currentHp: 0 })).currentHp).toBe(0);
    expect(sheetOf(hero({ currentHp: 500 })).currentHp).toBe(55);
    expect(sheetOf(hero({ currentHp: -3 })).currentHp).toBe(0);
    expect(sheetOf(hero({ classId: null, currentHp: 10 })).currentHp).toBeNull();
  });
});

describe('holes', () => {
  it('lists what a new character is missing, without made-up numbers', () => {
    const s = sheetOf(newCharacter());
    expect(s.holes.map((h) => h.id)).toEqual([
      'name', 'species', 'class', 'background', 'abilities', 'common:languages',
    ]);
    expect(s.holes.map((h) => h.label)).toEqual([
      'Name', 'Species', 'Class', 'Background', 'Ability scores', 'Languages',
    ]);
    expect(s.holes.map((h) => h.missing)).toEqual([1, 1, 1, 1, 6, 2]);
    expect(s.holes.at(-1)?.choiceKey).toBe('common:languages');
    expect([s.hpMax, s.currentHp, s.ac, s.speed, s.initiative, s.hitDice]).toEqual(
      [null, null, null, null, null, null],
    );
    expect(JSON.stringify(s)).not.toContain('NaN');
  });

  it('counts a name of only spaces as missing', () => {
    expect(holeIds(hero({ name: '   ' }))).toContain('name');
  });

  it('treats an unknown id as not chosen', () => {
    expect(holeIds(hero({ speciesId: 'no-such-thing' }))).toContain('species');
    expect(holeIds(hero({ classId: 'no-such-thing' }))).toContain('class');
    expect(holeIds(hero({ backgroundId: 'no-such-thing' }))).toContain('background');
  });

  it('has none for a finished level 5 Dwarf Soldier Barbarian', () => {
    expect(sheetOf(complete()).holes).toEqual([]);
  });

  it('lists the active choices in source order', () => {
    expect(sheetOf(complete()).choices.map((a) => a.key)).toEqual([
      'barbarian:skills',
      'barbarian:equipment',
      'barbarian:weapon-mastery',
      'barbarian:subclass',
      'barbarian:primal-knowledge',
      'barbarian:ability-score-improvement',
      'soldier:ability-scores',
      'soldier:gaming-set',
      'soldier:equipment',
      'common:languages',
    ]);
  });
});

describe('choices', () => {
  it('gives background skills before picks, so a repeated pick becomes a hole', () => {
    const picked = hero({ choices: { 'barbarian:skills': ['athletics', 'perception'] } });
    expect(choice(picked, 'barbarian:skills')?.chosen).toEqual(['athletics', 'perception']);

    const soldier = { ...picked, backgroundId: 'soldier' };
    expect(choice(soldier, 'barbarian:skills')?.chosen).toEqual(['perception']);
    expect(choice(soldier, 'barbarian:skills')?.unavailable).toContain('athletics');
    expect(sheetOf(soldier).holes.find((h) => h.id === 'barbarian:skills')?.missing).toBe(1);
  });

  it('marks every option granted elsewhere as unavailable', () => {
    const c = hero({ backgroundId: 'soldier', choices: { 'barbarian:primal-knowledge': ['nature'] } });
    expect(choice(c, 'barbarian:skills')?.unavailable).toEqual(['athletics', 'intimidation', 'nature']);
    expect(choice(c, 'barbarian:primal-knowledge')?.unavailable).toEqual(['athletics', 'intimidation']);
  });

  it('gives a skill picked twice to the earlier choice', () => {
    const c = hero({
      choices: { 'barbarian:skills': ['nature'], 'barbarian:primal-knowledge': ['nature'] },
    });
    expect(choice(c, 'barbarian:skills')?.chosen).toEqual(['nature']);
    expect(choice(c, 'barbarian:primal-knowledge')?.chosen).toEqual([]);
  });

  it('ignores unknown and repeated picks, and picks beyond the count', () => {
    const c = hero({
      level: 3,
      choices: { 'barbarian:weapon-mastery': ['bow', 'club', 'club', 'dagger', 'mace'] },
    });
    expect(choice(c, 'barbarian:weapon-mastery')?.chosen).toEqual(['club', 'dagger']);
    expect(c.choices['barbarian:weapon-mastery']).toHaveLength(5);
    expect(choice({ ...c, level: 4 }, 'barbarian:weapon-mastery')?.chosen).toEqual([
      'club', 'dagger', 'mace',
    ]);
  });

  it.each([
    [['str', 'str', 'con'], 17, 14, 17, 0],
    [['str', 'dex', 'con'], 16, 15, 17, 0],
    [['str', 'str', 'str'], 17, 14, 16, 1],
  ])('applies the boosts %j', (picks, str, dex, con, missing) => {
    const c = hero({ level: 1, backgroundId: 'soldier', choices: { 'soldier:ability-scores': picks } });
    const s = sheetOf(c);
    expect([s.abilities.str.score, s.abilities.dex.score, s.abilities.con.score]).toEqual([str, dex, con]);
    expect(s.holes.find((h) => h.id === 'soldier:ability-scores')?.missing ?? 0).toBe(missing);
  });

  it('keeps a score at 20, with the boost still counting as made', () => {
    const c = complete();
    c.baseScores.str = 20;
    expect(sheetOf(c).abilities.str.score).toBe(20);
    expect(sheetOf(c).holes).toEqual([]);
  });

  it('caps a boost that would pass 20', () => {
    const c = hero({
      level: 1,
      backgroundId: 'soldier',
      choices: { 'soldier:ability-scores': ['str', 'str'] },
    });
    c.baseScores.str = 19;
    expect(sheetOf(c).abilities.str.score).toBe(20);
  });

  it('adds equipment, tools, languages and proficiencies', () => {
    const s = sheetOf(complete());
    expect(s.equipment).toEqual(['Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP', '50 GP']);
    expect(s.proficiencies).toEqual({
      weapons: ['Simple weapons', 'Martial weapons'],
      armor: ['Light armour', 'Medium armour', 'Shields'],
      tools: ['Gaming Set (Dice)'],
      languages: ['Common', 'Dwarvish', 'Giant'],
    });
  });

  it('offers the subclasses of the class, and adds the chosen one’s features', () => {
    expect(choice(complete(), 'barbarian:subclass')?.choice.options).toEqual([
      { id: 'berserker', name: 'Path of the Berserker' },
    ]);
    expect(featureKeys(complete())).toContain('berserker:frenzy');
    expect(library.classes[0]!.features.flatMap((f) => f.choices ?? [])
      .find((c) => c.kind === 'subclass')?.options).toEqual([]);
  });

  it('routes by kind, not by id', () => {
    const [soldier] = library.backgrounds;
    const renamed: Library = {
      ...library,
      backgrounds: [{ ...soldier!, id: 'other', choices: soldier!.choices.map((c) => ({ ...c, id: `x-${c.id}` })) }],
    };
    const c = hero({
      level: 1,
      backgroundId: 'other',
      choices: { 'other:x-ability-scores': ['str', 'str', 'con'], 'other:x-gaming-set': ['dice'] },
    });
    expect(sheetOf(c, renamed).abilities.str.score).toBe(17);
    expect(sheetOf(c, renamed).proficiencies.tools).toEqual(['Gaming Set (Dice)']);
  });

  it('takes features and their picks in level order, however the class lists them', () => {
    const [barbarian] = library.classes;
    const reversed: Library = {
      ...library,
      classes: [{ ...barbarian!, features: [...barbarian!.features].reverse() }],
    };
    // A level 1 choice given to Weapon Mastery competes with level 3 Primal Knowledge.
    reversed.classes[0]!.features = reversed.classes[0]!.features.map((f) =>
      f.id === 'weapon-mastery'
        ? { ...f, choices: [{ ...f.choices![0]!, kind: 'skill', options: [{ id: 'nature', name: 'Nature' }] }] }
        : f,
    );
    const c = hero({
      choices: { 'barbarian:weapon-mastery': ['nature'], 'barbarian:primal-knowledge': ['nature'] },
    });
    const s = sheetOf(c, reversed);
    expect(s.choices.find((a) => a.key === 'barbarian:weapon-mastery')?.chosen).toEqual(['nature']);
    expect(s.choices.find((a) => a.key === 'barbarian:primal-knowledge')?.chosen).toEqual([]);
    const levels = s.features.map((f) => f.feature.level);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it('hides choices when level or class changes, and restores them', () => {
    const c = complete();
    const low = { ...c, level: 2 };
    expect(featureKeys(low)).not.toContain('berserker:frenzy');
    expect(choice(low, 'barbarian:subclass')).toBeUndefined();
    expect(featureKeys({ ...low, level: 5 })).toContain('berserker:frenzy');

    const unclassed = { ...c, classId: null };
    expect(featureKeys(unclassed)).not.toContain('berserker:frenzy');
    expect(choice(unclassed, 'barbarian:skills')).toBeUndefined();
    expect(sheetOf({ ...unclassed, classId: 'barbarian' })).toEqual(sheetOf(c));
  });

  it('does not change its input', () => {
    const c = complete({ trackersUsed: { 'barbarian:rage': 9 }, currentHp: 500 });
    const before = structuredClone(c);
    sheetOf(c);
    rest(c, 'long', library);
    expect(c).toEqual(before);
  });
});

describe('trackers and rests', () => {
  const tired = () =>
    complete({
      level: 3,
      currentHp: 4,
      trackersUsed: { 'barbarian:rage': 3, 'dwarf:stonecunning': 2, 'gone:thing': 1 },
    });

  it('counts uses, clamped to the maximum', () => {
    expect(rage(tired())).toEqual({ key: 'barbarian:rage', max: 3, used: 3 });
    expect(rage({ ...tired(), level: 2 })).toEqual({ key: 'barbarian:rage', max: 2, used: 2 });
    expect(rage(hero({ trackersUsed: { 'barbarian:rage': -1 } }))?.used).toBe(0);
    expect(sheetOf(tired()).features.find((f) => f.key === 'dwarf:stonecunning')?.tracker?.max).toBe(2);
  });

  it('restores some uses on a short rest and leaves hit points', () => {
    const after = rest(tired(), 'short', library);
    expect(after.trackersUsed).toEqual({ 'barbarian:rage': 2, 'dwarf:stonecunning': 2, 'gone:thing': 1 });
    expect(after.currentHp).toBe(4);
  });

  it('restores everything on a long rest', () => {
    const before = tired();
    const after = rest(before, 'long', library);
    expect(after).not.toBe(before);
    expect(after.trackersUsed).toEqual({ 'barbarian:rage': 0, 'dwarf:stonecunning': 0, 'gone:thing': 1 });
    expect(after.currentHp).toBeNull();
    expect(sheetOf(after).currentHp).toBe(sheetOf(after).hpMax);
  });
});
