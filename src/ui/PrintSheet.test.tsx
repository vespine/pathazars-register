import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn as library } from '../content';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import { byId } from '../content/testHelpers';
import { derive } from '../rules/derive';
import type { Choice, Library, Tracker } from '../rules/types';
import { EquipmentPanel } from './EquipmentPanel';
import { LibraryContext } from './LibraryContext';
import { PrintButton } from './PrintButton';
import { PrintSheet } from './PrintSheet';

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

function print(start: Partial<Character> = {}, lib: Library = library) {
  const character = { ...newCharacter(), ...start };
  const view = render(<PrintSheet character={character} sheet={derive(character, lib)} />);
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
  const { part } = print({ speciesId: 'gnoll', classId: 'bard', backgroundId: 'sage', armorId: 'mirror-mail' });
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

test('armour and a shield worn without training say so on paper', () => {
  expect(print({ ...MONK, armorId: 'hide', shield: true }).part('Armour worn').textContent).toBe(
    'Armour worn Hide Armor (not trained), Shield (not trained)',
  );
});
