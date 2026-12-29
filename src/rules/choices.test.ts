import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn as library } from '../content';
import { byId } from '../content/testHelpers';
import { derive } from './derive';
import type { Choice, Feature, Library, Species } from './types';

const dwarf = byId(library.species, 'dwarf');
const barbarian = byId(library.classes, 'barbarian');

/** A library whose only species has these choices and features. */
const turnipfolk = (choices: Choice[], features: Feature[] = []): Library => ({
  ...library,
  species: [{ ...dwarf, id: 'turnipfolk', name: 'Turnipfolk', choices, features } satisfies Species],
});
const hero = (choices: Character['choices'], overrides: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  speciesId: 'turnipfolk',
  baseScores: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 },
  choices,
  ...overrides,
});
const pick = (id: string, rest: Partial<Choice> = {}): Choice => ({
  id, label: id, count: { 1: 1 }, kind: 'plain', options: [], ...rest,
});
const feature = (rest: Partial<Feature>): Feature => ({ id: 'trait', name: 'Trait', level: 1, text: '', ...rest });
const skills = (...ids: string[]) => ids.map((id) => ({ id, name: id }));
const choice = (c: Character, lib: Library, key: string) => derive(c, lib).choices.find((a) => a.key === key);
const holeIds = (c: Character, lib: Library) => derive(c, lib).holes.map((h) => h.id);

describe('choices within an option', () => {
  const KEY = 'turnipfolk:root/purple/colour';
  const lib = turnipfolk([
    pick('root', {
      options: [
        { id: 'white', name: 'White' },
        {
          id: 'purple', name: 'Purple',
          choices: [
            pick('colour', {
              options: [
                // A second level down is not offered.
                { id: 'pale', name: 'Pale', choices: [pick('deeper', { options: skills('a') })] },
                { id: 'dark', name: 'Dark' },
              ],
            }),
            pick('later', { count: { 5: 1 }, options: skills('a') }),
          ],
        },
      ],
    }),
    pick('after', { options: skills('a') }),
  ]);

  it('appear with their option, straight after its choice, as a hole until made', () => {
    expect(choice(hero({}), lib, KEY)).toBeUndefined();
    const c = hero({ 'turnipfolk:root': ['purple'] });
    expect(derive(c, lib).choices.map((a) => a.key)).toEqual([
      'turnipfolk:root', KEY, 'turnipfolk:after', 'common:languages',
    ]);
    expect(holeIds(c, lib)).toContain(KEY);
    expect(derive({ ...c, level: 5 }, lib).choices.map((a) => a.key)).toContain('turnipfolk:root/purple/later');
  });

  it('go one level deep only', () => {
    const c = hero({ 'turnipfolk:root': ['purple'], [KEY]: ['pale'] });
    expect(choice(c, lib, KEY)?.chosen).toEqual(['pale']);
    expect(holeIds(c, lib)).not.toContain(KEY);
    expect(derive(c, lib).choices.filter((a) => a.choice.id === 'deeper')).toEqual([]);
  });

  it('go away with their option, which leaves the stored pick for its return', () => {
    const c = hero({ 'turnipfolk:root': ['white'], [KEY]: ['dark'] });
    expect(choice(c, lib, KEY)).toBeUndefined();
    expect(holeIds(c, lib)).not.toContain(KEY);
    expect(c.choices[KEY]).toEqual(['dark']);
    expect(choice({ ...c, choices: { ...c.choices, 'turnipfolk:root': ['purple'] } }, lib, KEY)?.chosen).toEqual(['dark']);
  });

  it('count for skills, whatever kind of choice they are in', () => {
    const scholar = turnipfolk([
      pick('path', {
        options: [{ id: 'scholar', name: 'Scholar', choices: [pick('skill', { kind: 'skill', options: skills('arcana') })] }],
      }),
    ]);
    const c = hero({ 'turnipfolk:path': ['scholar'], 'turnipfolk:path/scholar/skill': ['arcana'] });
    expect(derive(c, scholar).skills.find((s) => s.id === 'arcana')?.proficient).toBe(true);
  });
});

