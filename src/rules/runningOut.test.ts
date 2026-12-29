// A choice asks for no more than he can still pick, whatever his class, species and background give him already.
import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { buildLibrary, builtIn } from '../content';
import { byId } from '../content/testHelpers';
import { newHomebrew, parseHomebrew, type Homebrew, type HomebrewKind } from '../homebrew/model';
import { derive, type ActiveChoice } from './derive';
import type { Background, Choice, ClassDef, Effect, Feature, Library, Option, Species } from './types';

const named = (kind: Choice['kind'], id: string, count: number, names: string[], more: Partial<Choice> = {}): Choice => ({
  id, label: `${id} label`, kind, count: { 1: count }, options: names.map((name) => ({ id: name.toLowerCase(), name })), ...more,
});

describe('a homebrew background whose tools he has already', () => {
  const tollKeeper = (count: number, names: string[]): Library => {
    const h = newHomebrew('background');
    const item: Background = { ...(h.item as Background), id: 'toll', name: 'Toll Keeper', choices: [named('tool', 'tool', count, names)] };
    const fence = { ...byId(builtIn.classes, 'barbarian'), id: 'fence', name: 'Fence', tools: ['Lamp', 'Bell'], choices: [] };
    return { ...builtIn, common: [], classes: [...builtIn.classes, fence], backgrounds: [item] };
  };
  const hero = (classId: string, tools: string[] = []): Character => ({
    ...newCharacter(), classId, backgroundId: 'toll', choices: { 'toll:tool': tools },
  });
  const tool = (c: Character, lib: Library) => derive(c, lib).choices.find((a) => a.key === 'toll:tool')!;
  const missing = (c: Character, lib: Library) => derive(c, lib).holes.find((h) => h.id === 'toll:tool')?.missing ?? 0;

  it('asks for none if there was one to pick, and for none of two', () => {
    const one = tollKeeper(1, ['Lamp']);
    expect(tool(hero('fence'), one)).toMatchObject({ count: 0, chosen: [], unavailable: ['lamp'], runsShort: 'had' });
    expect(missing(hero('fence'), one)).toBe(0);
    const two = tollKeeper(2, ['Lamp', 'Bell']);
    expect(tool(hero('fence'), two)).toMatchObject({ count: 0, unavailable: ['lamp', 'bell'], runsShort: 'had' });
    expect(missing(hero('fence'), two)).toBe(0);
  });

  it('still asks for what is free, and in full where there is enough', () => {
    const lib = tollKeeper(2, ['Lamp', 'Bell', 'Rope']);
    expect(tool(hero('fence'), lib)).toMatchObject({ count: 1, runsShort: 'had' });
    expect(missing(hero('fence'), lib)).toBe(1);
    expect(missing(hero('fence', ['rope']), lib)).toBe(0);
    expect(tool(hero('barbarian'), lib).count).toBe(2);
    expect(tool(hero('barbarian'), lib)).not.toHaveProperty('runsShort');
    expect(missing(hero('barbarian', ['rope']), lib)).toBe(1);
  });

  it('keeps his tick, which counts again when his class doesn’t give the tool', () => {
    const lib = tollKeeper(2, ['Lamp', 'Bell']);
    const c = hero('barbarian', ['lamp']);
    expect(tool(c, lib)).toMatchObject({ count: 2, chosen: ['lamp'] });
    const fence = { ...c, classId: 'fence' };
    expect(tool(fence, lib)).toMatchObject({ count: 0, chosen: [] });
    expect(fence.choices['toll:tool']).toEqual(['lamp']);
    expect(derive({ ...fence, classId: 'barbarian' }, lib)).toEqual(derive(c, lib));
  });
});

