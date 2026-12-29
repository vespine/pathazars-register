import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive } from '../../../rules/derive';
import { builtIn as library } from '../../index';
import { byId, steps } from '../../testHelpers';
import { originFeats } from './feats';
import { invocations } from './invocations';

const INVOCATIONS = 'warlock:eldritch-invocations';
const CANTRIPS = 'warlock:cantrips';
/** The picks inside one of them. */
const inside = (id: string, choice: string) => `${INVOCATIONS}/${id}/${choice}`;

const character = (picks: string[], more: Character['choices'] = {}, changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), level: 20, classId: 'warlock', baseScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  choices: { [INVOCATIONS]: picks, ...more }, ...changes,
});
const active = (c: Character, key: string) => derive(c, library).choices.find((a) => a.key === key);
const chosen = (c: Character) => active(c, INVOCATIONS)!.chosen;
const offered = (c: Character, key: string) => active(c, key)!.choice.options.map((o) => o.id);
const spellsFrom = (c: Character, name: string) =>
  derive(c, library).spells.filter((s) => s.from === name).map((s) => [s.spell.id, s.always, s.free === 'atWill' ? s.free : s.free?.max]);

const named = (id: string) => byId(invocations, id);

test('are in alphabetical order, with an id each', () => {
  const names = invocations.map((o) => o.name);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  expect(new Set(invocations.map((o) => o.id)).size).toBe(invocations.length);
  // 28 in the SRD, one of which is an option for each of the 6 Origin feats.
  expect(invocations).toHaveLength(27 + 6);
});

test('ask for the level and the invocation that the SRD does, and say so', () => {
  const asks = Object.fromEntries(invocations.filter((o) => o.level || o.needs).map((o) => [o.name, [o.level, o.needs]]));
  const lesson = (feat: string) => [`Lessons of the First Ones: ${feat}`, [2, undefined]];
  expect(asks).toEqual({
    'Agonizing Blast': [2, undefined],
    'Ascendant Step': [5, undefined],
    'Devil’s Sight': [2, undefined],
    'Devouring Blade': [12, 'thirsting-blade'],
    'Eldritch Smite': [5, 'pact-of-the-blade'],
    'Eldritch Spear': [2, undefined],
    'Fiendish Vigor': [2, undefined],
    'Gaze of Two Minds': [5, undefined],
    'Gift of the Depths': [5, undefined],
    'Gift of the Protectors': [9, 'pact-of-the-tome'],
    'Investment of the Chain Master': [5, 'pact-of-the-chain'],
    ...Object.fromEntries(originFeats.map((o) => lesson(o.name))),
    'Lifedrinker': [9, 'pact-of-the-blade'],
    'Mask of Many Faces': [2, undefined],
    'Master of Myriad Forms': [5, undefined],
    'Misty Visions': [2, undefined],
    'One with Shadows': [5, undefined],
    'Otherworldly Leap': [2, undefined],
    'Repelling Blast': [2, undefined],
    'Thirsting Blade': [5, 'pact-of-the-blade'],
    'Visions of Distant Realms': [9, undefined],
    'Whispers of the Grave': [7, undefined],
    'Witch Sight': [15, undefined],
  });
  const first = (id: string) => named(id).text!.split('\n')[0];
  expect(first('devouring-blade')).toBe('Prerequisite: Level 12+ Warlock, Thirsting Blade Invocation');
  expect(first('agonizing-blast')).toBe('Prerequisite: Level 2+ Warlock, a Warlock Cantrip That Deals Damage');
  expect(first('repelling-blast')).toBe('Prerequisite: Level 2+ Warlock, a Warlock Cantrip That Deals Damage via an Attack Roll');
  expect(first('witch-sight')).toBe('Prerequisite: Level 15+ Warlock');
  expect(first('eldritch-mind')).toMatch(/^You have Advantage/);
});

test('come one at level 1, up to 10 at level 18', () => {
  expect(steps((level) => active(character([], {}, { level }), INVOCATIONS)!.count)).toEqual([
    [1, 1], [2, 3], [5, 5], [7, 6], [9, 7], [12, 8], [15, 9], [18, 10],
  ]);
});

describe('one that needs another', () => {
  const blades = ['pact-of-the-blade', 'thirsting-blade', 'devouring-blade'];

  test('stops counting with it, and is back with it', () => {
    expect(chosen(character(blades))).toEqual(blades);
    expect(chosen(character(['thirsting-blade', 'devouring-blade']))).toEqual([]);
    expect(chosen(character(['pact-of-the-blade', 'devouring-blade']))).toEqual(['pact-of-the-blade']);
  });

  test('stops counting below its level, and is back above it', () => {
    const at = (level: number) => chosen(character(blades, {}, { level }));
    expect([4, 11, 12].map(at)).toEqual([blades.slice(0, 1), blades.slice(0, 2), blades]);
  });
});