describe('distinct choices', () => {
  const options = [{ id: 'archery', name: 'Archery' }, { id: 'defense', name: 'Defense' }];
  const styles = turnipfolk([
    pick('first', { distinct: 'fighting-style', options }),
    pick('second', { distinct: 'fighting-style', options }),
    pick('unrelated', { options }),
  ]);

  it('do not offer what another of the group has taken', () => {
    const c = hero({ 'turnipfolk:first': ['archery'], 'turnipfolk:second': ['archery'], 'turnipfolk:unrelated': ['archery'] });
    expect(choice(c, styles, 'turnipfolk:second')).toMatchObject({ chosen: [], unavailable: ['archery'] });
    expect(holeIds(c, styles)).toContain('turnipfolk:second');
    expect(choice(c, styles, 'turnipfolk:first')).toMatchObject({ chosen: ['archery'], unavailable: [] });
    expect(choice(c, styles, 'turnipfolk:unrelated')).toMatchObject({ chosen: ['archery'], unavailable: [] });
  });

  it('are blocked both ways', () => {
    const c = hero({ 'turnipfolk:second': ['defense'] });
    expect(choice(c, styles, 'turnipfolk:first')?.unavailable).toEqual(['defense']);
  });

  it('include every language, with those a trait gives', () => {
    const languages = library.common[0]!.options;
    const lib = turnipfolk(
      [pick('tongue', { kind: 'language', options: languages })],
      [feature({ effects: [{ kind: 'training', training: { languages: ['Elvish'] } }] })],
    );
    const c = hero({ 'turnipfolk:tongue': ['giant'], 'common:languages': ['elvish', 'giant', 'orc'] });
    expect(choice(c, lib, 'common:languages')).toMatchObject({ chosen: ['orc'], unavailable: ['elvish', 'giant'] });
    expect(derive(c, lib).proficiencies.languages).toEqual(['Common', 'Elvish', 'Giant', 'Orc']);
  });

  it('leave out what he has as a feature, such as a feat of his background', () => {
    const lib = turnipfolk([pick('style', { distinct: 'fighting-style', options })], [feature({ id: 'defense' })]);
    const c = hero({ 'turnipfolk:style': ['defense'] });
    expect(choice(c, lib, 'turnipfolk:style')).toMatchObject({ chosen: [], unavailable: ['defense'] });
  });
});

describe('tools', () => {
  const lute = { id: 'lute', name: 'Lute' };
  const flute = { id: 'flute', name: 'Flute' };
  /** As Skilled offers them, beside skills. */
  const trains = (o: { id: string; name: string }) => ({
    ...o, effects: [{ kind: 'training' as const, training: { tools: [o.name] } }],
  });
  const skilled = pick('skilled', { kind: 'skill', count: { 1: 2 }, options: [...skills('arcana'), trains(lute), trains(flute)] });
  const instrument = pick('instrument', { kind: 'tool', options: [lute, flute] });
  const gives = (tool: string) => feature({ effects: [{ kind: 'training', training: { tools: [tool] } }] });

  it('are picked beside skills, and each counts as what it is', () => {
    const { proficiencies, skills: all } = derive(hero({ 'turnipfolk:skilled': ['arcana', 'lute'] }), turnipfolk([skilled]));
    expect(proficiencies.tools).toEqual(['Lute']);
    expect(all.filter((s) => s.proficient).map((s) => s.id)).toEqual(['arcana']);
  });

  it('are not offered twice, whichever choice took them', () => {
    const lib = turnipfolk([skilled, instrument]);
    const first = hero({ 'turnipfolk:skilled': ['lute'] });
    expect(choice(first, lib, 'turnipfolk:instrument')?.unavailable).toEqual(['lute']);
    const second = hero({ 'turnipfolk:instrument': ['lute'] });
    expect(choice(second, lib, 'turnipfolk:skilled')?.unavailable).toEqual(['lute']);
    // As after a change of class. The narrower choice keeps it, and the pick of the other waits.
    const both = hero({ 'turnipfolk:skilled': ['lute', 'flute'], 'turnipfolk:instrument': ['lute'] });
    expect(choice(both, lib, 'turnipfolk:instrument')?.chosen).toEqual(['lute']);
    expect(choice(both, lib, 'turnipfolk:skilled')).toMatchObject({ chosen: ['flute'], unavailable: ['lute'] });
    expect(holeIds(both, lib)).toContain('turnipfolk:skilled');
  });

  it('are not offered when he has them from a trait, his class or his background', () => {
    const lib = turnipfolk([skilled, instrument], [gives('Lute')]);
    expect(choice(hero({}), lib, 'turnipfolk:skilled')?.unavailable).toEqual(['lute']);
    expect(choice(hero({}), lib, 'turnipfolk:instrument')?.unavailable).toEqual(['lute']);

    const plain = turnipfolk([skilled]);
    const taught: Library = { ...plain, classes: [{ ...barbarian, tools: ['Flute'] }] };
    expect(choice(hero({}, { classId: 'barbarian' }), taught, 'turnipfolk:skilled')?.unavailable).toEqual(['flute']);
    const raised: Library = { ...plain, backgrounds: [{ ...byId(library.backgrounds, 'soldier'), tools: ['Lute'] }] };
    expect(choice(hero({}, { backgroundId: 'soldier' }), raised, 'turnipfolk:skilled')?.unavailable).toEqual(['lute']);
  });
});

