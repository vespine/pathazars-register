import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn as library } from '../content';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import { byId } from '../content/testHelpers';
import { derive } from '../rules/derive';
import { FULL_SLOTS, PACT_SLOTS } from '../content/srd52/shared/slots';
import type { Choice, Feature, Library, Tracker } from '../rules/types';
import { EquipmentPanel } from './EquipmentPanel';
import { LibraryContext } from './LibraryContext';
import { PrintButton } from './PrintButton';
import { PrintSheet } from './PrintSheet';
import { hasSpellTexts } from './spells/PrintSpells';

afterEach(() => void vi.restoreAllMocks());

const THORA: Partial<Character> = {
  name: 'Thora',
  level: 5,
  speciesId: 'dwarf',
  classId: 'barbarian',
  backgroundId: 'soldier',
  baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  choices: {
    'common:languages': ['dwarvish', 'giant'],
    'barbarian:skills': ['nature', 'survival'],
    'barbarian:equipment': ['a'],
    'barbarian:weapon-mastery': ['greataxe', 'handaxe', 'maul'],
    'barbarian:subclass': ['berserker'],
    'barbarian:primal-knowledge': ['perception'],
    'barbarian:ability-score-improvement': ['str', 'con'],
    'soldier:ability-scores': ['str', 'str', 'con'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['b'],
  },
};

function print(start: Partial<Character> = {}, lib: Library = library, describeSpells = false) {
  const character = { ...newCharacter(), ...start };
  const view = render(<PrintSheet character={character} sheet={derive(character, lib)} describeSpells={describeSpells} />);
  const container = view.container as HTMLElement;
  /** The smallest box or row that holds this label. */
  const part = (label: string) => within(container).getByText(label).parentElement as HTMLElement;
  /** The row of a choice still to be made. */
  const unmade = (label: string) =>
    within(part('Still to choose')).getByText(label, { exact: false }).parentElement!;
  return { container, part, unmade, blanks: (of: HTMLElement = container) => of.querySelectorAll('.blank').length };
}

test('is hidden except on paper', () => {
  expect(print().container.firstElementChild!.hasAttribute('hidden')).toBe(true);
});

test('a blank character prints ruled blanks to write on', () => {
  const { container, part, unmade, blanks } = print();
  expect(container.textContent).not.toMatch(/null|undefined|NaN|—|Unnamed/);
  for (const label of ['Name', 'Species', 'Class', 'Background', 'Armour Class', 'Initiative']) {
    expect(blanks(part(label)), label).toBe(1);
  }
  // The speed and the size.
  expect(blanks(part('Speed'))).toBe(2);
  // The score, the modifier and the save.
  expect(blanks(part('Strength'))).toBe(3);
  // One blank for each language still to choose.
  expect(blanks(unmade('Languages'))).toBe(2);
  expect(container.textContent).not.toMatch(/shan't|patient|Holes/);
});

test('a finished level 5 Barbarian has every number and choice filled in', () => {
  const { container, part } = print(THORA);
  const choice = (label: string) => within(part('Choices')).getByText(label).parentElement as HTMLElement;
  expect(part('Armour Class').textContent).toContain('14');
  expect(part('Speed').textContent).toContain('40 ft');
  expect(part('Speed').textContent).toContain('Size: Medium');
  expect(part('Hit Dice').textContent).toContain('5d12');
  expect(part('Proficiency Bonus').textContent).toContain('+3');
  expect(part('Strength').textContent).toMatch(/\+4.*18.*● Save \+7/);
  expect(part('Dexterity').textContent).toContain('○ Save +1');
  expect(choice('Weapon Mastery').textContent).toContain('Handaxe (Mastery: Vex), Greataxe (Mastery: Cleave), Maul (Mastery: Topple)');
  expect(choice('Barbarian subclass').textContent).toContain('Path of the Berserker');
  expect(choice('Soldier ability scores').textContent).toContain('Strength +2, Constitution +1');
  expect(choice('Primal Knowledge skill').textContent).toContain('Perception');
  expect(container.textContent).toContain('Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP');
  expect(container.textContent).not.toContain('Still to choose');
});

test('Rage prints three empty boxes and its text, whatever has been used', () => {
  const { container, part } = print({ ...THORA, trackersUsed: { 'barbarian:rage': 2 }, currentHp: 3 });
  const rages = part('Rages');
  expect(rages.querySelectorAll('.tick-box')).toHaveLength(3);
  expect(rages.textContent).toContain('Short rest restores 1. Long rest restores all.');
  expect(container.textContent).toContain('You can imbue yourself with a primal power called Rage');
  // Current hit points change at the table, so they are written in.
  expect(part('Hit Points').textContent).toMatch(/Maximum 60Current $/);
  expect(part('Hit Points').querySelectorAll('.write-in')).toHaveLength(1);
});

test('a column’s value and the text of chosen options print with their feature', () => {
  const { container } = print(THORA);
  const section = (name: string) =>
    [...container.querySelectorAll('.print-features section')].find((s) => s.querySelector('h3')!.textContent!.startsWith(name))!;
  expect(section('Rage').querySelector('h3')!.textContent).toBe('Rage Rage Damage: +2 Barbarian');
  expect(section('Weapon Mastery').textContent).toContain('Handaxe. Mastery: Vex');
  expect(section('Weapon Mastery').textContent).not.toContain('Club');
});

test('equipment too long for page 1 is given in full below it, and on the sheet', () => {
  const long = 'Turnip lantern, '.repeat(60).trim();
  const soldier = library.backgrounds.find((b) => b.id === 'soldier')!;
  const withLong: Library = {
    ...library,
    backgrounds: [{
      ...soldier,
      choices: soldier.choices.map((c) =>
        c.kind === 'equipment' ? { ...c, options: c.options!.map((o) => ({ ...o, text: long })) } : c),
    }],
  };
  const { container } = print(THORA, withLong);
  const front = container.querySelector('.print-front')!.textContent;
  expect(front).not.toContain(long);
  expect(front).toContain('Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP');
  expect(front!.split('More on the next page.')).toHaveLength(2);
  expect(container.querySelector('.print-more')!.textContent).toBe(`Equipment (continued)${long}`);
  cleanup();

  const character = { ...newCharacter(), ...THORA };
  const nothing = () => {};
  const panel = render(
    <LibraryContext.Provider value={withLong}>
      <EquipmentPanel character={character} sheet={derive(character, withLong)} onChange={nothing} onOpenChoice={nothing} />
    </LibraryContext.Provider>,
  );
  expect(panel.container.textContent!.split(long)).toHaveLength(2);
});

test('equipment gets its room on page 1 before the choices, which print again with their features', () => {
  const { container } = print({
    ...THORA,
    speciesId: 'dragonborn',
    backgroundId: 'criminal',
    choices: {
      ...THORA.choices,
      'dragonborn:draconic-ancestry': ['white'],
      'criminal:ability-scores': ['dex', 'dex', 'con'],
      'criminal:equipment': ['a'],
    },
  });
  const front = container.querySelector('.print-front')!;
  const equipment = front.querySelector('.print-equipment')!.textContent;
  expect(equipment).toContain('Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP');
  expect(equipment).toContain('2 Daggers, Thieves’ Tools, Crowbar, 2 Pouches, Traveler’s Clothes, 16 GP');
  expect(equipment).not.toContain('More on the next page.');
  // The choices give way, and still come first on the page.
  expect(container.querySelector('.print-more')!.textContent).toMatch(/^Choices \(continued\)/);
  const titles = [...front.querySelectorAll('.print-columns h2')].map((h) => h.textContent);
  expect(titles).toEqual(['Skills', 'Tick when used', 'Choices', 'Proficiencies', 'Equipment']);
});

test('counters and long trackers print a line to write on, with the maximum', () => {
  const tracked = (tracker: Partial<Tracker>): Library => ({
    ...library,
    species: [{
      ...byId(library.species, 'dwarf'), id: 'turnipfolk', choices: [],
      features: [{
        id: 'trait', name: 'Trait', level: 1, text: '',
        tracker: { id: 't', name: 'Water', max: 13, shortRest: 0, longRest: 'all', ...tracker },
      }],
    }],
  });
  const row = (tracker: Partial<Tracker>) => {
    const { container, part, blanks } = print({ speciesId: 'turnipfolk', trackersUsed: { 'turnipfolk:t': 3 } }, tracked(tracker));
    expect(container.querySelectorAll('.tick-box')).toHaveLength(0);
    expect(screen.queryByText('Tick when used')).toBeNull();
    const water = part('Water');
    const result = [blanks(water), water.querySelector('.print-count')!.textContent];
    cleanup();
    return result;
  };
  expect(row({})).toEqual([1, ' of 13']);
  expect(row({ mode: 'counter', max: 5 })).toEqual([1, ' of 5']);
  expect(row({ mode: 'counter', max: null })).toEqual([1, '']);
  // The maximum follows a score that is still blank.
  expect(row({ max: { ability: 'cha', min: 1 } })).toEqual([2, ' of ']);
});

test('a tracker’s own note is printed with it', () => {
  const { part } = print({ name: 'Cora', level: 20, classId: 'cleric' });
  expect(part('Long Rests left after Wish').textContent).toContain("Long rest takes off 1. Divine Intervention isn't back until this is 0.");
});

test('the class’s and subclass’s trackers get page 1 before the species’ and background’s', () => {
  const { part } = print({
    level: 20, speciesId: 'dwarf', classId: 'monk', backgroundId: 'soldier',
    baseScores: { str: 12, dex: 16, con: 13, int: 10, wis: 14, cha: 8 },
    choices: { 'monk:subclass': ['open-hand'] },
  });
  expect(part('Keep count').textContent).toContain('Focus Points');
  const names = [...part('Tick when used').querySelectorAll('.print-uses strong')].map((n) => n.textContent);
  expect(names.slice(0, 2)).toEqual(['Uncanny Metabolism', 'Wholeness of Body']);
});

test('a half-made choice prints what is chosen and a blank for the rest', () => {
  const { unmade, blanks } = print({
    classId: 'barbarian',
    choices: { 'barbarian:skills': ['nature'] },
  });
  expect(unmade('Barbarian skills').textContent).toBe('Barbarian skills: Nature');
  expect(screen.queryByText('Choices')).toBeNull();
  expect(blanks(unmade('Barbarian skills'))).toBe(1);
});

test('a choice with more left than it has lines to write on says how many', () => {
  const mastery = (level: number) => {
    const { container, blanks } = print({ classId: 'fighter', level, choices: { 'fighter:weapon-mastery': ['maul'] } });
    // On whichever page has room for it.
    const row = [...container.querySelectorAll<HTMLElement>('.print-unmade')].find((r) => r.textContent!.startsWith('Weapon'))!;
    const result = [row.textContent, blanks(row)];
    cleanup();
    return result;
  };
  expect(mastery(20)).toEqual(['Weapon Mastery (5 more): Maul (Mastery: Topple)', 4]);
  // With a line for each, they speak for themselves.
  expect(mastery(10)).toEqual(['Weapon Mastery: Maul (Mastery: Topple)', 4]);
});

test('proficient skills are marked without colour', () => {
  const { part } = print(THORA);
  expect(part('Athletics').textContent).toContain('●');
  expect(part('Stealth').textContent).toContain('○');
});

test('a skill with Expertise has a second mark, explained in the key', () => {
  const { part } = print({ classId: 'rogue', backgroundId: 'criminal', choices: { 'rogue:expertise': ['stealth'] } });
  const stealth = part('Stealth').closest('li')!;
  expect(stealth.textContent).toContain('●');
  expect(stealth.textContent).toContain('★');
  expect(within(stealth).getByText('Expertise').className).toBe('visually-hidden');
  expect(part('Sleight of Hand').closest('li')!.textContent).not.toContain('★');
  expect(part('Skills').textContent).toContain('● proficient, ○ not proficient, ★\u00a0Expertise');
});

test('without Expertise the key says nothing of it', () => {
  const { part } = print(THORA);
  expect(part('Skills').textContent).not.toMatch(/★|Expertise/);
});

test('worn armour and a shield are listed', () => {
  expect(print({ armorId: 'hide', shield: true }).part('Armour worn').textContent).toContain('Hide Armor, Shield');
  expect(print({ armorId: 'half-plate', shield: true }).part('Armour worn').textContent).toContain(
    'Half Plate Armor (Disadvantage on Stealth), Shield',
  );
});

test('armour too heavy for his Strength says so on paper', () => {
  const weak = { ...THORA, classId: 'fighter', baseScores: { ...THORA.baseScores!, str: 8 }, armorId: 'plate' };
  expect(print(weak).part('Armour worn').textContent).toBe(
    'Armour worn Plate Armor (Disadvantage on Stealth) (needs Strength 15: speed −10 ft)',
  );
});

test('content this version does not know says so', () => {
  const { part } = print({ speciesId: 'gnoll', classId: 'lamplighter', backgroundId: 'hermit', armorId: 'mirror-mail' });
  for (const label of ['Species', 'Class', 'Background', 'Armour worn']) {
    expect(part(label).textContent, label).toContain('Not in this version');
  }
});

test('feature text is printed in paragraphs, with its words unchanged', () => {
  const { container } = print(THORA);
  const text = byId(library.classes, 'barbarian').features[0].text;
  const paragraphs = [...container.querySelectorAll('.feature-text')]
    .map((of) => [...of.querySelectorAll('p')].map((p) => p.textContent).join('\n'));
  expect(text).toContain('\n');
  expect(paragraphs).toContain(text);
});

test('the attribution is printed', () => {
  const { container } = print();
  expect(container.textContent).toContain(`${ATTRIBUTION} ${DISCLAIMER}`);
});

test('a name containing HTML is only text', () => {
  const { container } = print({ name: '<img src=x>' });
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toContain('<img src=x>');
});

describe('the spell page', () => {
  const spellChoice = (id: string, count: number, more: Partial<Choice> = {}): Choice => ({
    id, label: `Lamplighter ${id}`, count: { 1: count }, kind: 'spell', options: [],
    spells: { lists: { 1: ['wizard'] }, min: 0, max: 'slots' }, ...more,
  });
  const feature = (id: string, more: Partial<Feature> = {}): Feature => ({ id, name: id, level: 1, text: '', ...more });
  const casting = feature('Lamplight', { spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' } });
  const lib = (features: Feature[], species: Feature[] = []): Library => ({
    ...library, common: [],
    classes: [{ ...byId(library.classes, 'barbarian'), id: 'lamp', name: 'Lamplighter', choices: [], features }],
    species: [{ ...byId(library.species, 'dwarf'), id: 'turnip', name: 'Turnipfolk', choices: [], features: species }],
  });
  const BRAM: Partial<Character> = {
    name: 'Bram', level: 5, classId: 'lamp', speciesId: 'turnip', baseScores: { str: 10, dex: 10, con: 10, int: 18, wis: 12, cha: 16 },
  };
  const page = (l: Library, choices: Character['choices'] = {}, described = false) => {
    const { container } = print({ ...BRAM, choices }, l, described);
    const spells = container.querySelector<HTMLElement>('.print-spells');
    /** Each spell's row, by its cells. */
    const rows = [...(spells?.querySelectorAll('tbody tr') ?? [])].map((tr) => [...tr.children].map((td) => td.textContent));
    return { container, spells: spells!, rows, front: container.querySelector('.print-front')!.textContent! };
  };
  const caster = lib([{ ...casting, choices: [spellChoice('prepared', 3)] }]);

  test('is only there for someone with spells', () => {
    expect(print(THORA).container.querySelector('.print-spells')).toBeNull();
  });

  test('has the numbers, a box for every slot, and what he needs to cast each spell', () => {
    const { spells, rows } = page(caster, { 'lamp:prepared': ['detect-magic', 'fireball', 'light'] });
    const box = (label: string) => within(spells).getByText(label).parentElement!.textContent;
    expect(box('Spell save DC')).toBe('Spell save DC15');
    expect(box('Spell attack')).toBe('Spell attack+7');
    expect(spells.textContent).toContain('Intelligence');
    const slots = [...spells.querySelectorAll('.print-slot')].map((s) => [s.textContent, s.querySelectorAll('.tick-box').length]);
    expect(slots).toEqual([['Level 1', 4], ['Level 2', 3], ['Level 3', 2]]);
    expect(spells.textContent).toContain('Back after a Long Rest');
    expect(rows).toEqual([
      ['Cantrip', 'Light', 'Action', 'Touch', 'V, M (a firefly or phosphorescent moss)', ''],
      ['1', 'Detect Magic', 'Action', 'Self', 'V, S', 'C R'],
      ['3', 'Fireball', 'Action', '150 feet', 'V, S, M (a ball of bat guano and sulfur)', ''],
    ]);
    expect(spells.querySelector('.print-key')!.textContent).toBe('C Concentration, R Ritual');
  });

  test('prints the descriptions only when asked, each once', () => {
    const choices = { 'lamp:prepared': ['fireball', 'light'] };
    expect(page(caster, choices).container.textContent).not.toContain('8d6 Fire damage');
    cleanup();
    const { spells } = page(caster, choices, true);
    expect(spells.textContent!.split('8d6 Fire damage')).toHaveLength(2);
    const names = [...spells.querySelectorAll('.print-spell-texts h4')].map((h) => h.textContent);
    expect(names).toEqual(['Light', 'Fireball']);
  });

  describe('the spells that a feature names', () => {
    const lore = feature('Lamp Lore', { spellsToRead: ['wish', 'fireball'] });
    const more = feature('More Lore', { spellsToRead: ['wish'] });
    const texts = (l: Library, described: boolean) => {
      const { spells, rows } = page(l, { 'lamp:prepared': ['fireball', 'light'] }, described);
      return { rows: rows.map((r) => r[1]), names: [...(spells?.querySelectorAll('.print-spell-texts h4') ?? [])].map((h) => h.textContent) };
    };

    test('are described once, after his own, and never listed as his', () => {
      const l = lib([{ ...casting, choices: [spellChoice('prepared', 3)] }, lore, more]);
      expect(texts(l, false)).toEqual({ rows: ['Light', 'Fireball'], names: [] });
      cleanup();
      expect(texts(l, true)).toEqual({ rows: ['Light', 'Fireball'], names: ['Light', 'Fireball', 'Wish for Lamp Lore'] });
    });

    test('count only if they exist', () => {
      const has = (...ids: string[]) => {
        const l = lib([feature('Lore', { spellsToRead: ids })]);
        return hasSpellTexts(derive({ ...newCharacter(), ...BRAM }, l), l.spells);
      };
      expect([has(), has('gone-spell'), has('gone-spell', 'wish')]).toEqual([false, false, true]);
    });

    test('are described for someone with no spells of his own, only when asked', () => {
      expect(page(lib([lore]), {}).spells).toBeNull();
      cleanup();
      expect(texts(lib([lore]), true).names).toEqual(['Wish for Lamp Lore', 'Fireball for Lamp Lore']);
    });
  });

  test('has the picks, which are not on page 1 too', () => {
    const { front, container } = page(caster, { 'lamp:prepared': ['detect-magic', 'fireball', 'light'] });
    expect(front).not.toMatch(/Fireball|Lamplighter prepared|Choices/);
    expect(container.textContent!.split('Fireball')).toHaveLength(2);
  });

  test('leaves out a pick he took back, and has a line for another', () => {
    const { container, spells, rows } = page(caster, { 'lamp:prepared': ['light', 'taken-back:fireball', 'detect-magic'] });
    expect(rows.map((r) => r[1])).toEqual(['Light', 'Detect Magic']);
    expect(within(spells).getByText('Lamplighter prepared: 1 more')).toBeDefined();
    expect(container.textContent).not.toMatch(/taken-back|Fireball/);
  });

  test('has lines for the spells still to choose, and says nothing of those he need not', () => {
    const { spells, front } = page(lib([{ ...casting, choices: [spellChoice('prepared', 9), spellChoice('copied', 99, { optional: true })] }]), {
      'lamp:prepared': ['light'],
    });
    const row = within(spells).getByText('Lamplighter prepared: 8 more').parentElement!;
    expect(row.querySelectorAll('.blank')).toHaveLength(4);
    expect(front + spells.textContent!).not.toContain('Lamplighter copied');
    expect(front).not.toContain('Lamplighter prepared');
  });

  test('is there for a choice of spells even before any is picked', () => {
    expect(page(lib([feature('Gift', { choices: [spellChoice('gift', 1, { spells: { lists: { 1: ['wizard'] }, min: 0, max: 0 } })] })])).spells.textContent)
      .toContain('Lamplighter gift: 1 more');
  });

  test('says where a spell with numbers of its own comes from, with boxes to cast it without a slot', () => {
    const gift = feature('Turnip Magic', {
      effects: [
        { kind: 'spellAbility', ability: 'cha' },
        { kind: 'spells', spells: { 1: ['light'] }, free: 'atWill' },
        { kind: 'spells', spells: { 1: ['bless'] }, free: { uses: 2, shortRest: 0, longRest: 'all' } },
      ],
    });
    const { spells, rows } = page(lib([casting], [gift]));
    expect(rows[0]![1]).toBe('LightFrom Turnip Magic. Charisma: save DC 14, attack +6.Cast it without a slot, as often as you like.');
    expect(rows[1]![1]).toBe('BlessFrom Turnip Magic. Charisma: save DC 14, attack +6.Without a slot. Back after a Long Rest');
    expect(rows[1]![5]).toBe('C A');
    expect(spells.querySelectorAll('tbody .tick-box')).toHaveLength(2);
    expect(spells.querySelector('.print-key')!.textContent).toBe('C Concentration, R Ritual, A always prepared');
  });

  test('says what limits a casting without a slot', () => {
    const gift = feature('Turnip Magic', {
      effects: [
        { kind: 'spells', spells: { 1: ['jump'] }, free: 'atWill', note: 'Only on yourself.' },
        { kind: 'spells', spells: { 1: ['bless'] }, free: { uses: 1, shortRest: 0, longRest: 'all' }, note: 'Only at dawn.' },
      ],
    });
    const { spells } = page(lib([casting], [gift]));
    expect(spells.textContent).toContain('Cast it without a slot, as often as you like. Only on yourself.');
    expect(spells.textContent).toContain('Without a slot. Only at dawn. Back after a Long Rest');
  });

  test('has blanks for numbers that need an ability score', () => {
    const { container } = print({ ...BRAM, baseScores: newCharacter().baseScores }, caster);
    const spells = container.querySelector('.print-spells')!;
    expect(spells.querySelectorAll('.print-box .blank')).toHaveLength(2);
    expect(spells.textContent).not.toMatch(/—|null|NaN/);
  });

  test('keeps the slots of two kinds of casting apart', () => {
    const pact = feature('Pact', { spellcasting: { ability: 'cha', slots: PACT_SLOTS, restore: 'short' } });
    const { spells } = page(lib([casting], [pact]));
    expect([...spells.querySelectorAll('.print-slots h3')].map((h) => h.textContent)).toEqual([
      'Turnipfolk spell slots Back after a Short or Long Rest', 'Lamplighter spell slots Back after a Long Rest',
    ]);
  });

  test('has a line to write on for more slots than there is room to tick', () => {
    const { spells } = page(lib([{ ...casting, spellcasting: { ability: 'int', slots: { 1: { 1: 999 } }, restore: 'long' } }]));
    expect(spells.querySelectorAll('.tick-box')).toHaveLength(0);
    expect(spells.querySelector('.print-slot')!.textContent).toBe('Level 1 of 999');
  });

  test('lists what is in the book but not prepared', () => {
    const book = lib([{ ...casting, choices: [spellChoice('book', 2, { book: true }), spellChoice('prepared', 1, { spells: { lists: { 1: ['wizard'] }, min: 1, max: 'slots', among: 'book' } })] }]);
    const { spells, rows } = page(book, { 'lamp:book': ['sleep', 'shield'], 'lamp:prepared': ['shield'] }, true);
    expect(within(spells).getByText('In the spellbook, not prepared')).toBeDefined();
    expect(rows.map((r) => r[1])).toEqual(['Shield', 'Sleep']);
    expect([...spells.querySelectorAll('.print-spell-texts h4')].map((h) => h.textContent)).toEqual(['Shield', 'Sleep']);
  });

  describe('what marks a spell he knows', () => {
    const known: Partial<Choice> = { spells: { lists: {}, also: ['light', 'fire-bolt', 'fireball'], min: 0, max: 9, among: 'known' } };
    const tricks: Choice = {
      id: 'tricks', label: 'Tricks', count: { 1: 3 }, kind: 'plain',
      options: [{ id: 'wick', name: 'Bright Wick', repeat: 2, choices: [spellChoice('wick', 1, known)] }],
    };
    const marked = lib([{ ...casting, choices: [spellChoice('prepared', 3), tricks, spellChoice('favourite', 1, known)] }]);
    const prepared = { 'lamp:prepared': ['light', 'fire-bolt', 'fireball'] };

    test('is printed beside it', () => {
      const { rows } = page(marked, {
        ...prepared, 'lamp:tricks': ['wick', 'wick'], 'lamp:tricks/wick/wick': ['light', 'fire-bolt'], 'lamp:favourite': ['light'],
      });
      expect(rows.map((r) => r[1])).toEqual(['Fire BoltBright Wick', 'LightBright Wick, Lamplighter favourite', 'Fireball']);
    });

    test('has a line while it is still to choose', () => {
      const { spells, rows } = page(marked, { ...prepared, 'lamp:tricks': ['wick'] });
      expect(rows.map((r) => r[1])).toEqual(['Fire Bolt', 'Light', 'Fireball']);
      expect(within(spells).getByText('Lamplighter wick: 1 more')).toBeDefined();
    });
  });

  describe('where it starts', () => {
    const ownSheet = (l: Library, choices: Character['choices'] = {}) => page(l, choices).spells.classList.contains('print-own-sheet');
    const gift = feature('Turnip Magic', { effects: [{ kind: 'spells', spells: { 1: ['light'] } }] });
    const uses = (n: number) => Array.from({ length: n }, (_, i) => feature(`Trick ${i}`, { tracker: { id: `t${i}`, name: `Trick ${i}`, max: 3, shortRest: 0, longRest: 'all' } }));

    test('is a sheet of its own only with spell slots', () => {
      expect(ownSheet(caster, { 'lamp:prepared': ['light'] })).toBe(true);
      expect(ownSheet(lib([], [gift]))).toBe(false);
    });

    test('is under what page 1 had no room for, if that is little', () => {
      expect(page(lib([casting, ...uses(20)])).container.querySelector('.print-more')).not.toBeNull();
      cleanup();
      expect(ownSheet(lib([casting, ...uses(20)]))).toBe(false);
      cleanup();
      expect(ownSheet(lib([casting, ...uses(60)]))).toBe(true);
    });
  });

  test('has numbers instead of boxes when there would be far too many', () => {
    const many = Array.from({ length: 10 }, (_, i) => feature(`Lamp ${i}`, {
      spellcasting: { ability: 'int', slots: { 1: Object.fromEntries(Array.from({ length: 9 }, (_, n) => [n + 1, 12])) }, restore: 'long' },
      tracker: { id: `t${i}`, name: `Wicks ${i}`, max: 3, shortRest: 0, longRest: 'all' },
    }));
    const { container, spells } = page(lib(many));
    expect(container.querySelectorAll('.tick-box')).toHaveLength(0);
    expect(spells.querySelector('.print-slot')!.textContent).toBe('Level 1 of 12');
    expect(within(container).getByText('Wicks 0').parentElement!.textContent).toContain('of 3');
  });

  test('prints HTML in a spell as text', () => {
    const storm = { ...library.spells[0]!, id: 'storm', name: '<b>Turnip Storm</b>', level: 0, lists: ['wizard'], text: '<img src=x>' };
    const { spells } = page({ ...caster, spells: [...library.spells, storm] }, { 'lamp:prepared': ['storm'] }, true);
    expect(spells.textContent).toContain('<b>Turnip Storm</b>');
    expect(spells.querySelector('img, b')).toBeNull();
  });
});

test('the print button has a tick box for the descriptions, when it is given one', async () => {
  const onChange = vi.fn();
  render(<PrintButton name="Thora" descriptions={{ on: false, onChange }} />);
  await fireEvent.click(screen.getByLabelText('Print the spell descriptions too'));
  expect(onChange).toHaveBeenCalledWith(true);
  cleanup();
  render(<PrintButton name="Thora" />);
  expect(screen.queryByRole('checkbox')).toBeNull();
});

const printButton = () => screen.getByRole('button', { name: 'Print or save as PDF' });

test('the button opens the print screen, and says what a PDF is not for', async () => {
  const open = vi.spyOn(window, 'print').mockImplementation(() => {});
  render(<PrintButton name="Thora" />);
  expect(
    screen.getByText('For paper or a PDF. To be able to load a character again, post a copy (backup).'),
  ).toBeDefined();
  await fireEvent.click(printButton());
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('says plainly when there is no print screen', async () => {
  const open = vi.spyOn(window, 'print').mockImplementation(() => {
    throw new Error('not allowed');
  });
  render(<PrintButton name="Thora" />);
  await fireEvent.click(printButton());
  expect(screen.getByRole('alert').textContent).toBe("This device couldn't open its print screen.");
  open.mockImplementation(() => {});
  await fireEvent.click(printButton());
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each([
  ['Thora', 'Thora'],
  ['  ', 'Unnamed character'],
  ['???', 'Unnamed character'],
  ['Thora: "Axe" <1/2>\\|*?', 'Thora Axe 12'],
])('while printing, the page title for the name %j is %j', (name, title) => {
  document.title = 'The app';
  const { unmount } = render(<PrintButton name={name} />);
  fireEvent(window, new Event('beforeprint'));
  expect(document.title).toBe(title);
  fireEvent(window, new Event('afterprint'));
  expect(document.title).toBe('The app');
  fireEvent(window, new Event('beforeprint'));
  unmount();
  expect(document.title).toBe('The app');
});

const MONK: Partial<Character> = { ...THORA, classId: 'monk', choices: { ...THORA.choices, 'monk:tool': ['lute'], 'monk:subclass': ['open-hand'] } };

/** What the screen says in one training list. */
function onScreen(label: string, start: Partial<Character>, lib: Library = library) {
  cleanup();
  const character = { ...newCharacter(), ...start };
  render(
    <LibraryContext.Provider value={lib}>
      <EquipmentPanel character={character} sheet={derive(character, lib)} onChange={() => {}} onOpenChoice={() => {}} />
    </LibraryContext.Provider>,
  );
  const list = [...document.querySelectorAll('dt')].find((dt) => dt.textContent === label)!;
  return list.nextElementSibling!.textContent;
}

test('a finished Monk, with no armour training, says None for Armour', () => {
  expect(print(MONK).part('Armour').textContent).toBe('Armour None');
  expect(onScreen('Armour', MONK)).toBe('None');
});

test('with no class, empty training lists are left to write in', () => {
  for (const label of ['Weapons', 'Armour', 'Tools']) {
    const { part, blanks } = print();
    expect(blanks(part(label)), label).toBe(1);
    cleanup();
    expect(onScreen(label, {}), label).toBe('—');
  }
});

test('Tools stay to be written in while a tool is still to choose', () => {
  const start = { ...MONK, choices: {} };
  const { part, blanks } = print(start);
  expect(blanks(part('Tools'))).toBe(1);
  expect(onScreen('Tools', start)).toBe('—');
});

test('Tools say None only with a class and a background that give none', () => {
  const idle = { ...byId(library.backgrounds, 'soldier'), id: 'idle', tools: [], choices: [], features: [] };
  const lib = { ...library, backgrounds: [...library.backgrounds, idle] };
  expect(print({ ...THORA, backgroundId: 'idle' }, lib).part('Tools').textContent).toBe('Tools None');
  cleanup();
  expect(onScreen('Tools', { ...THORA, backgroundId: 'idle' }, lib)).toBe('None');
  expect(onScreen('Tools', { ...THORA, backgroundId: null }, lib)).toBe('—');
});

test('no training list says None while a species, background or subclass is still to choose', () => {
  for (const change of [{ speciesId: null }, { backgroundId: null }, { choices: { ...MONK.choices, 'monk:subclass': [] } }]) {
    const { part, blanks } = print({ ...MONK, ...change });
    expect(blanks(part('Armour')), JSON.stringify(change)).toBe(1);
    cleanup();
    expect(onScreen('Armour', { ...MONK, ...change })).toBe('—');
  }
  // Before level 3 there is no subclass to choose.
  expect(print({ ...MONK, level: 2, choices: { ...MONK.choices, 'monk:subclass': [] } }).part('Armour').textContent).toBe('Armour None');
});

test('nor while an option still to pick could train him', () => {
  const pick: Choice = {
    id: 'way', label: 'Way', count: { 1: 1 }, kind: 'plain',
    options: [{ id: 'a', name: 'A', effects: [{ kind: 'training', training: { shields: true } }] }, { id: 'b', name: 'B' }],
  };
  const dwarf = byId(library.species, 'dwarf');
  const lib = { ...library, species: [{ ...dwarf, id: 'picky', choices: [pick] }] };
  const start = { ...MONK, speciesId: 'picky' };
  const { part, blanks } = print(start, lib);
  expect(blanks(part('Armour'))).toBe(1);
  cleanup();
  expect(print({ ...start, choices: { ...start.choices, 'picky:way': ['b'] } }, lib).part('Armour').textContent).toBe('Armour None');
});

test('nor while a feat still to pick could teach him a tool', () => {
  const human = { ...THORA, speciesId: 'human', backgroundId: 'soldier', choices: THORA.choices };
  const idle = { ...byId(library.backgrounds, 'soldier'), choices: [] };
  const lib = { ...library, backgrounds: [idle] };
  expect(onScreen('Tools', human, lib)).toBe('—');
  cleanup();
  expect(onScreen('Tools', { ...human, choices: { ...THORA.choices, 'human:versatile': ['alert'] } }, lib)).toBe('None');
});

test('armour and a shield worn without training say so on paper', () => {
  expect(print({ ...MONK, armorId: 'hide', shield: true }).part('Armour worn').textContent).toBe(
    'Armour worn Hide Armor (not trained), Shield (not trained)',
  );
});

test('a tool that he has from elsewhere already isn’t still to choose on paper', () => {
  const tool = (count: number): Choice => ({
    id: 'tool', label: 'Toll Keeper tool', kind: 'tool', count: { 1: count },
    options: [{ id: 'picks', name: 'Thieves’ Tools' }, { id: 'lamp', name: 'Lamp' }].slice(0, count),
  });
  const lib = (count: number): Library => ({
    ...library, backgrounds: [{ ...byId(library.backgrounds, 'soldier'), choices: [tool(count)] }],
  });
  const rogue = { ...THORA, classId: 'rogue', backgroundId: 'soldier', choices: {} };
  expect(print(rogue, lib(1)).container.textContent).not.toContain('Toll Keeper tool');
  cleanup();
  expect(print(rogue, lib(2)).container.textContent).toContain('Toll Keeper tool');
});