describe('what he picked in another choice, which has something else to offer', () => {
  const at = (c: Character, key: string) => derive(c, builtIn).choices.find((a) => a.key === key)!;
  const missing = (c: Character, key: string) => derive(c, builtIn).holes.find((h) => h.choiceKey === key)?.missing ?? 0;

  it('still counts: an Elf Druid with both skills of Keen Senses that his background left', () => {
    const c: Character = {
      ...newCharacter(), speciesId: 'elf', classId: 'druid', backgroundId: 'acolyte',
      choices: { 'druid:skills': ['perception', 'survival'] },
    };
    // Insight comes with the background, so that is never his to move.
    expect(at(c, 'elf:keen-senses')).toMatchObject({ count: 1, chosen: [], elsewhere: ['perception', 'survival'] });
    expect(at(c, 'elf:keen-senses')).not.toHaveProperty('runsShort');
    expect(missing(c, 'elf:keen-senses')).toBe(1);
    const moved = { ...c, choices: { 'druid:skills': ['perception', 'nature'], 'elf:keen-senses': ['survival'] } };
    expect([missing(moved, 'elf:keen-senses'), missing(moved, 'druid:skills')]).toEqual([0, 0]);
    expect(at(moved, 'elf:keen-senses')).not.toHaveProperty('elsewhere');
  });

  it('doesn’t when that one has no others: a level 10 Cleric with every cantrip there is', () => {
    const cantrips = builtIn.spells.filter((s) => s.level === 0 && s.lists.includes('cleric')).map((s) => s.id);
    expect(cantrips).toHaveLength(7);
    const c: Character = {
      ...newCharacter(), level: 10, speciesId: 'human', classId: 'cleric', backgroundId: 'acolyte',
      choices: {
        'cleric:divine-order': ['thaumaturge'],
        'cleric:cantrips': cantrips.slice(0, 5), 'acolyte:cantrips': cantrips.slice(5),
      },
    };
    const extra = derive(c, builtIn).choices.find((a) => a.key.startsWith('cleric:divine-order/'))!;
    expect(extra).toMatchObject({ count: 0, runsShort: 'had' });
    expect(extra).not.toHaveProperty('elsewhere');
    for (const key of ['cleric:cantrips', 'acolyte:cantrips', extra.key]) expect(missing(c, key), key).toBe(0);
  });

  it('tells what his class gives from what he picked under it: a homebrew Pirate', () => {
    const pirate = (names: string[]): Library => {
      const item = { ...(newHomebrew('background').item as Background), id: 'pirate', choices: [named('tool', 'tool', 1, names)] };
      return { ...builtIn, backgrounds: [item] };
    };
    const tool = (classId: string, names: string[], choices: Character['choices'] = {}) =>
      derive({ ...newCharacter(), classId, backgroundId: 'pirate', choices }, pirate(names)).choices.find((a) => a.key === 'pirate:tool')!;
    expect(tool('rogue', ['Thieves’ Tools'])).toMatchObject({ count: 0, runsShort: 'had' });
    const band = { 'bard:tools': ['flute', 'lute', 'drum'] };
    // Tool choices are filled in turn, so his class has these before his background.
    const [flute, lute] = ['Musical Instrument (Flute)', 'Musical Instrument (Lute)'];
    expect(tool('bard', [flute!, lute!], band)).toMatchObject({ count: 1, elsewhere: [flute!.toLowerCase(), lute!.toLowerCase()] });
  });

  /** Two lists, of which the first is picked from in full. */
  const lists = (first: Choice, second: Choice, picks: string[]) => {
    const species = { ...byId(builtIn.species, 'dwarf'), id: 'turnip', choices: [first, second], features: [] };
    const lib = { ...builtIn, common: [], species: [species] };
    return derive({ ...newCharacter(), speciesId: 'turnip', choices: { 'turnip:one': picks } }, lib).choices.find((a) => a.key === 'turnip:two')!;
  };

  it('counts no more of them than the other has to take in their place', () => {
    const two = named('language', 'two', 3, ['Elvish', 'Giant', 'Orc']);
    const offers = (...more: string[]) => lists(named('language', 'one', 3, ['Elvish', 'Giant', 'Orc', ...more]), two, ['elvish', 'giant', 'orc']);
    expect(offers()).toMatchObject({ count: 0, runsShort: 'had' });
    expect(offers('Gnomish')).toMatchObject({ count: 1, runsShort: 'had', elsewhere: ['elvish', 'giant', 'orc'] });
    expect(offers('Gnomish', 'Goblin', 'Halfling', 'Draconic').count).toBe(3);
  });

  it('counts none that would only change places with one he can pick here anyway', () => {
    const one = named('language', 'one', 1, ['Elvish', 'Giant']);
    expect(lists(one, named('language', 'two', 2, ['Elvish', 'Giant']), ['elvish'])).toMatchObject({ count: 1, runsShort: 'had' });
  });
});