describe('those that improve a cantrip', () => {
  const ALL = ['chill-touch', 'eldritch-blast', 'poison-spray', 'true-strike'];
  const known = { [CANTRIPS]: ALL };

  test.each([
    ['agonizing-blast', ALL, 7],
    ['eldritch-spear', ['eldritch-blast', 'poison-spray'], 5],
    ['repelling-blast', ALL, 7],
  ])('%s offers those that fit of the cantrips he knows', (id, fits, most) => {
    expect(named(id).repeat).toBe(most);
    expect(offered(character([id], known), inside(id, 'cantrip'))).toEqual(fits);
    expect(offered(character([id], { [CANTRIPS]: ['mage-hand', 'eldritch-blast'] }), inside(id, 'cantrip'))).toEqual(['eldritch-blast']);
    expect(offered(character([id]), inside(id, 'cantrip'))).toEqual([]);
  });

  test('taken twice, one asks for two cantrips', () => {
    const c = character(['agonizing-blast', 'agonizing-blast'], { ...known, [inside('agonizing-blast', 'cantrip')]: ['eldritch-blast', 'eldritch-blast', 'chill-touch'] });
    expect(chosen(c)).toEqual(['agonizing-blast', 'agonizing-blast']);
    expect(active(c, inside('agonizing-blast', 'cantrip'))).toMatchObject({ count: 2, chosen: ['eldritch-blast', 'chill-touch'] });
  });

  test('know a cantrip from Pact of the Tome', () => {
    const c = character(['agonizing-blast', 'pact-of-the-tome'], { ...known, [inside('pact-of-the-tome', 'cantrips')]: ['fire-bolt', 'light', 'sacred-flame'] });
    expect(offered(c, inside('agonizing-blast', 'cantrip'))).toEqual(['chill-touch', 'eldritch-blast', 'fire-bolt', 'poison-spray', 'sacred-flame', 'true-strike']);
  });

  // By what the spells themselves say, so that none is forgotten.
  test('name every cantrip that fits', () => {
    const cantrips = library.spells.filter((s) => s.level === 0);
    const fits = (id: string) => named(id).choices![0]!.spells!.also;
    // "takes 1d6 Acid damage", or True Strike's "extra Radiant damage".
    const damage = cantrips.filter((s) => /(takes?|take) \d+d\d+ (\w+ )?damage|deals extra Radiant damage/.test(s.text));
    const ids = (list: typeof cantrips) => list.map((s) => s.id);
    expect(fits('agonizing-blast')).toEqual(ids(damage));
    expect(fits('repelling-blast')).toEqual(ids(damage.filter((s) => /spell attack|make one attack/.test(s.text))));
    expect(fits('eldritch-spear')).toEqual(ids(damage.filter((s) => parseInt(s.range) >= 10)));
  });
});

describe('those that cast a spell', () => {
  test.each([
    ['armor-of-shadows', 'mage-armor'],
    ['ascendant-step', 'levitate'],
    ['fiendish-vigor', 'false-life'],
    ['mask-of-many-faces', 'disguise-self'],
    ['master-of-myriad-forms', 'alter-self'],
    ['misty-visions', 'silent-image'],
    ['one-with-shadows', 'invisibility'],
    ['otherworldly-leap', 'jump'],
    ['visions-of-distant-realms', 'arcane-eye'],
    ['whispers-of-the-grave', 'speak-with-dead'],
  ])('%s casts %s at will', (id, spell) => {
    expect(named(id).text).toContain(byId(library.spells, spell).name);
    expect(spellsFrom(character([id]), named(id).name)).toEqual([[spell, false, 'atWill']]);
  });

  test('no other gives a spell but the pacts, the lessons and Gift of the Depths', () => {
    const giving = invocations.filter((o) => o.effects?.some((e) => e.kind === 'spells'));
    expect(giving).toHaveLength(12);
    expect(spellsFrom(character(['gift-of-the-depths']), 'Gift of the Depths')).toEqual([['water-breathing', false, 1]]);
    // "Once without expending a spell slot" doesn't prepare it, so he may still want to.
    const c = character(['gift-of-the-depths', 'pact-of-the-tome'], { 'warlock:prepared': ['water-breathing'] });
    expect(active(c, 'warlock:prepared')!.unavailable).not.toContain('water-breathing');
  });

  test('those that only work on himself say so beside the spell, and no others', () => {
    const noted = Object.fromEntries(invocations.flatMap((o) => (o.effects ?? []).flatMap((e) => (e.kind === 'spells' && e.note ? [[o.id, e.note]] : []))));
    expect(noted).toEqual({
      'armor-of-shadows': 'Only on yourself.', 'ascendant-step': 'Only on yourself.', 'fiendish-vigor': 'Only on yourself.',
      'one-with-shadows': 'Only on yourself, in Dim Light or Darkness.', 'otherworldly-leap': 'Only on yourself.',
    });
    const says = invocations.filter((o) => /cast [A-Z][A-Za-z ]+ on yourself/.test(o.text!)).map((o) => o.id);
    expect(Object.keys(noted).sort()).toEqual(says.sort());
  });

  test('Pact of the Chain teaches Find Familiar, cast at will', () => {
    expect(spellsFrom(character(['pact-of-the-chain']), 'Pact of the Chain')).toEqual([['find-familiar', true, 'atWill']]);
    // It would be a wasted pick.
    const both = character(['pact-of-the-chain', 'pact-of-the-tome']);
    expect(active(both, inside('pact-of-the-tome', 'rituals'))!.unavailable).toContain('find-familiar');
  });

  test('One with Shadows leaves Invisibility to be prepared, for others', () => {
    const c = character(['one-with-shadows'], { 'warlock:prepared': ['invisibility'] });
    expect(active(c, 'warlock:prepared')!.chosen).toEqual(['invisibility']);
  });
});

