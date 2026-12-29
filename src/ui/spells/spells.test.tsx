import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../../character/model';
import { builtIn } from '../../content';
import { FULL_SLOTS, PACT_SLOTS } from '../../content/srd52/shared/slots';
import { byId } from '../../content/testHelpers';
import type { Choice, Feature, Library, Spell, Spellcasting } from '../../rules/types';
import { LibraryContext } from '../LibraryContext';
import { SheetScreen } from '../SheetScreen';

const feature = (id: string, more: Partial<Feature> = {}): Feature => ({ id, name: id, level: 1, text: '', ...more });
const casting = (more: Partial<Spellcasting> = {}): Feature =>
  feature('Lamplight', { spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long', ...more } });
const spellChoice = (id: string, count: number, more: Partial<Choice> = {}): Choice => ({
  id, label: `Lamplighter ${id}`, count: { 1: count }, kind: 'spell', options: [],
  spells: { lists: { 1: ['wizard'] }, min: 1, max: 'slots' }, ...more,
});
const turnipStorm: Spell = {
  id: 'turnip-storm', name: 'Turnip Storm', level: 1, school: 'conjuration', lists: ['wizard'], time: 'Action',
  range: '60 feet', components: 'V, S', duration: 'Instantaneous', text: '<b>Turnips</b> <script>fall</script>.',
  edition: '5.5e', source: 'homebrew',
};

/** A Lamplighter, and a Turnipfolk, with these features. */
const lib = (features: Feature[], species: Feature[] = []): Library => ({
  ...builtIn,
  spells: [...builtIn.spells, turnipStorm],
  common: [],
  subclasses: [],
  classes: [{ ...byId(builtIn.classes, 'barbarian'), id: 'lamp', name: 'Lamplighter', armor: [], choices: [], features }],
  species: [{ ...byId(builtIn.species, 'dwarf'), id: 'turnip', name: 'Turnipfolk', choices: [], features: species }],
});
const caster = (count = 3, more: Partial<Choice> = {}) =>
  lib([{ ...casting(), choices: [spellChoice('prepared', count, more)] }]);

function open(library: Library, start: Partial<Character> = {}) {
  let current: Character = {
    ...newCharacter(), level: 5, classId: 'lamp', speciesId: 'turnip',
    baseScores: { str: 10, dex: 10, con: 10, int: 18, wis: 12, cha: 16 }, ...start,
  };
  function Host() {
    const [character, setCharacter] = useState(current);
    current = character;
    return (
      <LibraryContext.Provider value={library}>
        <SheetScreen character={character} onChange={setCharacter} />
      </LibraryContext.Provider>
    );
  }
  render(<Host />);
  return () => current;
}

const PREPARED = 'lamp:prepared';
const panelNow = () => screen.queryByRole('region', { name: 'Spells' });
const panel = () => within(screen.getByRole('region', { name: 'Spells' }));
const level = (name: string) => within(panel().getByRole('group', { name }));
const dialog = () => within(screen.getAllByRole('dialog').at(-1)!);
const click = (el: Element) => fireEvent.click(el);
const search = (text: string) => fireEvent.input(dialog().getByRole('searchbox', { name: 'Search by name' }), { target: { value: text } });
const boxes = () => dialog().queryAllByRole<HTMLInputElement>('checkbox');
const box = (name: string) => boxes().find((b) => b.closest('label')!.querySelector('.spell-name')!.textContent === name)!;
const offered = () => boxes().map((b) => b.closest('label')!.querySelector('.spell-name')!.textContent);
const openPicker = (name = /Lamplighter prepared/) =>
  click(within(screen.getByRole('region', { name: /Holes in the record/ })).getByRole('button', { name }));

describe('the panel', () => {
  it('is only there for someone with spells', () => {
    open(lib([]));
    expect(panelNow()).toBeNull();
  });

  it('shows the numbers, and the slots and spells of each level', () => {
    open(caster(), { choices: { [PREPARED]: ['detect-magic', 'fireball', 'magic-missile'] } });
    const text = screen.getByRole('region', { name: 'Spells' }).textContent;
    expect(text).toContain('Spell save DC 15');
    expect(text).toContain('Spell attack +7');
    expect(text).toContain('Intelligence');
    expect(['Level 1', 'Level 2', 'Level 3'].map((l) => level(l).getAllByRole('checkbox').length)).toEqual([4, 3, 2]);
    expect(level('Level 1').getByText('Back after a Long Rest')).toBeDefined();
    const rows = level('Level 1').getAllByRole('button').map((b) => b.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^Detect Magic.*Action.*Self.*Concentration.*Ritual/);
    expect(rows[1]).toMatch(/^Magic Missile.*Action.*120 feet/);
    expect(rows[1]).not.toMatch(/Concentration|Ritual|Always/);
    expect(level('Level 2').queryByRole('button')).toBeNull();
  });

  it('saves a slot spent, and a rest gives it back', async () => {
    const saved = open(caster());
    const slot = () => level('Level 2').getByLabelText<HTMLInputElement>('Level 2 slot 1 spent');
    await click(slot());
    expect(slot().checked).toBe(true);
    expect(saved().trackersUsed).toEqual({ 'lamp:Lamplight/slots-2': 1 });
    await click(screen.getByRole('button', { name: 'Short rest' }));
    expect(slot().checked).toBe(true);
    await click(screen.getByRole('button', { name: 'Long rest' }));
    expect(slot().checked).toBe(false);
  });

  it('says when a Short Rest is enough', () => {
    open(lib([casting({ slots: PACT_SLOTS, restore: 'short' })]));
    expect(level('Level 3').getByText('Back after a Short or Long Rest')).toBeDefined();
  });

  it('marks what he always has, with boxes for casting it without a slot', async () => {
    const gift = feature('Turnip Magic', {
      effects: [
        { kind: 'spellAbility', ability: 'cha' },
        { kind: 'spells', spells: { 1: ['light'] }, free: 'atWill' },
        { kind: 'spells', spells: { 1: ['bless'] }, free: { uses: 2, shortRest: 1, longRest: 'all' } },
      ],
    });
    const saved = open(lib([casting()], [gift]));
    expect(level('Level 1').getByRole('button', { name: /^Bless/ }).textContent).toMatch(/Always prepared$/);
    expect(level('Cantrips').getByRole('button', { name: /^Light/ }).textContent).toMatch(/Always$/);
    // Its own ability differs from the class's.
    expect(level('Level 1').getByText('From Turnip Magic. Charisma: save DC 14, attack +6.')).toBeDefined();
    expect(level('Level 1').getByText('Without a slot. 1 back after a Short Rest, all after a Long Rest')).toBeDefined();
    await click(level('Level 1').getByLabelText('Bless without a slot, 1 spent'));
    expect(saved().trackersUsed).toEqual({ 'turnip:Turnip Magic/free-bless': 1 });
    expect(level('Cantrips').getByText('Cast it without a slot, as often as you like.')).toBeDefined();
  });

  it('shows an ability still to choose', () => {
    open(builtIn, { classId: null, speciesId: 'elf', choices: { 'elf:elven-lineage': ['drow'] } });
    expect(panel().getByText('The ability for these spells is still to choose.')).toBeDefined();
    expect(panel().getByText(/^Spell save DC/).textContent).toBe('Spell save DC —');
  });

  it('names each kind of casting when there are two', () => {
    open(lib([casting()], [feature('Pact', { spellcasting: { ability: 'cha', slots: PACT_SLOTS, restore: 'short' } })]));
    expect(level('Level 3').getByLabelText('Lamplighter level 3 slot 1 spent')).toBeDefined();
    expect(level('Level 3').getByLabelText('Turnipfolk level 3 slot 1 spent')).toBeDefined();
  });

  it('warns in armour he isn’t trained in', () => {
    open(caster(), { armorId: 'plate' });
    expect(panel().getByText("You can't cast spells in armour you aren't trained in.")).toBeDefined();
  });

  it('has the spells of the book that aren’t prepared, to read', async () => {
    open(lib([{
      ...casting(),
      choices: [
        spellChoice('book', 6, { book: true }),
        spellChoice('prepared', 1, { spells: { lists: { 1: ['wizard'] }, min: 1, max: 'slots', among: 'book' } }),
      ],
    }]), { choices: { 'lamp:book': ['web', 'sleep', 'shield', 'blur', 'alarm'], [PREPARED]: ['shield'] } });
    const book = within(panel().getByText(/In the spellbook, not prepared/).closest('details')!);
    expect(book.getAllByRole('button', { hidden: true }).map((b) => b.querySelector('.spell-name')!.textContent)).toEqual(['Alarm', 'Sleep', 'Blur', 'Web']);
    expect(panel().queryByText(/as a ritual/)).toBeNull();
  });

  it('says that Rituals can be cast from the book, to someone who can and has one there', () => {
    const wizard = (...book: string[]) => {
      open(builtIn, { classId: 'wizard', speciesId: null, choices: { 'wizard:spellbook': book } });
      return panel().queryByText('You can cast the ones marked Ritual from the book, as a ritual.');
    };
    expect(wizard('alarm', 'sleep')).not.toBeNull();
    cleanup();
    expect(wizard('shield', 'sleep')).toBeNull();
  });

  it('opens each choice of spells again', async () => {
    open(caster(2));
    await click(panel().getByRole('button', { name: /Lamplighter prepared.*0 of 2 chosen/ }));
    expect(dialog().getByRole('heading', { name: 'Lamplighter prepared' })).toBeDefined();
  });

  it('counts only what is chosen where he need not choose any', async () => {
    open(caster(99, { optional: true }));
    await click(panel().getByRole('button', { name: /^Lamplighter prepared None yet/ }));
    expect(dialog().getByText('None yet')).toBeDefined();
    await click(box('Alarm'));
    expect(dialog().getByText('1 chosen')).toBeDefined();
    await click(dialog().getByRole('button', { name: 'Done' }));
    expect(panel().getByRole('button', { name: /^Lamplighter prepared 1 chosen/ })).toBeDefined();
  });

  it('says so when he has every spell of a list from elsewhere', async () => {
    const mending = { lists: {}, also: ['mending'], min: 0, max: 0 };
    const given = feature('Tinkering', { effects: [{ kind: 'spells', spells: { 1: ['mending'] } }] });
    open(lib([casting(), { ...feature('More'), choices: [spellChoice('trick', 1, { spells: mending })] }], [given]));
    await click(panel().getByRole('button', { name: /^Lamplighter trick You have all of these already\. Look/ }));
    expect(dialog().getByText('You have all of these already.').parentElement!.textContent).toBe('You have all of these already.');
    expect(dialog().getByText('Already have this')).toBeDefined();
  });

  it('says why a list asks for fewer', async () => {
    const two = { lists: {}, also: ['mending', 'light'], min: 0, max: 0 };
    const given = feature('Tinkering', { effects: [{ kind: 'spells', spells: { 1: ['mending'] } }] });
    open(lib([casting(), { ...feature('More'), choices: [spellChoice('trick', 2, { spells: two })] }], [given]));
    await click(panel().getByRole('button', { name: /^Lamplighter trick 0 of 1 chosen/ }));
    expect(dialog().getByText('You have all the others already.')).toBeDefined();
  });

  it('has the choices at its top, which the choices made lead to', async () => {
    open(caster(2), { choices: { [PREPARED]: ['sleep'] } });
    const region = screen.getByRole('region', { name: 'Spells' });
    const change = panel().getByRole('button', { name: /Lamplighter prepared/ });
    expect(change.compareDocumentPosition(panel().getByRole('group', { name: 'Level 1' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const made = within(screen.getByRole('region', { name: 'Choices made' }));
    expect(made.queryByText(/Lamplighter prepared/)).toBeNull();
    await click(made.getByRole('button', { name: 'Spells: change them under Spells.' }));
    expect(document.activeElement).toBe(within(region).getByRole('heading', { name: 'Spells' }));
  });

  it('has nothing under the choices made before a spell is picked', () => {
    open(caster(2));
    expect(screen.queryByRole('region', { name: 'Choices made' })).toBeNull();
  });

  it('names what is marked among his spells', () => {
    const mark = spellChoice('blast', 2, { label: 'Agonizing Blast cantrip', spells: { lists: { 1: ['wizard'] }, min: 0, max: 9, among: 'known' } });
    open(lib([{ ...casting(), choices: [spellChoice('prepared', 2), mark] }]), {
      choices: { [PREPARED]: ['fireball', 'sleep'], 'lamp:blast': ['sleep', 'fireball'] },
    });
    expect(panel().getByText('Agonizing Blast cantrip: Fireball, Sleep')).toBeDefined();
    expect(panel().getByText('Lamplighter prepared')).toBeDefined();
  });

  it('says what limits a casting without a slot', () => {
    const gift = feature('Gift', {
      effects: [
        { kind: 'spells', spells: { 1: ['invisibility'] }, free: 'atWill', note: 'Only on yourself.' },
        { kind: 'spells', spells: { 1: ['bless'] }, free: { uses: 1, shortRest: 0, longRest: 'all' }, note: 'Only at dawn.' },
      ],
    });
    open(lib([casting()], [gift]));
    expect(level('Level 2').getByText('Cast it without a slot, as often as you like. Only on yourself.')).toBeDefined();
    expect(level('Level 1').getByText('Without a slot. Only at dawn. Back after a Long Rest')).toBeDefined();
  });

  it('says which slot to use for a level that has none', () => {
    const gift = feature('Gift', { effects: [{ kind: 'spells', spells: { 1: ['light', 'bless', 'fireball', 'wish'] } }] });
    open(lib([casting({ slots: { 1: { 3: 2, 4: 1 } } })], [gift]));
    expect(level('Level 1').getByText('Use a level 3 slot.')).toBeDefined();
    for (const name of ['Cantrips', 'Level 3', 'Level 9']) expect(level(name).queryByText(/^Use a/)).toBeNull();
  });

  it('cuts a long casting time short, and the spell in full has it all', async () => {
    open(caster(), { choices: { [PREPARED]: ['counterspell'] } });
    const row = level('Level 3').getByRole('button', { name: /^Counterspell/ });
    expect(row.textContent).toBe('Counterspell Reaction · 60 feet');
    await click(row);
    expect(dialog().getByText(/^Reaction, which you take when you see/)).toBeDefined();
  });
});

describe('the counters of a class with slots', () => {
  const counted = (name: string, more: Partial<Feature> = {}): Feature =>
    feature(name, { tracker: { id: name.toLowerCase(), name: `${name} uses`, max: 2, shortRest: 1, longRest: 'all' }, ...more });
  const features = () => within(screen.getByRole('region', { name: 'Features' }));
  const inPanel = () => (panelNow() ? panel().queryAllByRole('group', { name: / uses$/ }).map((g) => g.querySelector('legend')!.textContent) : []);
  const inFeatures = () => features().queryAllByRole('group', { name: / uses$/ }).map((g) => g.querySelector('legend')!.textContent);
  const notes = () => features().queryAllByRole('button', { name: 'Uses: under Spells.' }).map((n) => n.closest('.feature')!.querySelector('summary')!.textContent);
  /** With a subclass, a species and a background that count something too. */
  const everywhere = (classFeatures: Feature[], subclassFeatures: Feature[] = [counted('Glow')]): Library => {
    const path: Choice = { id: 'path', label: 'Path', count: { 1: 1 }, kind: 'subclass', options: [] };
    return {
      ...lib([...classFeatures, feature('Path', { choices: [path] })], [counted('Root')]),
      subclasses: [{ ...byId(builtIn.subclasses, 'thief'), id: 'wick', name: 'Wick', classId: 'lamp', features: subclassFeatures }],
      backgrounds: [{ ...byId(builtIn.backgrounds, 'criminal'), id: 'toll', name: 'Toll Keeper', choices: [], features: [counted('Toll')] }],
    };
  };
  const start = { backgroundId: 'toll', choices: { 'lamp:path': ['wick'] } };

  it('are in the panel, before the spells, and only there', () => {
    open(everywhere([casting(), counted('Flame'), counted('Ember', { level: 9 })]), start);
    expect(inPanel()).toEqual(['Flame uses', 'Glow uses']);
    expect(inFeatures()).toEqual(['Root uses', 'Toll uses']);
    expect(notes()).toEqual(['Flame', 'Glow']);
    const flame = panel().getByRole('group', { name: 'Flame uses' });
    expect(flame.compareDocumentPosition(panel().getByRole('group', { name: 'Level 1' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('are saved and rested as before', async () => {
    const saved = open(everywhere([casting(), counted('Flame')]), start);
    const use = (n: number) => within(panel().getByRole('group', { name: 'Flame uses' })).getByLabelText<HTMLInputElement>(`Use ${n} spent`);
    await click(use(1));
    await click(use(2));
    expect(saved().trackersUsed).toEqual({ 'lamp:flame': 2 });
    await click(screen.getByRole('button', { name: 'Short rest' }));
    expect([use(1).checked, use(2).checked]).toEqual([true, false]);
    await click(screen.getByRole('button', { name: 'Long rest' }));
    expect(use(1).checked).toBe(false);
  });

  it.each([
    ['a class that casts nothing', [counted('Flame')], undefined],
    ['a class with no slots yet', [casting({ slots: { 1: {}, 9: { 1: 2 } } }), counted('Flame')], undefined],
    ['a class whose subclass alone has slots', [counted('Flame')], [casting(), counted('Glow')]],
  ])('stay with their features for %s', (_, classFeatures, subclassFeatures) => {
    open(everywhere(classFeatures, subclassFeatures), start);
    expect(inPanel()).toEqual([]);
    expect(inFeatures()).toEqual(['Root uses', 'Flame uses', 'Glow uses', 'Toll uses']);
    expect(notes()).toEqual([]);
  });

  it('are reached from the feature', async () => {
    open(everywhere([casting(), counted('Flame')]), start);
    await click(features().getAllByRole('button', { name: 'Uses: under Spells.' })[0]!);
    expect(document.activeElement).toBe(panel().getByRole('heading', { name: 'Spells' }));
  });

  it('have the feature’s value at this level with them, which stays in the feature', () => {
    const wick = { name: 'Wick Die', values: { 1: 'D6', 5: 'D8' } };
    const oil = { name: 'Oil', values: { 1: '3' } };
    const count = { id: 'oil', name: 'Oil burnt', mode: 'counter' as const, max: null, shortRest: 0, longRest: 'all' as const };
    const later = { name: 'Late Die', values: { 9: 'D12' } };
    open(everywhere([casting(), counted('Flame', { column: wick }), feature('Lamp', { column: oil, tracker: count }), counted('Ember', { column: later })]), start);
    expect(panel().getByRole('group', { name: 'Flame uses' }).textContent).toContain('Wick Die: D8');
    expect(panel().getByLabelText('Oil burnt').closest('.uses')!.textContent).toContain('Oil: 3');
    expect(panel().getAllByText(/Die: |^Oil: /).map((e) => e.textContent)).toEqual(['Wick Die: D8', 'Oil: 3']);
    expect(features().getByText('Wick Die: D8')).toBeDefined();
  });

  it('show no value in the feature list, where it is in the heading', () => {
    const wick = { name: 'Wick Die', values: { 1: 'D6' } };
    open(everywhere([counted('Flame', { column: wick })]), start);
    expect(features().getAllByText('Wick Die: D6')).toHaveLength(1);
  });

  it('say nothing of a feature with no uses', () => {
    open(everywhere([casting(), counted('Flame', { tracker: { id: 'f', name: 'Flame uses', max: { 9: 1 }, shortRest: 0, longRest: 'all' } })]), start);
    expect(inPanel()).toEqual(['Glow uses']);
    expect(notes()).toEqual(['Glow']);
  });
});

describe('a spell in full', () => {
  const read = async (id: string, name: string) => {
    open(caster(3, { spells: { lists: { 1: ['wizard'] }, min: 1, max: 9 } }), { choices: { [PREPARED]: [id] } });
    await click(panel().getByRole('button', { name: new RegExp(`^${name}`) }));
    return screen.getByRole('dialog', { name });
  };

  it('has everything about it', async () => {
    const text = (await read('acid-arrow', 'Acid Arrow')).textContent;
    for (const part of ['Level 2 Evocation', '90 feet', 'V, S, M (powdered rhubarb leaf)', 'Instantaneous', 'A shimmering green arrow'])
      expect(text).toContain(part);
    expect(dialog().getByText('Using a Higher-Level Spell Slot.').tagName).toBe('STRONG');
  });

  it('says that a Ritual is one', async () => {
    expect((await read('detect-magic', 'Detect Magic')).textContent).toContain('Action or Ritual');
  });

  it('shows a table as one, under its name', async () => {
    await read('teleport', 'Teleport');
    const table = dialog().getByRole('table', { name: 'Teleportation Outcome' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Familiarity', 'Mishap', 'Similar Area', 'Off Target', 'On Target',
    ]);
    expect(within(table).getAllByRole('row')).toHaveLength(7);
  });

  it('picks out the entries of a stat block, and nothing else', async () => {
    const shown = await read('summon-dragon', 'Summon Dragon');
    const bold = [...shown.querySelectorAll('strong')].map((e) => e.textContent);
    expect(bold).toEqual([
      'Using a Higher-Level Spell Slot.', 'AC', 'HP', 'Speed', 'Resistances', 'Immunities', 'Senses', 'Languages', 'CR',
      'Shared Resistances.', 'Multiattack.', 'Rend.', 'Breath Weapon.',
    ]);
  });

  it('leaves such words alone outside one', async () => {
    const plainWords = { ...turnipStorm, id: 'plain-words', name: 'Plain Words', text: 'Speed is all.\nSenses fail.' };
    const library = caster();
    open({ ...library, spells: [...library.spells, plainWords] }, { choices: { [PREPARED]: ['plain-words'] } });
    await click(panel().getByRole('button', { name: /^Plain Words/ }));
    expect(screen.getByRole('dialog').querySelector('strong')).toBeNull();
  });

  it('starts a second table where the headings do', async () => {
    await read('scrying', 'Scrying');
    expect(dialog().getAllByRole('table').map((t) => within(t).getAllByRole('row').length)).toEqual([4, 4]);
  });

  it('shows HTML as text', async () => {
    const shown = await read('turnip-storm', 'Turnip Storm');
    expect(shown.textContent).toContain('<b>Turnips</b> <script>fall</script>.');
    expect(shown.querySelector('b, script')).toBeNull();
  });
});

describe('the picker', () => {
  it('finds a spell by part of its name, in any case', async () => {
    open(caster());
    await openPicker();
    await search('MISS');
    expect(offered()).toEqual(['Magic Missile']);
    await search('nothing at all');
    expect(offered()).toEqual([]);
    expect(dialog().getByText('No spell here has that in its name.')).toBeDefined();
  });

  it('finds a name whichever way its apostrophe or accents are typed', async () => {
    const odd = { ...turnipStorm, id: 'odd', name: 'Élan’s Lamp' };
    const library = caster();
    open({ ...library, spells: [...library.spells, odd] });
    await openPicker();
    for (const typed of ["elan's", 'elan’s', 'elans', 'Élan']) {
      await search(typed);
      expect(offered(), typed).toEqual(['Élan’s Lamp']);
    }
  });

  it('finds a name however it is spaced or spelt', async () => {
    const colour = { ...turnipStorm, id: 'colour', name: 'Turnip-Coloured Lamp' };
    const library = caster();
    open({ ...library, spells: [...library.spells, colour] });
    await openPicker();
    for (const [typed, name] of [
      ['mage armour', 'Mage Armor'], ['mage armou', 'Mage Armor'], ['mage armor', 'Mage Armor'], ['colour spr', 'Color Spray'],
      ['fire ball', 'Fireball'], ['magicmissile', 'Magic Missile'], ['turnip colored', 'Turnip-Coloured Lamp'], ['turnip-coloured', 'Turnip-Coloured Lamp'],
    ] as const) {
      await search(typed);
      expect(offered(), typed).toEqual([name]);
    }
  });

  it('shows one spell level at a time', async () => {
    open(caster());
    await openPicker();
    const levels = within(dialog().getByRole('group', { name: 'Spell level' }));
    expect(levels.getAllByRole('button').map((b) => b.textContent)).toEqual(['All', '1', '2', '3']);
    await click(levels.getByRole('button', { name: 'Level 3' }));
    expect(offered()).toContain('Fireball');
    expect(offered()).not.toContain('Magic Missile');
    await search('missile');
    expect(dialog().getByText('No spell of this level has that in its name.')).toBeDefined();
    await click(levels.getByRole('button', { name: 'All' }));
    expect(offered()).toEqual(['Magic Missile']);
  });

  it('has the ticked ones first as it opens, and leaves them there', async () => {
    const saved = open(caster(), { choices: { [PREPARED]: ['sleep'] } });
    await openPicker();
    const before = offered();
    expect(before[0]).toBe('Sleep');
    await click(box('Alarm'));
    expect(offered()).toEqual(before);
    expect(saved().choices[PREPARED]).toEqual(['sleep', 'alarm']);
    expect(dialog().getByText(/2 of 3 chosen/)).toBeDefined();
  });

  it('stops at the count', async () => {
    open(caster(1));
    await openPicker();
    await click(box('Alarm'));
    expect(dialog().getByText(/Take one back to swap it/).textContent).toBe('1 of 1 chosen. Take one back to swap it.');
    expect(boxes().filter((b) => !b.disabled).map((b) => b.checked)).toEqual([true]);
    await click(box('Alarm'));
    expect(boxes().every((b) => !b.disabled && !b.checked)).toBe(true);
  });

  it('forgets what he takes back, though a lower level had hidden it', async () => {
    const saved = open(caster(2), { choices: { [PREPARED]: ['alarm', 'sleep', 'blur'] } });
    await click(panel().getByRole('button', { name: /Lamplighter prepared/ }));
    for (const name of ['Alarm', 'Blur', 'Blur', 'Acid Arrow']) await click(box(name));
    expect(saved().choices[PREPARED]).toEqual(['sleep', 'acid-arrow']);
  });

  it('reads a spell without picking it', async () => {
    const saved = open(caster());
    await openPicker();
    await search('fireball');
    await click(dialog().getByRole('button', { name: 'Read Fireball' }));
    expect(screen.getByRole('dialog', { name: 'Fireball' }).textContent).toContain('8d6 Fire damage');
    expect(saved().choices).toEqual({});
    await click(dialog().getByRole('button', { name: 'Close' }));
    expect(dialog().getByRole('searchbox')).toHaveProperty('value', 'fireball');
    expect(box('Fireball').checked).toBe(false);
  });

  it('says why a spell can’t be picked', async () => {
    open(lib([{ ...casting(), choices: [spellChoice('prepared', 3)] }], [feature('Gift', { effects: [{ kind: 'spells', spells: { 1: ['sleep'] } }] })]));
    await openPicker();
    await search('sleep');
    expect(box('Sleep').disabled).toBe(true);
    expect(box('Sleep').closest('label')!.textContent).toContain('Already have this');
  });

  it('says that an always prepared pick frees the place of one he has prepared', async () => {
    const always: Partial<Choice> = { always: true, spells: { lists: { 1: ['wizard'] }, min: 0, max: 'slots' } };
    const cantrips: Partial<Choice> = { spells: { lists: { 1: ['wizard'] }, min: 0, max: 0 } };
    const l = lib([{ ...casting(), choices: [spellChoice('cantrips', 1, cantrips), spellChoice('prepared', 1), spellChoice('discoveries', 2, always)] }]);
    open(l, { choices: { 'lamp:cantrips': ['light'], [PREPARED]: ['sleep'] } });
    await openPicker(/Lamplighter discoveries/);
    const line = async (name: string) => {
      await search(name);
      return box(name).closest('label')!.textContent;
    };
    expect(await line('Light')).toContain('Known already. Picking it here frees a place.');
    expect(await line('Alarm')).not.toContain('already');
    expect(await line('Sleep')).toContain('Prepared already. Picking it here frees a place.');
    expect(box('Sleep').disabled).toBe(false);
    await click(box('Sleep'));
    expect(await line('Sleep')).not.toContain('already');
    await click(dialog().getByRole('button', { name: 'Done' }));
    // Where there is nothing to free, it says nothing of the kind.
    await openPicker();
    expect(dialog().queryByText(/frees a place/)).toBeNull();
  });

  it('says what to do when there is nothing to pick from', async () => {
    open(caster(2, { spells: { lists: { 1: ['wizard'] }, min: 1, max: 'slots', among: 'book' } }));
    await openPicker();
    expect(dialog().getByText('Put some spells in the spellbook first.')).toBeDefined();
  });

  it('draws 60 of 339 spells, then more when asked', async () => {
    const all = { lists: { 1: ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'] }, min: 0, max: 9 };
    open({ ...caster(20, { spells: all }), spells: builtIn.spells });
    await openPicker();
    expect(boxes()).toHaveLength(60);
    await click(dialog().getByRole('button', { name: 'Show more' }));
    expect(boxes()).toHaveLength(120);
    await search('a');
    expect(boxes()).toHaveLength(60);
    await search('');
    for (const drawn of [120, 180, 240, 300, 339]) {
      const more = dialog().getByRole('button', { name: 'Show more' });
      more.focus();
      await click(more);
      expect(boxes()).toHaveLength(drawn);
      // The button is gone after the last time.
      expect(document.activeElement).toBe(drawn === 339 ? boxes()[300] : more);
    }
    expect(dialog().queryByRole('button', { name: 'Show more' })).toBeNull();
  });
});

describe('other options with conditions', () => {
  const invocations = (count: number, chosen: string[] = []) => {
    const library = lib([feature('Invocations', {
      choices: [{
        id: 'inv', label: 'Invocations', count: { 1: count }, kind: 'plain',
        options: [
          { id: 'blade', name: 'Pact of the Blade' },
          { id: 'thirst', name: 'Thirsting Blade', level: 5, needs: 'blade' },
          { id: 'late', name: 'Late Lamp', level: 9 },
          { id: 'blast', name: 'Glowing Blast', repeat: 2 },
        ],
      }],
    })]);
    return open(library, { choices: { 'lamp:inv': chosen } });
  };
  const row = (name: string) => dialog().getByText(name).closest('.option')!;

  it('say why they are off', async () => {
    invocations(4);
    await openPicker(/^Invocations/);
    expect(row('Thirsting Blade').textContent).toContain('Needs Pact of the Blade');
    expect(row('Late Lamp').textContent).toContain('From level 9');
    await click(dialog().getByLabelText('Pact of the Blade'));
    expect(row('Thirsting Blade').textContent).toBe('Thirsting Blade');
  });

  it('of a higher level are out of the way, below the rest', async () => {
    invocations(4);
    await openPicker(/^Invocations/);
    const later = dialog().getByText(/^From a higher level/).closest('details')!;
    expect(later.open).toBe(false);
    expect(within(later).getAllByRole('checkbox', { hidden: true })).toHaveLength(1);
    expect(later.contains(row('Late Lamp'))).toBe(true);
    // What only needs another is not for later: he can pick that one now.
    expect(later.contains(row('Thirsting Blade'))).toBe(false);
    expect(row('Glowing Blast').compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('that he has are first when he comes back to swap one, and none moves while he picks', async () => {
    invocations(2, ['blast']);
    await openPicker(/^Invocations: 1 more/);
    const names = () => [...screen.getByRole('dialog').querySelectorAll('.option-text > span')].map((n) => n.textContent);
    const before = ['Glowing Blast', 'Pact of the Blade', 'Thirsting Blade', 'Late Lamp'];
    expect(names()).toEqual(before);
    await click(dialog().getByLabelText('Pact of the Blade'));
    expect(names()).toEqual(before);
  });

  it('have no such part when he can pick them all', async () => {
    open(lib([feature('Lamps', { choices: [{ id: 'lamps', label: 'Lamps', count: { 1: 1 }, kind: 'plain', options: [{ id: 'a', name: 'A', level: 2 }] }] })]));
    await openPicker(/^Lamps/);
    expect(dialog().queryByText(/^From a higher level/)).toBeNull();
  });

  it('keep their count in view beside Done, as spells do', async () => {
    invocations(2);
    await openPicker(/^Invocations/);
    const count = () => dialog().getByRole('button', { name: 'Done' }).parentElement!.querySelector('.picked-count')!;
    expect(count().textContent).toBe('0 of 2 chosen');
    expect(count().getAttribute('aria-live')).toBe('polite');
    await click(dialog().getByLabelText('Pact of the Blade'));
    await click(dialog().getByLabelText('Thirsting Blade'));
    expect(count().textContent).toBe('2 of 2 chosen. Take one back to swap it.');
    // Once is enough.
    expect(dialog().getAllByText(/Take one back/)).toHaveLength(1);
  });

  it('are counted when they can be picked more than once', async () => {
    const saved = invocations(4);
    await openPicker(/^Invocations/);
    const add = () => dialog().getByRole<HTMLButtonElement>('button', { name: 'Add 1 to Glowing Blast' });
    await click(add());
    await click(add());
    expect(saved().choices['lamp:inv']).toEqual(['blast', 'blast']);
    expect(add().disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Change/ }).textContent).toContain('Glowing Blast ×2');
    await click(dialog().getByRole('button', { name: 'Take 1 from Glowing Blast' }));
    expect(saved().choices['lamp:inv']).toEqual(['blast']);
  });
});

describe('a Warlock’s blasts', () => {
  const BLAST = 'warlock:eldritch-invocations';
  /** At level 2, with 2 cantrips and 3 invocations. */
  const warlock = (cantrips: string[], invocations: string[]) =>
    open(builtIn, { classId: 'warlock', speciesId: null, level: 2, choices: { 'warlock:cantrips': cantrips, [BLAST]: invocations } });
  const notes = () => dialog().getByText(/^Only cantrips from Pact Magic/).parentElement!.textContent;
  const add = () => dialog().getByRole<HTMLButtonElement>('button', { name: 'Add 1 to Agonizing Blast' });
  const text = () => add().closest('.option')!.textContent;
  const invocationPicker = async () => {
    await click(within(screen.getByRole('region', { name: 'Choices made' })).queryByRole('button', { name: /^Eldritch Invocations/ })
      ?? within(screen.getByRole('region', { name: /Holes in the record/ })).getByRole('button', { name: /^Eldritch Invocations/ }));
  };

  it('wait for his cantrips while he has some to choose', async () => {
    warlock(['mage-hand'], ['agonizing-blast']);
    await openPicker(/^Agonizing Blast cantrip/);
    expect(screen.getByRole('dialog').textContent).toContain('Choose the other spells first.');
  });

  it('say what to do when none of his cantrips fits', async () => {
    warlock(['mage-hand', 'prestidigitation'], ['agonizing-blast']);
    await openPicker(/^Agonizing Blast cantrip/);
    expect(screen.getByRole('dialog').textContent).toContain(
      'None of your cantrips fits. Swap one under Warlock cantrips, or take Agonizing Blast back.',
    );
  });

  it('say what to do when fewer fit than are asked for', async () => {
    warlock(['eldritch-blast', 'mage-hand'], ['agonizing-blast', 'agonizing-blast']);
    await openPicker(/^Agonizing Blast cantrip/);
    expect(boxes()).toHaveLength(1);
    expect(notes()).toContain('None of your other cantrips fits. Swap one under Warlock cantrips, or take Agonizing Blast back.');
  });

  it('say nothing of it when enough fit', async () => {
    warlock(['eldritch-blast', 'chill-touch'], ['agonizing-blast', 'agonizing-blast']);
    await openPicker(/^Agonizing Blast cantrip/);
    expect(notes()).not.toMatch(/None of|Choose the other/);
  });

  it('can be taken no more often than there are cantrips that fit, once all are chosen', async () => {
    const saved = warlock(['eldritch-blast', 'mage-hand'], []);
    await invocationPicker();
    expect(add().disabled).toBe(false);
    await click(add());
    expect(saved().choices[BLAST]).toEqual(['agonizing-blast']);
    expect(add().disabled).toBe(true);
    expect(text()).toContain('None of your other cantrips fits. Swap one under Warlock cantrips first.');
    // Those of the Tome may fit, so it waits for them.
    await click(dialog().getByLabelText(/^Pact of the Tome/));
    expect(add().disabled).toBe(false);
    expect(text()).not.toContain('None of');
  });

  it('can’t be taken when no cantrip fits, but can be taken back', async () => {
    warlock(['mage-hand', 'prestidigitation'], []);
    await invocationPicker();
    expect(add().disabled).toBe(true);
    expect(text()).toContain('None of your cantrips fits. Swap one under Warlock cantrips first.');
    cleanup();
    warlock(['mage-hand', 'prestidigitation'], ['agonizing-blast']);
    await invocationPicker();
    expect(dialog().getByRole<HTMLButtonElement>('button', { name: 'Take 1 from Agonizing Blast' }).disabled).toBe(false);
  });

  it('are not held back while a cantrip is still to choose', async () => {
    warlock(['eldritch-blast'], ['agonizing-blast']);
    await invocationPicker();
    expect(add().disabled).toBe(false);
  });
});

const features = () => within(screen.getByRole('region', { name: 'Features' }));

describe('spells to read before he has them', () => {
  const names = () => dialog().getAllByRole('button', { name: /^Read / }).map((b) => b.textContent);

  it('open from the feature that names them, and are not among his spells', async () => {
    open(lib([feature('Lamp Lore', { text: 'It names Wish.', spellsToRead: ['wish', 'gone-spell'] })]));
    expect(panelNow()).toBeNull();
    const lore = features().getByText('It names Wish.').closest('details')!;
    const buttons = within(lore).getAllByRole('button', { hidden: true });
    expect(buttons.map((b) => b.textContent)).toEqual(['Read Wish']);
    await click(buttons[0]!);
    expect(dialog().getByRole('heading').textContent).toBe('Wish');
    expect(dialog().getByText(/^Level 9 Conjuration/)).toBeDefined();
    await click(dialog().getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  const lands = (count: number): Choice => ({
    id: 'land', label: 'Land', count: { 1: count }, kind: 'plain', note: 'A land is a place.',
    options: [
      { id: 'dry', name: 'Dry', effects: [{ kind: 'spells', spells: { 1: ['blur'], 5: ['fireball', 'blur'] } }] },
      { id: 'wet', name: 'Wet', level: 9, repeat: 2, effects: [{ kind: 'spells', spells: { 1: ['web'] } }] },
      { id: 'bare', name: 'Bare', effects: [{ kind: 'halfProficiency' }] },
    ],
  });

  it.each([1, 3])('open from an option that gives them, which stays as it was, when he picks %i', async (count) => {
    const saved = open(lib([feature('Lands', { choices: [lands(count)] })]));
    await openPicker(/^Land/);
    expect(dialog().getAllByText('A land is a place.')).toHaveLength(1);
    const summaries = [...screen.getByRole('dialog').querySelectorAll('.option-spells > summary')];
    // Wet is out of reach for now, and can be read all the same.
    expect(summaries.map((s) => s.textContent)).toEqual(['Read its spells: Dry', 'Read its spells: Wet']);
    for (const s of summaries) s.parentElement!.setAttribute('open', '');
    expect(names()).toEqual(['Read Blur', 'Read Fireball', 'Read Web']);
    // By the level he gets them at, where there is more than one.
    const groups = dialog().getAllByRole('group').filter((g) => /^Level/.test(g.getAttribute('aria-label') ?? ''));
    expect(groups.map((g) => g.textContent)).toEqual(['Level 1Read Blur', 'Level 5Read Fireball']);
    await click(dialog().getByRole('button', { name: 'Read Fireball' }));
    expect(dialog().getByRole('heading').textContent).toBe('Fireball');
    await click(dialog().getByRole('button', { name: 'Close' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(saved().choices['lamp:land'] ?? []).toEqual([]);
  });

  it('open from a subclass, by what its features give', async () => {
    open(builtIn, { classId: 'cleric', speciesId: null });
    await openPicker(/^Cleric subclass/);
    const [summary, ...more] = screen.getByRole('dialog').querySelectorAll('summary');
    expect(more).toEqual([]);
    summary!.parentElement!.setAttribute('open', '');
    expect(names()).toHaveLength(10);
    expect(within(dialog().getByRole('group', { name: 'Level 7' })).getAllByRole('button').map((b) => b.textContent))
      .toEqual(['Read Aura of Life', 'Read Death Ward']);
  });

  it('a note on a choice of spells is in its picker too', async () => {
    open(caster(3, { note: 'Pick what glows.' }));
    await openPicker();
    expect(dialog().getAllByText('Pick what glows.')).toHaveLength(1);
  });
});

it('a tracker’s own note is under it, after what the rests do', () => {
  open(lib([feature('Oil', { tracker: { id: 'oil', name: 'Oil', mode: 'counter', max: 8, shortRest: 0, longRest: 1, note: 'No glow until 0.' } })]));
  expect(features().getByText('Long rest takes off 1. No glow until 0.')).toBeDefined();
});

describe('what a list of spells says it is', () => {
  const FROM_BOOK = 'These come from your spellbook. To see more here, put them in the book first.';
  const BOOK = 'Your spellbook holds the spells you know. You prepare some of them to cast.';
  const COPIED = "Spells you find on your adventures and copy in. They don't count towards the ones you get by level.";
  const AT_WILL = 'You can cast it without a slot, as often as you like.';
  const inBook = (more: object = {}) => ({ lists: { 1: ['wizard'] }, min: 1, max: 'slots' as const, among: 'book' as const, ...more });
  /** Opens one list of a Lamplighter with these in the book, and gives the paragraphs that are in it. */
  const paragraphs = async (id: string, more: Partial<Choice>, book: string[] = ['sleep', 'shield'], copies = true) => {
    const others = [
      spellChoice('book', 2, { book: true }),
      ...(copies ? [spellChoice('copied', 99, { book: true, optional: true })] : []),
    ];
    const choices = [...others.filter((c) => c.id !== id), spellChoice(id, 2, more)];
    open(lib([{ ...casting(), choices }]), { choices: { 'lamp:book': book } });
    await click(panel().getByRole('button', { name: new RegExp(`Lamplighter ${id}`) }));
    return [...screen.getByRole('dialog').querySelectorAll('.spell-options > p')].map((p) => p.textContent);
  };

  it.each<[string, Partial<Choice>, string[]]>([
    ['prepared', { spells: inBook() }, [FROM_BOOK]],
    ['signature', { spells: inBook(), always: true, free: { uses: 1, shortRest: 'all', longRest: 'all' } }, [FROM_BOOK]],
    ['mastery', { count: { 1: 1 }, spells: inBook(), always: true, free: 'atWill' }, [AT_WILL]],
    ['copied', { book: true, optional: true }, [COPIED]],
    ['ordinary', {}, []],
    ['noted', { spells: inBook(), note: 'Pick what glows.' }, ['Pick what glows.']],
  ])('%s', async (id, more, expected) => {
    expect(await paragraphs(id, more)).toEqual(expected);
  });

  it('several to cast at will are "them"', async () => {
    expect(await paragraphs('mastery', { free: 'atWill' })).toEqual(['You can cast them without a slot, as often as you like.']);
  });

  it('the book, which names the list for copied spells once it is full', async () => {
    expect(await paragraphs('book', { book: true }, ['sleep'])).toEqual([BOOK]);
    cleanup();
    expect(await paragraphs('book', { book: true })).toEqual([`${BOOK} Found another spell? Put it in “Lamplighter copied”.`]);
    cleanup();
    expect(await paragraphs('book', { book: true }, undefined, false)).toEqual([BOOK]);
  });

  it('a search with no result says that only the book is searched', async () => {
    await paragraphs('prepared', { spells: inBook() });
    await search('fireball');
    expect(dialog().getByText('No spell here has that in its name. Only spells in your spellbook show here.')).toBeDefined();
    cleanup();
    await paragraphs('ordinary', {});
    await search('no such spell');
    expect(dialog().getByText('No spell here has that in its name.')).toBeDefined();
  });

  it.each<[string, object, string]>([
    ['one level and a time', { min: 1, max: 1, time: 'Action' }, 'no level 1 spell that takes an action.'],
    ['one level', { min: 3, max: 3 }, 'no level 3 spell.'],
    ['a school', { min: 2, max: 4, schools: ['evocation'] }, 'no evocation spell of levels 2 to 4.'],
    ['a level or two', { min: 2, max: 2, schools: ['evocation', 'illusion'], ritual: true }, 'no level 2 evocation or illusion spell with the Ritual tag.'],
    ['any slot', { min: 2, time: 'Bonus Action' }, 'no spell of level 2 or higher that you have a slot for and that takes a Bonus Action.'],
  ])('a book with nothing that fits: %s', async (_, filter, words) => {
    // Both are level 1. One takes a Reaction, and the other 1 minute.
    expect(await paragraphs('mastery', { spells: inBook(filter), free: 'atWill' }, ['shield', 'alarm']))
      .toEqual([`Your spellbook has ${words} Swap one in, or copy one.`]);
  });

  it('says nothing of copying where the class has no list for it', async () => {
    expect(await paragraphs('mastery', { spells: inBook({ min: 3, max: 3 }) }, undefined, false))
      .toEqual(['Your spellbook has no level 3 spell. Swap one in.']);
  });

  it('an empty book has to be filled first', async () => {
    expect(await paragraphs('prepared', { spells: inBook() }, [])).toEqual(['Put some spells in the spellbook first.']);
  });
});