describe('the other groups', () => {
  /** A species with these parts, and nothing else that has a choice. */
  const turnip = (choices: Choice[], features: Feature[] = []): Library => ({
    ...builtIn, common: [], subclasses: [],
    species: [{ ...byId(builtIn.species, 'dwarf'), id: 'turnip', choices, features }],
    classes: [{ ...byId(builtIn.classes, 'barbarian'), choices: [], features: [] }],
    backgrounds: [{ ...byId(builtIn.backgrounds, 'soldier'), skills: ['arcana', 'stealth'], choices: [], features: [] }],
  });
  const hero = (choices: Character['choices'] = {}, more: Partial<Character> = {}): Character => ({
    ...newCharacter(), speciesId: 'turnip', classId: 'barbarian', backgroundId: 'soldier', choices, ...more,
  });
  const active = (c: Character, lib: Library, id: string) => derive(c, lib).choices.find((a) => a.key === `turnip:${id}`)!;
  const gives = (training: Extract<Effect, { kind: 'training' }>['training'], level = 1): Feature => ({
    id: 'gift', name: 'Gift', level, text: '', effects: [{ kind: 'training', training }],
  });

  it('skills, again in full below the level that gives one', () => {
    const lib = turnip([named('skill', 'skill', 2, ['Arcana', 'Nature', 'History'])], [gives({ skills: ['nature'] }, 5)]);
    expect(active(hero({}, { level: 1 }), lib, 'skill').count).toBe(2);
    expect(active(hero({}, { level: 5 }), lib, 'skill')).toMatchObject({ count: 1, unavailable: ['arcana', 'nature'] });
    const picked = hero({ 'turnip:skill': ['nature', 'history'] });
    expect(active({ ...picked, level: 5 }, lib, 'skill')).toMatchObject({ count: 1, chosen: ['history'] });
    expect(active({ ...picked, level: 1 }, lib, 'skill')).toMatchObject({ count: 2, chosen: ['nature', 'history'] });
  });

  it('languages', () => {
    const lib = turnip([named('language', 'tongue', 2, ['Elvish', 'Giant'])], [gives({ languages: ['Elvish'] })]);
    expect(active(hero(), lib, 'tongue')).toMatchObject({ count: 1, unavailable: ['elvish'], runsShort: 'had' });
  });

  it('choices of one distinct list', () => {
    const feat = (id: string) => named('plain', id, 1, ['Alert'], { distinct: 'feat' });
    const c = hero({ 'turnip:first': ['alert'] });
    expect(active(c, turnip([feat('first'), feat('second')]), 'second')).toMatchObject({ count: 0, unavailable: ['alert'] });
  });

  it('leaves out what he can’t pick at his level, or without another that he can’t pick', () => {
    const locked = named('plain', 'locked', 3, ['Alert', 'Swift', 'Swifter'], { distinct: 'feat' });
    locked.options[1]!.level = 5;
    locked.options[2]!.needs = 'swift';
    const lib = turnip([locked]);
    expect(active(hero(), lib, 'locked')).toMatchObject({ count: 1, runsShort: 'locked' });
    expect(active(hero({}, { level: 5 }), lib, 'locked').count).toBe(3);
  });

  it('expertise, once no more skills can come', () => {
    const expertise = named('expertise', 'expertise', 4, []);
    const skill = named('skill', 'skill', 1, ['Nature', 'History']);
    const lib = turnip([expertise, skill]);
    // With a skill still to choose, it asks for all of them.
    expect(active(hero(), lib, 'expertise').count).toBe(4);
    expect(active(hero({ 'turnip:skill': ['nature'] }), lib, 'expertise')).toMatchObject({ count: 3, runsShort: 'none' });
    expect(active(hero({ 'turnip:skill': ['nature'] }, { backgroundId: null }), lib, 'expertise').count).toBe(4);

    const path = named('plain', 'path', 1, ['Other']);
    path.options.push({ id: 'scholar', name: 'Scholar', choices: [skill] });
    expect(active(hero(), turnip([expertise, path]), 'expertise').count).toBe(4);
    expect(active(hero({ 'turnip:path': ['other'] }), turnip([expertise, path]), 'expertise').count).toBe(2);
    // One that is about something else doesn't matter.
    expect(active(hero(), turnip([expertise, named('plain', 'colour', 1, ['Red'])]), 'expertise').count).toBe(2);
  });
});