describe('expertise', () => {
  const lib = turnipfolk([
    // Listed first, but still worked out after the skills.
    pick('expertise', { kind: 'expertise' }),
    pick('more', { kind: 'expertise' }),
    pick('skills', { kind: 'skill', count: { 1: 2 }, options: skills('stealth', 'acrobatics', 'arcana') }),
  ]);
  const c = hero({
    'turnipfolk:skills': ['stealth', 'acrobatics'],
    'turnipfolk:expertise': ['stealth'],
    'turnipfolk:more': ['stealth'],
  });

  it('offers proficient skills by name, each of them once', () => {
    expect(choice(c, lib, 'turnipfolk:expertise')?.choice.options).toEqual([
      { id: 'acrobatics', name: 'Acrobatics' }, { id: 'stealth', name: 'Stealth' },
    ]);
    expect(choice(c, lib, 'turnipfolk:more')).toMatchObject({ chosen: [], unavailable: ['stealth'] });
  });

  it('adds the Proficiency Bonus a second time', () => {
    const bonus = (id: string) => derive(c, lib).skills.find((s) => s.id === id);
    expect(bonus('stealth')).toMatchObject({ proficient: true, expert: true, bonus: 7 });
    expect(bonus('acrobatics')).toMatchObject({ proficient: true, expert: false, bonus: 5 });
  });

  it('offers only the skills it names, of those he is proficient in', () => {
    const named = (...ids: string[]) => ({
      ...lib,
      species: [{
        ...lib.species[0]!,
        choices: lib.species[0]!.choices.map((o) => (o.id === 'expertise' ? { ...o, options: skills(...ids) } : o)),
      }],
    });
    const offered = (l: Library, key: string) => choice(c, l, `turnipfolk:${key}`)?.choice.options.map((o) => o.name);
    expect(offered(named('arcana', 'stealth'), 'expertise')).toEqual(['Stealth']);
    expect(offered(named('arcana', 'stealth'), 'more')).toEqual(['Acrobatics', 'Stealth']);
    // A stored pick that it doesn't name doesn't count.
    expect(offered(named('arcana'), 'expertise')).toEqual([]);
    expect(choice(c, named('arcana'), 'turnipfolk:expertise')?.chosen).toEqual([]);
    expect(holeIds(c, named('arcana'))).toContain('turnipfolk:expertise');
  });

  it('is a hole when its skill is lost', () => {
    const lost = { ...c, choices: { ...c.choices, 'turnipfolk:skills': ['acrobatics', 'arcana'] } };
    expect(holeIds(lost, lib)).toContain('turnipfolk:expertise');
    expect(derive(lost, lib).skills.find((s) => s.id === 'stealth')).toMatchObject({ expert: false, bonus: 3 });
  });
});

describe('training from an option', () => {
  it('comes before skill picks, wherever the option is listed', () => {
    const lib = turnipfolk([
      pick('skill', { kind: 'skill', options: skills('arcana', 'stealth') }),
      pick('path', {
        options: [{ id: 'quiet', name: 'Quiet', effects: [{ kind: 'training', training: { skills: ['stealth'] } }] }],
      }),
    ]);
    const c = hero({ 'turnipfolk:skill': ['stealth'], 'turnipfolk:path': ['quiet'] });
    expect(choice(c, lib, 'turnipfolk:skill')).toMatchObject({ chosen: [], unavailable: ['stealth'] });
    expect(derive(c, lib).skills.find((s) => s.id === 'stealth')?.proficient).toBe(true);
    expect(derive({ ...c, choices: {} }, lib).skills.find((s) => s.id === 'stealth')?.proficient).toBe(false);
  });
});

it('a copied class goes on offering the original’s subclasses', () => {
  const lib: Library = { ...library, classes: [{ ...barbarian, id: 'copy', subclassesFrom: 'barbarian' }] };
  const c = hero({ 'copy:subclass': ['berserker'] }, { classId: 'copy', level: 3 });
  expect(choice(c, lib, 'copy:subclass')?.choice.options.map((o) => o.id)).toEqual(['berserker']);
  expect(derive(c, lib).features.map((f) => f.key)).toContain('berserker:frenzy');
});
