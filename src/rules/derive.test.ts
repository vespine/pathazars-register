import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn as library } from '../content';
import { byId } from '../content/testHelpers';
import { derive, rest } from './derive';
import type { Armor, Choice, Effect, Feature, Library, Tracker } from './types';

const barbarianDef = byId(library.classes, 'barbarian');
const dwarfDef = byId(library.species, 'dwarf');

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

describe('raises that would be wasted', () => {
  const ASI = 'barbarian:ability-score-improvement';
  const BOON = 'barbarian:epic-boon/truesight/ability-score';
  const topped = (key: string, overrides: Partial<Character>) => choiceOf(key, overrides).topped;
  const choiceOf = (key: string, overrides: Partial<Character>) => choice(hero(overrides), key)!;
  const str = (n: number | null) => ({ ...hero().baseScores, str: n });

  it('tells which scores are already at the highest a choice can raise them to', () => {
    expect(topped(ASI, { baseScores: str(20) })).toEqual([{ ability: 'str', score: 20, wasted: false }]);
    expect(topped(ASI, { baseScores: str(19) })).toBeUndefined();
    expect(topped(ASI, { baseScores: str(null) })).toBeUndefined();
  });

  it('counts the picks of this choice, and tells when one of them does nothing', () => {
    const picked = (base: number, picks: string[]) => topped(ASI, { baseScores: str(base), choices: { [ASI]: picks } });
    expect(picked(18, ['str'])).toBeUndefined();
    expect(picked(18, ['str', 'str'])).toEqual([{ ability: 'str', score: 20, wasted: false }]);
    expect(picked(19, ['str'])).toEqual([{ ability: 'str', score: 20, wasted: false }]);
    expect(picked(19, ['str', 'str'])).toEqual([{ ability: 'str', score: 20, wasted: true }]);
    expect(picked(20, ['str'])).toEqual([{ ability: 'str', score: 20, wasted: true }]);
    expect(picked(20, ['dex', 'dex'])).toEqual([{ ability: 'str', score: 20, wasted: false }]);
  });

  it('counts other choices up to its own highest, and gives the score on the sheet', () => {
    const choices = {
      [ASI]: ['str', 'str'], 'barbarian:epic-boon': ['truesight'], [BOON]: ['str'],
    };
    const c = { level: 20, baseScores: str(18), choices };
    expect(sheetOf(hero(c)).abilities.str.score).toBe(25);
    expect(topped('barbarian:ability-score-improvement-8', c)).toEqual([{ ability: 'str', score: 25, wasted: false }]);
    // Its own two points were needed to reach 20.
    expect(topped(ASI, c)).toEqual([{ ability: 'str', score: 25, wasted: false }]);
    // 30 is still far off.
    expect(topped(BOON, c)).toBeUndefined();
    // The boon and Primal Champion take it past 20, but another plain raise would still count.
    expect(topped('barbarian:ability-score-improvement-8', { ...c, choices: { ...choices, [ASI]: ['str'] } })).toBeUndefined();
  });

  it('gives a score above a lower highest as it is', () => {
    const lib: Library = structuredClone(library);
    byId(lib.classes, 'barbarian').features.find((f) => f.id === 'ability-score-improvement')!.choices![0]!.max = 14;
    const sheet = sheetOf(hero({ baseScores: str(17) }), lib);
    expect(sheet.choices.find((a) => a.key === ASI)!.topped).toContainEqual({ ability: 'str', score: 17, wasted: false });
  });
});