/** Repeats itself from the seed, so that a failure can be looked into. */
function randomFrom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const upTo = (n: number) => Math.floor(next() * n);
  const some = <T>(list: T[], most = list.length): T[] => list.filter(() => next() < 0.5).slice(0, most);
  return { upTo, some };
}

const SKILLS = ['arcana', 'history', 'nature', 'stealth'];
const TOOLS = ['Lamp', 'Bell', 'Rope'];
const TONGUES = ['Elvish', 'Giant', 'Orc'];
const SPELLS = ['light', 'mending', 'fire-bolt', 'magic-missile', 'sleep'];

/** A species, class and background of his own, which give and offer the same few things over and over. */
function overlapping({ upTo, some }: ReturnType<typeof randomFrom>): Homebrew[] {
  const training = (): Effect => ({ kind: 'training', training: { skills: some(SKILLS, 1), tools: some(TOOLS, 1), languages: some(TONGUES, 1) } });
  const plainOptions = (names: string[]): Option[] => names.map((name) => ({ id: name.toLowerCase(), name }));
  const choice = (id: string, nested = false): Choice => {
    const count: Choice['count'] = { 1: 1 + upTo(3) };
    if (upTo(3) === 0) count[5] = 1 + upTo(4);
    const base = { id, label: id, count, options: [] };
    switch (upTo(nested ? 6 : 7)) {
      case 0: return { ...base, kind: 'skill', options: plainOptions(some(SKILLS)) };
      case 1: return { ...base, kind: 'tool', options: plainOptions(some(TOOLS)) };
      case 2: return { ...base, kind: 'language', options: plainOptions(some(TONGUES)) };
      case 3: return { ...base, kind: 'expertise', options: plainOptions(some(SKILLS)) };
      case 4:
        return {
          ...base, kind: 'skill',
          options: [...plainOptions(some(SKILLS)), ...plainOptions(some(TOOLS)).map((o): Option => ({ ...o, effects: [{ kind: 'training', training: { tools: [o.name] } }] }))],
        };
      case 5: {
        const from = upTo(4);
        return {
          ...base, kind: 'spell',
          spells: { lists: {}, also: some(SPELLS), min: 0, max: 9, ...(from === 0 && { among: 'book' }), ...(from === 1 && { among: 'known' }) },
          ...(from === 2 && { book: true }), ...(upTo(3) === 0 && from !== 2 && { always: true }),
        };
      }
      default:
        return {
          ...base, kind: 'plain', ...(upTo(2) === 0 && { distinct: 'feat' }),
          options: ['a', 'b'].map((o) => ({ id: o, name: o, effects: some([training()]), choices: some(['x', 'y']).map((c) => choice(c, true)) })),
        };
    }
  };
  const make = (kind: HomebrewKind, own: object): Homebrew => {
    const h = newHomebrew(kind);
    const features = ['f', 'g'].map((id): Feature => ({
      id, name: id, level: 1 + upTo(2) * 4, text: '', effects: some([training()]), choices: some(['1', '2']).map((n) => choice(id + n)),
    }));
    const item = { ...h.item, name: kind, ...own, features, choices: some(['c', 'd']).map((id) => choice(id)) };
    const made = { ...h, schemaVersion: 2, item } as Homebrew;
    expect(parseHomebrew(made).ok).toBe(true);
    return made;
  };
  return [
    make('species', {} satisfies Partial<Species>),
    make('class', { tools: some(TOOLS) } satisfies Partial<ClassDef>),
    make('background', { skills: some(SKILLS, 2), tools: some(TOOLS, 1) } satisfies Partial<Background>),
  ];
}