describe('Pact of the Tome', () => {
  const tome = ['pact-of-the-tome'];

  test('asks for 3 cantrips and 2 rituals of level 1, from every list', () => {
    const c = character(tome, {}, { level: 1 });
    const cantrips = active(c, inside(tome[0]!, 'cantrips'))!;
    const rituals = active(c, inside(tome[0]!, 'rituals'))!;
    expect([cantrips.count, rituals.count]).toEqual([3, 2]);
    expect(offered(c, cantrips.key)).toEqual(library.spells.filter((s) => s.level === 0).map((s) => s.id));
    expect(offered(c, rituals.key)).toEqual(library.spells.filter((s) => s.level === 1 && s.ritual).map((s) => s.id));
    expect(offered(c, rituals.key)).toContain('find-familiar');
  });

  test('not of spells he has already, and as Warlock spells', () => {
    const c = character(tome, {
      [CANTRIPS]: ['eldritch-blast'], 'warlock:prepared': ['detect-magic'],
      [inside(tome[0]!, 'cantrips')]: ['guidance'], [inside(tome[0]!, 'rituals')]: ['alarm'],
    });
    expect(active(c, inside(tome[0]!, 'cantrips'))!.unavailable).toEqual(['eldritch-blast']);
    expect(active(c, inside(tome[0]!, 'rituals'))!.unavailable).toEqual(['detect-magic']);
    const guidance = derive(c, library).spells.find((s) => s.spell.id === 'guidance');
    expect(guidance).toMatchObject({ from: 'Pact of the Tome', ability: 'cha' });
  });
});

describe('Lessons of the First Ones', () => {
  const lessons = invocations.filter((o) => o.name.startsWith('Lessons of the First Ones: '));
  const human = (feat: string, picks: string[], more: Character['choices'] = {}) =>
    character(picks, { 'human:versatile': [feat], ...more }, { speciesId: 'human' });

  test('is there once for each Origin feat, with the feat’s text', () => {
    expect(lessons.map((o) => o.name)).toEqual(originFeats.map((o) => `Lessons of the First Ones: ${o.name}`));
    lessons.forEach((o, i) => {
      expect(o.text).toContain('allowing you to gain one Origin feat of your choice');
      expect(o.text).toContain(`\n${originFeats[i]!.name}. ${originFeats[i]!.text}`);
      expect(o.repeat).toBeUndefined();
    });
  });

  test('can be taken for several feats', () => {
    const c = character(['alert', 'savage-attacker', 'magic-initiate-wizard', 'magic-initiate-druid'], {
      [inside('magic-initiate-wizard', 'cantrips')]: ['light', 'fire-bolt'],
      [inside('magic-initiate-wizard', 'level-1-spell')]: ['shield'],
      [inside('magic-initiate-wizard', 'spellcasting-ability')]: ['int'],
    });
    const { initiative, spells } = derive(c, library);
    expect(chosen(c)).toHaveLength(4);
    expect(initiative).toBe(2 + 6);
    expect(spells.find((s) => s.spell.id === 'shield')).toMatchObject({
      from: 'Lessons of the First Ones: Magic Initiate (Wizard)', ability: 'int', always: true, free: { max: 1 },
    });
  });

  test('not for a feat he has from his species or background', () => {
    const c = human('alert', ['alert', 'savage-attacker']);
    expect(chosen(c)).toEqual(['savage-attacker']);
    expect(active(c, INVOCATIONS)!.unavailable).toContain('alert');
    expect(derive(c, library).initiative).toBe(2 + 6);
    // Stored, so that it is back with another species.
    expect(chosen({ ...c, speciesId: 'dwarf' })).toEqual(['alert', 'savage-attacker']);
    const sage = character(['magic-initiate-wizard', 'magic-initiate-cleric'], {}, { backgroundId: 'sage' });
    expect(chosen(sage)).toEqual(['magic-initiate-cleric']);
  });

  test('Skilled can be learned even so, for three more skills or tools', () => {
    const c = human('skilled', ['lesson-skilled'], {
      'human:versatile/skilled/skilled': ['arcana', 'lute', 'stealth'],
      [inside('lesson-skilled', 'skilled')]: ['arcana', 'thieves-tools', 'insight', 'survival'],
    });
    expect(chosen(c)).toEqual(['lesson-skilled']);
    const again = active(c, inside('lesson-skilled', 'skilled'))!;
    expect(again).toMatchObject({ count: 3, chosen: ['thieves-tools', 'insight', 'survival'] });
    expect(again.unavailable).toEqual(expect.arrayContaining(['arcana', 'lute', 'stealth']));
    // Two lists of the same name would be hard to tell apart.
    expect(again.choice.label).toBe('Skilled (Lessons of the First Ones)');
  });
});