describe('numbers', () => {
  it('works out hit points', () => {
    expect(sheetOf(hero()).hpMax).toBe(55);
    expect(sheetOf(hero({ level: 3 })).hpMax).toBe(35);
    expect(sheetOf(hero({ level: 3, speciesId: 'dwarf' })).hpMax).toBe(38);
  });

  it('gains at least 1 hit point a level', () => {
    const frail = { str: 10, dex: 10, con: 1, int: 10, wis: 10, cha: 10 };
    const weak: Library = { ...library, classes: [{ ...barbarianDef, hitDie: 4, fixedHp: 3 }] };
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
    const untrained: Library = { ...library, classes: [{ ...barbarianDef, shields: false }] };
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
    const boons: Library = {
      ...library,
      species: [{
        ...dwarfDef,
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

  it('takes 10 feet from the speed in armour that needs more Strength', () => {
    const speed = (armorId: string, str: number | null, overrides: Partial<Character> = {}) =>
      sheetOf(hero({
        level: 4, speciesId: 'dwarf', armorId, baseScores: { ...hero().baseScores, str }, ...overrides,
      })).speed;
    expect([speed('chain-mail', 12), speed('chain-mail', 13)]).toEqual([20, 30]);
    expect([speed('plate', 14), speed('plate', 15), speed('ring-mail', 3)]).toEqual([20, 30, 30]);
    // The score with everything that raises it.
    const raised = { choices: { 'barbarian:ability-score-improvement': ['str'] } };
    expect(speed('chain-mail', 12, raised)).toBe(30);
    // Until there is a score, there is no telling.
    expect([speed('chain-mail', null), speed('ring-mail', null)]).toEqual([null, 30]);
  });

  it('says what the armour needs, but only when it slows him', () => {
    const tooHeavy = (armorId: string | null, str: number | null) =>
      sheetOf(hero({ level: 1, armorId, baseScores: { ...hero().baseScores, str } })).tooHeavy;
    expect(tooHeavy('plate', 14)).toEqual({ strength: 15, speedLost: 10 });
    expect(tooHeavy('chain-mail', 12)).toEqual({ strength: 13, speedLost: 10 });
    expect([tooHeavy('plate', 15), tooHeavy('ring-mail', 3), tooHeavy('plate', null), tooHeavy(null, 3)]).toEqual(
      [null, null, null, null],
    );
  });

  it('never has a speed below 0', () => {
    const lib: Library = { ...library, species: [{ ...dwarfDef, speed: 5 }] };
    const c = hero({ level: 4, speciesId: 'dwarf', armorId: 'plate', baseScores: { ...hero().baseScores, str: 8 } });
    expect(sheetOf(c, lib).speed).toBe(0);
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
    expect(barbarianDef.features.flatMap((f) => f.choices ?? [])
      .find((c) => c.kind === 'subclass')?.options).toEqual([]);
  });

  it('routes by kind, not by id', () => {
    const soldier = byId(library.backgrounds, 'soldier');
    const renamed: Library = {
      ...library,
      backgrounds: [{ ...soldier, id: 'other', choices: soldier.choices.map((c) => ({ ...c, id: `x-${c.id}` })) }],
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
    const reversed: Library = {
      ...library,
      classes: [{ ...barbarianDef, features: [...barbarianDef.features].reverse() }],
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

describe('building blocks', () => {
  /** A library whose Dwarf is swapped for a species with one trait. */
  const withTrait = (trait: Partial<Feature>, choices: Choice[] = []): Library => ({
    ...library,
    species: [{
      ...dwarfDef, id: 'turnipfolk', choices,
      features: [{ id: 'trait', name: 'Trait', level: 1, text: '', ...trait }],
    }],
  });
  const withEffects = (...effects: Effect[]) => withTrait({ effects });
  const turnip = (overrides: Partial<Character> = {}) =>
    hero({ speciesId: 'turnipfolk', classId: null, ...overrides });
  const plate: Armor = {
    id: 'plate', name: 'Plate', category: 'heavy', base: 18, maxDex: 0, stealthDisadvantage: true, strength: 15,
  };

  it('gives a bonus only in armour', () => {
    const lib = withEffects({ kind: 'bonus', target: 'ac', value: 1, when: 'armored' });
    expect(sheetOf(turnip({ armorId: 'leather' }), lib).ac).toBe(14);
    expect(sheetOf(turnip(), lib).ac).toBe(12);
  });

  it('takes away Fast Movement in Heavy armour', () => {
    const lib: Library = { ...library, armor: [...library.armor, plate] };
    expect(sheetOf(hero({ speciesId: 'dwarf', armorId: 'half-plate' }), lib).speed).toBe(40);
    expect(sheetOf(hero({ speciesId: 'dwarf', armorId: 'plate' }), lib).speed).toBe(30);
  });

  it('works out an unarmoured armour class with its own base', () => {
    const shell = (shield?: boolean) =>
      withEffects({ kind: 'unarmoredAc', base: 13, abilities: ['dex'], ...(shield === undefined ? {} : { shield }) });
    expect(sheetOf(turnip(), shell(false)).ac).toBe(15);
    // A base that rules a Shield out doesn't count while one is held: 10 + 2 + the Shield.
    expect(sheetOf(turnip({ shield: true }), shell(false)).ac).toBe(14);
    expect(sheetOf(turnip({ shield: true }), shell()).ac).toBe(17);
  });

  it('counts a bonus for no armour and no Shield only with neither', () => {
    const lib = withEffects({ kind: 'bonus', target: 'speed', value: 10, when: 'unarmoredNoShield' });
    const speed = (changes: Partial<Character> = {}) => sheetOf(turnip(changes), lib).speed;
    const base = speed({ armorId: 'leather' })!;
    expect([speed(), speed({ shield: true }), speed({ shield: true, armorId: 'leather' })]).toEqual([base + 10, base, base]);
  });

  it('rules out a base without a Shield even when the Shield is untrained', () => {
    const lib = withEffects({ kind: 'unarmoredAc', base: 20, abilities: ['dex'], shield: false });
    const untrained = { ...lib, classes: [{ ...barbarianDef, shields: false }] };
    expect(sheetOf(turnip({ classId: 'barbarian', shield: true }), untrained).ac).toBeLessThan(
      sheetOf(turnip({ classId: 'barbarian' }), untrained).ac!,
    );
  });

  it('adds training from a species', () => {
    const lib = withEffects({
      kind: 'training',
      training: {
        skills: ['stealth'], saves: ['wis'], weapons: ['Pitchforks'], languages: ['Root'],
        tools: ['Trowel'], armor: ['heavy', 'light'], shields: true,
      },
    });
    const s = sheetOf(turnip(), lib);
    expect(s.skills.find((k) => k.id === 'stealth')).toMatchObject({ proficient: true, bonus: 5 });
    expect(s.abilities.wis).toMatchObject({ saveProficient: true, save: 4 });
    expect(s.proficiencies).toEqual({
      weapons: ['Pitchforks'], armor: ['Light armour', 'Heavy armour', 'Shields'], tools: ['Trowel'],
      languages: ['Common', 'Root'],
    });
  });

  it('lists training from two places once, and trains the class for what the species knows', () => {
    const lib = withEffects({ kind: 'training', training: { weapons: ['Simple weapons'], armor: ['heavy', 'light'] } });
    const s = sheetOf(turnip({ classId: 'barbarian' }), lib);
    expect(s.proficiencies.weapons).toEqual(['Simple weapons', 'Martial weapons']);
    expect(s.proficiencies.armor).toEqual(['Light armour', 'Medium armour', 'Heavy armour', 'Shields']);
    expect(s.trained).toEqual({ armor: ['light', 'medium', 'heavy'], shields: true });
  });

  it('counts a shield trained by the species of a class that is not', () => {
    const lib: Library = {
      ...withEffects({ kind: 'training', training: { shields: true } }),
      classes: [{ ...barbarianDef, shields: false }],
    };
    expect(sheetOf(turnip({ classId: 'barbarian', shield: true }), lib).ac).toBe(17);
  });

  it('lists the tools of a class', () => {
    const lib: Library = { ...library, classes: [{ ...barbarianDef, tools: ['Lamp Oil'] }] };
    expect(sheetOf(hero(), lib).proficiencies.tools).toEqual(['Lamp Oil']);
  });

  it('raises scores in order of their caps', () => {
    const boost: Choice = {
      id: 'boon', label: 'Boon', count: { 1: 1 }, kind: 'abilityBoost', max: 30,
      options: [{ id: 'str', name: 'Strength' }],
    };
    const lib = withTrait({ effects: [{ kind: 'ability', ability: 'str', value: 4, max: 25 }] }, [boost]);
    const c = turnip({ choices: { 'turnipfolk:boon': ['str'] } });
    c.baseScores.str = 20;
    expect(sheetOf(c, lib).abilities.str).toMatchObject({ score: 25, mod: 7 });
    // The higher cap goes last, so it is not wasted: 20 + 4, capped at 22, then 1 more.
    const low = withTrait({ effects: [{ kind: 'ability', ability: 'str', value: 4, max: 22 }] }, [boost]);
    expect(sheetOf(c, low).abilities.str.score).toBe(23);
  });

  it('never lowers a score that is already above a cap', () => {
    const lib = withEffects({ kind: 'ability', ability: 'str', value: 2, max: 13 });
    expect(sheetOf(turnip(), lib).abilities.str.score).toBe(15);
    const c = turnip();
    c.baseScores.str = null;
    expect(sheetOf(c, lib).abilities.str.score).toBeNull();
  });

  it('works out bonuses that follow the character', () => {
    const lib = withEffects(
      { kind: 'bonus', target: 'initiative', value: { proficiencyBonus: true } },
      { kind: 'bonus', target: 'speed', value: { byLevel: { 1: 5, 5: 10 } } },
      { kind: 'bonus', target: 'ac', value: { ability: 'wis', min: 0 } },
    );
    expect(sheetOf(turnip(), lib)).toMatchObject({ initiative: 5, speed: 40, ac: 13 });
  });

  it('counts a bonus it cannot work out as 0', () => {
    const lib = withEffects({ kind: 'bonus', target: 'ac', value: { ability: 'wis', min: 0 } });
    const c = turnip();
    c.baseScores.wis = null;
    expect(sheetOf(c, lib).ac).toBe(12);
  });

  it('takes effects from chosen options', () => {
    const lib = withTrait({
      choices: [{
        id: 'style', label: 'Style', count: { 1: 1 }, kind: 'plain',
        options: [{ id: 'quick', name: 'Quick', effects: [{ kind: 'bonus', target: 'speed', value: 5 }] }],
      }],
    });
    expect(sheetOf(turnip(), lib).speed).toBe(30);
    expect(sheetOf(turnip({ choices: { 'turnipfolk:style': ['quick'] } }), lib).speed).toBe(35);
  });

  it('gives a column’s value for the level', () => {
    const column = { name: 'Turnip Dice', values: { 2: '1d6', 5: '2d6' } };
    const at = (level: number) => sheetOf(turnip({ level }), withTrait({ column })).features[0]!.column;
    expect(at(1)).toBeUndefined();
    expect(at(4)).toEqual({ name: 'Turnip Dice', value: '1d6' });
    expect(at(5)).toEqual({ name: 'Turnip Dice', value: '2d6' });
  });

  it('gives a feature the chosen options that have text, nested ones included', () => {
    const lib = withTrait({
      choices: [{
        id: 'root', label: 'Root', count: { 1: 2 }, kind: 'plain',
        options: [
          { id: 'plain', name: 'Plain' },
          {
            id: 'spicy', name: 'Spicy', text: 'It bites.',
            choices: [{
              id: 'heat', label: 'Heat', count: { 1: 1 }, kind: 'plain', options: [{ id: 'hot', name: 'Hot', text: 'Ow.' }],
            }],
          },
          { id: 'sweet', name: 'Sweet', text: 'Not chosen.' },
        ],
      }],
    });
    const c = turnip({ choices: { 'turnipfolk:root': ['spicy', 'plain'], 'turnipfolk:root/spicy/heat': ['hot'] } });
    expect(sheetOf(c, lib).features[0]!.picks.map((o) => o.name)).toEqual(['Spicy', 'Hot']);
  });

  describe('trackers', () => {
    const KEY = 'turnipfolk:t';
    const track = (tracker: Partial<Tracker>) =>
      withTrait({ tracker: { id: 't', name: 'T', max: 3, shortRest: 0, longRest: 'all', ...tracker } });
    const used = (n: number) => turnip({ trackersUsed: { [KEY]: n } });
    const tracker = (c: Character, lib: Library) => sheetOf(c, lib).features[0]!.tracker;

    it('keeps a counter with no limit until a rest clears it', () => {
      const lib = track({ mode: 'counter', max: null });
      expect(tracker(used(7), lib)).toEqual({ key: KEY, max: null, used: 7 });
      expect(rest(used(7), 'short', lib).trackersUsed[KEY]).toBe(7);
      expect(rest(used(7), 'long', lib).trackersUsed[KEY]).toBe(0);
    });

    it('does not lower a counter when its maximum drops', () => {
      const lib = track({ mode: 'counter', max: { byLevel: { 1: 3, 5: 6 } } });
      expect(tracker(turnip({ level: 1, trackersUsed: { [KEY]: 5 } }), lib)).toEqual({ key: KEY, max: 3, used: 5 });
    });

    it.each<[Tracker['max'], number]>([
      [4, 4],
      [{ 1: 2, 5: 6 }, 6],
      [{ byLevel: { 1: 2, 5: 7 } }, 7],
      ['proficiencyBonus', 3],
      [{ proficiencyBonus: true }, 3],
      [{ ability: 'cha', min: 1 }, 1],
      [{ perLevel: 5 }, 25],
    ])('works out the maximum %j', (max, expected) => {
      expect(tracker(used(99), track({ max }))).toEqual({ key: KEY, max: expected, used: expected });
    });

    it.each<Tracker['max']>([0, -1, { byLevel: {} }, { byLevel: { 6: 2 } }])('has no uses to show for a maximum of %j', (max) => {
      expect(tracker(used(2), track({ max }))).toBeUndefined();
      expect(rest(used(2), 'long', track({ max })).trackersUsed[KEY]).toBe(2);
    });

    it('shows a counter that can only be 0', () => {
      expect(tracker(turnip(), track({ mode: 'counter', max: 0 }))).toEqual({ key: KEY, max: 0, used: 0 });
    });

    it('keeps the uses spent while the maximum cannot be worked out', () => {
      const lib = track({ max: { ability: 'cha', min: 1 }, shortRest: 1 });
      const c = used(2);
      c.baseScores.cha = null;
      expect(tracker(c, lib)).toEqual({ key: KEY, max: null, used: 2 });
      expect(rest(c, 'short', lib).trackersUsed[KEY]).toBe(1);
    });
  });
});

// Captured from stage 1, before the content format grew. Saved characters must keep showing this.
describe('a stage 1 character', () => {
  const stage1 = (overrides: Partial<Character> = {}) => {
    const c = complete({
      trackersUsed: { 'barbarian:rage': 1, 'dwarf:stonecunning': 2 }, currentHp: 40, ...overrides,
    });
    const s = sheetOf(c);
    return {
      ac: s.ac, hp: [s.currentHp, s.hpMax], speed: s.speed, initiative: s.initiative, hitDice: s.hitDice,
      abilities: Object.values(s.abilities).map((a) => [a.score, a.mod, a.save, a.saveProficient]),
      skills: s.skills.filter((k) => k.proficient).map((k) => [k.id, k.bonus]),
      proficiencies: s.proficiencies,
      equipment: s.equipment,
      features: s.features.map((f) => f.key),
      trackers: s.features.flatMap((f) => (f.tracker ? [f.tracker] : [])),
      choices: s.choices.map((a) => [a.key, a.count, a.chosen, a.unavailable]),
      holes: s.holes,
    };
  };

  it('is unchanged when finished', () => {
    expect(stage1()).toEqual({
      abilities: [
        [18, 4, 7, true],
        [14, 2, 2, false],
        [18, 4, 7, true],
        [10, 0, 0, false],
        [12, 1, 1, false],
        [8, -1, -1, false],
      ],
      ac: 16,
      choices: [
        ['barbarian:skills', 2, ['perception', 'survival'], ['athletics', 'intimidation', 'nature']],
        ['barbarian:equipment', 1, ['a'], []],
        ['barbarian:weapon-mastery', 3, ['greataxe', 'handaxe', 'javelin'], []],
        ['barbarian:subclass', 1, ['berserker'], []],
        ['barbarian:primal-knowledge', 1, ['nature'], ['athletics', 'intimidation', 'perception', 'survival']],
        ['barbarian:ability-score-improvement', 2, ['str', 'con'], []],
        ['soldier:ability-scores', 3, ['str', 'str', 'con'], []],
        ['soldier:gaming-set', 1, ['dice'], []],
        ['soldier:equipment', 1, ['b'], []],
        ['common:languages', 2, ['dwarvish', 'giant'], []],
      ],
      equipment: ['Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP', '50 GP'],
      features: [
        'dwarf:darkvision', 'dwarf:dwarven-resilience', 'dwarf:dwarven-toughness', 'dwarf:stonecunning',
        'barbarian:rage', 'barbarian:unarmored-defense', 'barbarian:weapon-mastery',
        'barbarian:danger-sense', 'barbarian:reckless-attack', 'barbarian:barbarian-subclass',
        'barbarian:primal-knowledge', 'barbarian:ability-score-improvement', 'barbarian:extra-attack',
        'barbarian:fast-movement', 'berserker:frenzy', 'soldier:savage-attacker',
      ],
      hitDice: '5d12',
      holes: [],
      hp: [40, 65],
      initiative: 2,
      proficiencies: {
        armor: ['Light armour', 'Medium armour', 'Shields'],
        languages: ['Common', 'Dwarvish', 'Giant'],
        tools: ['Gaming Set (Dice)'],
        weapons: ['Simple weapons', 'Martial weapons'],
      },
      skills: [['athletics', 7], ['intimidation', 2], ['nature', 3], ['perception', 4], ['survival', 4]],
      speed: 40,
      trackers: [
        { key: 'dwarf:stonecunning', max: 3, used: 2 },
        { key: 'barbarian:rage', max: 3, used: 1 },
      ],
    });
  });

  it('is unchanged when armoured and unfinished', () => {
    const unfinished = stage1({
      armorId: 'half-plate', shield: true, level: 4,
      choices: { 'barbarian:skills': ['athletics', 'nature'], 'barbarian:primal-knowledge': ['nature'] },
    });
    expect(unfinished).toEqual({
      abilities: [
        [15, 2, 4, true],
        [14, 2, 2, false],
        [16, 3, 5, true],
        [10, 0, 0, false],
        [12, 1, 1, false],
        [8, -1, -1, false],
      ],
      ac: 19,
      choices: [
        ['barbarian:skills', 2, ['nature'], ['athletics', 'intimidation']],
        ['barbarian:equipment', 1, [], []],
        ['barbarian:weapon-mastery', 3, [], []],
        ['barbarian:subclass', 1, [], []],
        ['barbarian:primal-knowledge', 1, [], ['athletics', 'intimidation', 'nature']],
        ['barbarian:ability-score-improvement', 2, [], []],
        ['soldier:ability-scores', 3, [], []],
        ['soldier:gaming-set', 1, [], []],
        ['soldier:equipment', 1, [], []],
        ['common:languages', 2, [], []],
      ],
      equipment: [],
      features: [
        'dwarf:darkvision', 'dwarf:dwarven-resilience', 'dwarf:dwarven-toughness', 'dwarf:stonecunning',
        'barbarian:rage', 'barbarian:unarmored-defense', 'barbarian:weapon-mastery',
        'barbarian:danger-sense', 'barbarian:reckless-attack', 'barbarian:barbarian-subclass',
        'barbarian:primal-knowledge', 'barbarian:ability-score-improvement', 'soldier:savage-attacker',
      ],
      hitDice: '4d12',
      holes: [
        { choiceKey: 'barbarian:skills', id: 'barbarian:skills', label: 'Barbarian skills', missing: 1 },
        { choiceKey: 'barbarian:equipment', id: 'barbarian:equipment', label: 'Barbarian starting equipment', missing: 1 },
        { choiceKey: 'barbarian:weapon-mastery', id: 'barbarian:weapon-mastery', label: 'Weapon Mastery', missing: 3 },
        { choiceKey: 'barbarian:subclass', id: 'barbarian:subclass', label: 'Barbarian subclass', missing: 1 },
        { choiceKey: 'barbarian:primal-knowledge', id: 'barbarian:primal-knowledge', label: 'Primal Knowledge skill', missing: 1 },
        { choiceKey: 'barbarian:ability-score-improvement', id: 'barbarian:ability-score-improvement', label: 'Ability Score Improvement', missing: 2 },
        { choiceKey: 'soldier:ability-scores', id: 'soldier:ability-scores', label: 'Soldier ability scores', missing: 3 },
        { choiceKey: 'soldier:gaming-set', id: 'soldier:gaming-set', label: 'Gaming Set', missing: 1 },
        { choiceKey: 'soldier:equipment', id: 'soldier:equipment', label: 'Soldier starting equipment', missing: 1 },
        { choiceKey: 'common:languages', id: 'common:languages', label: 'Languages', missing: 2 },
      ],
      hp: [40, 49],
      initiative: 2,
      proficiencies: {
        armor: ['Light armour', 'Medium armour', 'Shields'],
        languages: ['Common'],
        tools: [],
        weapons: ['Simple weapons', 'Martial weapons'],
      },
      skills: [['athletics', 4], ['intimidation', 1], ['nature', 2]],
      speed: 30,
      trackers: [
        { key: 'dwarf:stonecunning', max: 2, used: 2 },
        { key: 'barbarian:rage', max: 3, used: 1 },
      ],
    });
  });
});