it('leaves no hole once everything he can pick is picked, whatever overlaps', () => {
  const free = (a: ActiveChoice) => a.choice.options.map((o) => o.id).filter((id) => !a.chosen.includes(id) && !a.unavailable.includes(id));
  const room = (a: ActiveChoice | undefined) => (a ? a.chosen.length + free(a).length : 0);
  const alike = ({ choice: a }: ActiveChoice, { choice: b }: ActiveChoice) =>
    a.kind === b.kind ? a.book === b.book && a.distinct === b.distinct : [a.kind, b.kind].every((k) => k === 'skill' || k === 'tool');
  /** The character with one pick swapped in another choice, so that there is more to pick in this one, if any is. */
  const swapFor = (c: Character, lib: Library, a: ActiveChoice): Character | undefined => {
    for (const other of derive(c, lib).choices) {
      if (other.key === a.key || !alike(a, other) || other.choice.spells?.among === 'known') continue;
      const name = (a: ActiveChoice, id: string) => a.choice.options.find((o) => o.id === id)!.name.toLowerCase();
      const wanted = a.unavailable.map((id) => name(a, id));
      for (const gone of other.chosen.filter((id) => wanted.includes(name(other, id)))) {
        for (const id of free(other)) {
          const swapped = { ...c, choices: { ...c.choices, [other.key]: [...other.chosen.filter((o) => o !== gone), id] } };
          if (room(derive(swapped, lib).choices.find((b) => b.key === a.key)) > room(a)) return swapped;
        }
      }
    }
    return undefined;
  };
  /** One drawn from another choice, or with no spells at all, still asks for all of them. */
  const waits = ({ choice }: ActiveChoice) => choice.kind === 'spell' && (choice.spells?.among !== undefined || choice.options.length === 0);
  let short = 0;
  let waiting = 0;
  let swaps = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const random = randomFrom(seed);
    const homebrew = overlapping(random);
    const lib = buildLibrary(homebrew);
    const [species, cls, background] = homebrew.map((h) => h.id);
    let c: Character = {
      ...newCharacter(), name: 'Bram', level: 1 + random.upTo(2) * 4, speciesId: species!,
      // Every fourth is a Wizard, whose prepared spells come from his book.
      classId: seed % 4 === 0 ? 'wizard' : cls!, backgroundId: background!,
      baseScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    };
    for (let i = 0; i < 200; i++) {
      const { choices } = derive(c, lib);
      for (const a of choices) {
        const asked = Object.entries(a.choice.count).filter(([level]) => Number(level) <= c.level).at(-1)![1];
        expect(a.count, `seed ${seed}, ${a.key}: more than asked`).toBeLessThanOrEqual(asked);
        // One he hasn't finished asks for all that he can pick.
        if (waits(a)) {
          expect(a.count, `seed ${seed}, ${a.key}`).toBe(asked);
          waiting++;
        } else if (a.choice.kind !== 'expertise') {
          if (a.elsewhere) expect(a.count, `seed ${seed}, ${a.key}`).toBeGreaterThan(room(a));
          else expect(a.count, `seed ${seed}, ${a.key}`).toBe(Math.min(asked, room(a)));
        }
      }
      const open = choices.filter((a) => a.chosen.length < a.count && free(a).length > 0);
      if (open.length === 0) {
        // One is closed only if no swap of a single pick could fill it, and what stays open can be filled by one.
        const asks = (a: ActiveChoice) => Object.entries(a.choice.count).filter(([level]) => Number(level) <= c.level).at(-1)![1];
        const short = choices.filter((a) => !a.choice.optional && a.chosen.length < asks(a) && !waits(a) && (a.choice.kind !== 'expertise' || a.runsShort || a.elsewhere));
        let next: Character | undefined;
        for (const a of short) {
          const swapped = swapFor(c, lib, a);
          expect(swapped !== undefined, `seed ${seed}, ${a.key}: ${JSON.stringify(a.elsewhere)}`).toBe(a.chosen.length < a.count);
          next ??= swapped;
        }
        if (!next) break;
        swaps++;
        c = next;
        continue;
      }
      const a = open[random.upTo(open.length)]!;
      const ids = free(a);
      c = { ...c, choices: { ...c.choices, [a.key]: [...a.chosen, ids[random.upTo(ids.length)]!] } };
    }
    const sheet = derive(c, lib);
    const done = sheet.holes.filter((h) => !sheet.choices.some((a) => a.key === h.choiceKey && waits(a)));
    expect(done.map((h) => h.id), `seed ${seed}`).toEqual([]);
    short += sheet.choices.filter((a) => a.runsShort).length;
  }
  // The run is worth something only if lists did run out.
  expect(short).toBeGreaterThan(100);
  expect(waiting).toBeGreaterThan(100);
  expect(swaps).toBeGreaterThan(30);
}, 30_000);
