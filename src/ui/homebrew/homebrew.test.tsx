// The screens in the whole app: making homebrew, using it on a character, and deleting it.
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../../character/model';
import { builtIn } from '../../content';
import { newHomebrew, parseHomebrew, type Homebrew } from '../../homebrew/model';
import type { Background, Species } from '../../rules/types';
import * as db from '../../storage/db';
import { App } from '../App';
import * as download from '../download';
import { reset } from '../unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  const { characters, homebrew } = await db.loadAll();
  for (const { id } of characters) await db.remove(id);
  for (const { id } of homebrew) await db.removeHomebrew(id);
});
afterEach(() => void vi.restoreAllMocks());

const blank = newHomebrew('species');
const TURNIPFOLK: Homebrew = {
  ...blank,
  kind: 'species',
  updatedAt: '2026-01-01T00:00:00.000Z',
  item: {
    ...(blank.item as Species),
    name: 'Turnipfolk',
    creatureType: 'Plant',
    speed: 25,
    features: [
      {
        id: 'rooted', name: 'Rooted', level: 1, text: 'You stay put.',
        tracker: { id: 'uses', name: '', mode: 'uses', max: 2, shortRest: 0, longRest: 'all' },
      },
      {
        id: 'kind', name: 'Kind of turnip', level: 1, text: '',
        choices: [{
          id: 'kind', label: '', count: { 1: 1 }, kind: 'plain',
          options: [{ id: 'swede', name: 'Swede', text: '' }, { id: 'white', name: 'White', text: '' }],
        }],
      },
    ],
  },
};
const bram: Character = {
  ...newCharacter(),
  name: 'Bram',
  speciesId: TURNIPFOLK.id,
  choices: { [`${TURNIPFOLK.id}:kind`]: ['swede'] },
  trackersUsed: { [`${TURNIPFOLK.id}:uses`]: 1 },
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string, within_: { getByLabelText: typeof screen.getByLabelText } = screen) =>
  fireEvent.input(within_.getByLabelText(label), { target: { value } });
const dialog = () => within(screen.getByRole('dialog'));
const entry = (name: string) => within(screen.getByRole('listitem', { name }));
const stored = async (id?: string) => (await db.loadAll()).homebrew.find((h) => !id || h.id === id);
const elsewhere = async (h: Homebrew | null) => {
  const raw = await openDB('pathazar');
  if (h) await raw.put('homebrew', h);
  else await raw.delete('homebrew', TURNIPFOLK.id);
  raw.close();
};
const comeBack = () => void window.dispatchEvent(new Event('focus'));

async function goTo(hash: string, heading: string | RegExp) {
  location.hash = hash;
  await screen.findByRole('heading', { name: heading });
}
async function start(hash: string, heading: string | RegExp) {
  location.hash = hash;
  render(<App />);
  await screen.findByRole('heading', { name: heading });
}
async function withTurnipfolk(...characters: Character[]) {
  await db.saveHomebrew(TURNIPFOLK);
  await db.saveMany(characters);
}

test('from the roll: a new species is opened, filled in and saved', async () => {
  await start('#/', 'The roll');
  expect(screen.getByRole('link', { name: 'Homebrew' }).getAttribute('href')).toBe('#/homebrew');
  await goTo('#/homebrew', 'Homebrew');
  await tap('Start with a blank form');
  await screen.findByRole('heading', { name: 'Species: Unnamed species' });

  await type('Name', 'Turnipfolk');
  expect(screen.getByRole('heading', { name: 'Species: Turnipfolk' })).toBeDefined();
  await type('Description', 'Mostly underground.');
  await type('Creature type', 'Plant');
  await fireEvent.change(screen.getByLabelText('Size'), { target: { value: 'Small' } });
  await type('Speed in feet', '25');
  await tap('Add a trait');
  expect(document.activeElement).toBe(within(screen.getByRole('group', { name: 'Not named yet' })).getByLabelText('Name'));
  await type('Name', 'Rooted', within(screen.getByRole('group', { name: 'Not named yet' })));

  // Leaving at once loses nothing.
  await goTo('#/homebrew', 'Homebrew');
  await screen.findByRole('listitem', { name: 'Turnipfolk' });
  await waitFor(async () => expect((await stored())?.item.name).toBe('Turnipfolk'));
  const h = (await stored())!;
  expect(h.item).toEqual({
    id: h.id, name: 'Turnipfolk', edition: '5.5e', source: 'homebrew', description: 'Mostly underground.',
    creatureType: 'Plant', size: 'Small', speed: 25, choices: [],
    features: [{ id: expect.stringMatching(/^[0-9a-f-]{36}$/), name: 'Rooted', level: 1, text: '' }],
  });
});

test('each kind says in a line what it is', async () => {
  await start('#/homebrew', 'Homebrew');
  const lines = ['Species', 'Backgrounds', 'Classes', 'Subclasses'].map((name) => screen.getByRole('region', { name }).querySelector('.note')!.textContent);
  expect(lines).toEqual([
    'What you are, like an Elf or a Dwarf.',
    'What you did before, like a Soldier.',
    'What you do, like a Wizard or a Rogue.',
    'Your own kind of a class, like a Thief is a kind of Rogue.',
  ]);
});

test('a background', async () => {
  await start('#/homebrew', 'Homebrew');
  await tap('Start with a blank form (background)');
  await screen.findByRole('heading', { name: 'Background: Unnamed background' });
  await type('Name', 'Toll Keeper');
  const abilities = within(screen.getByRole('group', { name: 'Ability scores' }));
  for (const name of ['Charisma', 'Strength', 'Wisdom']) await fireEvent.click(abilities.getByLabelText(name));
  // No more than three, but any can be taken back.
  expect(abilities.getByLabelText<HTMLInputElement>('Dexterity').disabled).toBe(true);
  expect(abilities.getByLabelText<HTMLInputElement>('Wisdom').disabled).toBe(false);
  const skills = within(screen.getByRole('group', { name: 'Skills' }));
  for (const name of ['Perception', 'Insight']) await fireEvent.click(skills.getByLabelText(name));
  expect(skills.getByLabelText<HTMLInputElement>('Arcana').disabled).toBe(true);
  await type('Tool', 'Abacus');
  await tap('Add a choice of equipment');
  await type('Choice A', 'A gate, 10 GP');
  await tap('Add a choice of equipment');
  await type('Choice B', '50 GP');
  await tap('Add a choice of equipment');
  await tap('Remove: Choice C');
  await tap('Add a feat');
  await type('Name', 'Exact Change', within(screen.getByRole('group', { name: 'Not named yet' })));

  await waitFor(async () => expect((await stored())?.item.features).toHaveLength(1));
  const h = (await stored())!;
  const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
  expect(h.item).toEqual({
    id: h.id, name: 'Toll Keeper', edition: '5.5e', source: 'homebrew',
    skills: ['insight', 'perception'], tools: ['Abacus'],
    features: [{ id, name: 'Exact Change', level: 1, text: '' }],
    choices: [
      {
        id, label: '', count: { 1: 3 }, maxEach: 2, kind: 'abilityBoost',
        options: [{ id: 'str', name: 'Strength' }, { id: 'wis', name: 'Wisdom' }, { id: 'cha', name: 'Charisma' }],
      },
      {
        id, label: '', count: { 1: 1 }, kind: 'equipment',
        options: [{ id, name: 'A', text: 'A gate, 10 GP' }, { id, name: 'B', text: '50 GP' }],
      },
    ],
  } satisfies Omit<Background, 'id'> & { id: string });

  await db.save({ ...bram, speciesId: null, backgroundId: h.id });
  await goTo(`#/c/${bram.id}`, /Bram/);
  const holes = within(screen.getByRole('region', { name: /Holes in the record/ }));
  expect(holes.getByRole('button', { name: 'Toll Keeper ability scores: choose 3' })).toBeDefined();
  await fireEvent.click(holes.getByRole('button', { name: 'Toll Keeper starting equipment' }));
  await fireEvent.click(dialog().getByLabelText(/^A.*A gate, 10 GP$/));
});

test('a copy of an included or homebrew one is opened, and the original is left alone', async () => {
  await db.saveHomebrew(TURNIPFOLK);
  await start('#/homebrew', 'Homebrew');
  await tap('Copy one to change (background)');
  await fireEvent.click(within(dialog().getByRole('region', { name: 'Included' })).getByRole('button', { name: 'Soldier' }));
  await screen.findByRole('heading', { name: 'Background: Soldier (copy)' });
  expect(screen.getByLabelText<HTMLTextAreaElement>('Choice B').value).toBe('50 GP');
  expect(screen.getByRole('group', { name: 'A pick from a list' })).toBeDefined(); // the Gaming Set

  await goTo('#/homebrew', 'Homebrew');
  await tap('Copy one to change (species)');
  await fireEvent.click(within(dialog().getByRole('region', { name: 'Homebrew' })).getByRole('button', { name: 'Turnipfolk' }));
  await screen.findByRole('heading', { name: 'Species: Turnipfolk (copy)' });
  await waitFor(async () => expect((await db.loadAll()).homebrew).toHaveLength(3));
  expect(await stored(TURNIPFOLK.id)).toEqual(TURNIPFOLK);
});

test('a copied species that can be of two sizes still shows that pick', async () => {
  await start('#/homebrew', 'Homebrew');
  await tap('Copy one to change (species)');
  await fireEvent.click(dialog().getByRole('button', { name: 'Tiefling' }));
  await screen.findByRole('heading', { name: 'Species: Tiefling (copy)' });
  const about = within(screen.getByRole('region', { name: 'About the species' }));
  expect(about.getAllByLabelText<HTMLInputElement>('What is being picked').map((field) => field.value)).toEqual([
    'Size', 'Fiendish Legacy spellcasting ability',
  ]);
});

test('traits can be put in order, and the focus stays with the one that moves', async () => {
  await withTurnipfolk();
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await tap('Move down: Rooted');
  expect(screen.getAllByRole('group').filter((g) => g.classList.contains('feature-editor')).map((g) => g.getAttribute('aria-label')))
    .toEqual(['Kind of turnip', 'Rooted']);
  expect(document.activeElement).toBe(button('Move up: Rooted'));
  expect((button('Move down: Rooted') as HTMLButtonElement).disabled).toBe(true);
  await waitFor(async () => expect((await stored())!.item.features.map((f) => f.id)).toEqual(['kind', 'rooted']));
});

test('removing a trait asks first if there is something in it', async () => {
  await withTurnipfolk();
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await tap('Remove: Rooted');
  expect(dialog().getByRole('heading').textContent).toBe('Remove “Rooted”?');
  await fireEvent.click(dialog().getByRole('button', { name: 'Remove' }));
  expect(screen.queryByRole('group', { name: 'Rooted' })).toBeNull();
  expect(document.activeElement).toBe(button('Add a trait'));
  await tap('Add a trait');
  await tap('Remove: Not named yet');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('group', { name: 'Not named yet' })).toBeNull();
});

test('a trait can be renamed, and characters keep their ticks and picks', async () => {
  await withTurnipfolk(bram);
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await type('Name', 'Deep Roots', within(screen.getByRole('group', { name: 'Rooted' })));
  const [name] = within(screen.getByRole('group', { name: 'Kind of turnip' })).getAllByLabelText('Name');
  await fireEvent.input(name!, { target: { value: 'Variety' } });
  await goTo(`#/c/${bram.id}`, /Bram/);
  const uses = within(screen.getByRole('group', { name: 'Deep Roots' }));
  expect(uses.getAllByRole<HTMLInputElement>('checkbox').map((b) => b.checked)).toEqual([true, false]);
  expect(button(/^Variety Swede/)).toBeDefined();
});

test('removing an option that a character picked leaves a hole', async () => {
  await withTurnipfolk(bram);
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await tap('Remove: Swede');
  await fireEvent.click(dialog().getByRole('button', { name: 'Remove' }));
  await goTo(`#/c/${bram.id}`, /Bram/);
  const holes = within(screen.getByRole('region', { name: /Holes in the record/ }));
  expect(holes.getByRole('button', { name: 'Kind of turnip' })).toBeDefined();
});

test('the pickers group what is included and homebrew, beside a way to make more', async () => {
  await withTurnipfolk(bram);
  await start(`#/c/${bram.id}`, /Bram/);
  const groups = [...screen.getByLabelText('Species').querySelectorAll('optgroup')].map((g) => [g.label, g.textContent]);
  // The included ones are shown run together, as the group's text.
  const included = builtIn.species.map((s) => s.name).join('');
  expect(groups).toEqual([['Included', included], ['Homebrew', 'Turnipfolk']]);
  expect([...screen.getByLabelText('Class').querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Included']);
  expect(screen.getByRole('link', { name: 'Make your own species' }).getAttribute('href')).toBe('#/homebrew');
  expect(screen.getByRole('link', { name: 'Make your own background' }).getAttribute('href')).toBe('#/homebrew');
});

const END = "This can't be undone unless you have a backup.";
test.each([
  [[], `Delete Turnipfolk? ${END}`],
  [['Bram'], `Delete Turnipfolk? 1 character uses it: Bram. They will keep their other choices. ${END}`],
  [['Bram', 'Ivy'], `Delete Turnipfolk? 2 characters use it: Bram, Ivy. They will keep their other choices. ${END}`],
])('deleting says who uses it: %j', async (names, question) => {
  const users = names.map((name, i) => ({
    ...bram, id: `c${i}`, name, updatedAt: `2026-01-0${9 - i}T00:00:00.000Z`,
  }));
  await withTurnipfolk(...users, { ...newCharacter(), name: 'Other' });
  await start('#/homebrew', 'Homebrew');
  await fireEvent.click(entry('Turnipfolk').getByRole('button', { name: 'Delete' }));
  await screen.findByRole('dialog');
  expect(dialog().getByRole('heading').textContent).toBe(question);
  await fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }));
  expect(await stored()).toEqual(TURNIPFOLK);
});

test('a character survives the deletion, and says what is missing', async () => {
  await withTurnipfolk(bram);
  await start('#/homebrew', 'Homebrew');
  await fireEvent.click(entry('Turnipfolk').getByRole('button', { name: 'Delete' }));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Turnipfolk' })).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(button('Show me how')));
  expect(await stored()).toBeUndefined();
  await goTo(`#/c/${bram.id}`, /Bram/);
  expect(screen.getByLabelText<HTMLSelectElement>('Species').selectedOptions[0]!.textContent).toBe('Not in the register any more');
  expect((await db.loadAll()).characters[0]).toMatchObject({ choices: { ...bram.choices }, trackersUsed: { ...bram.trackersUsed } });
});

test('a copy to keep can be posted from the list and from the form, and says what is wrong with it', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await withTurnipfolk();
  await start('#/homebrew', 'Homebrew');
  await fireEvent.click(entry('Turnipfolk').getByRole('button', { name: 'Post a copy (backup)' }));
  await waitFor(() => expect(sent.mock.lastCall![1]).toContain('Turnipfolk'));
  expect(screen.queryByRole('alert')).toBeNull();

  await goTo(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await type('Speed in feet', '35');
  await tap('Post a copy (backup)');
  expect(sent.mock.lastCall![1]).toContain('"speed": 35');

  await goTo('#/homebrew', 'Homebrew');
  await screen.findByRole('listitem', { name: 'Turnipfolk' });
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  await fireEvent.click(entry('Turnipfolk').getByRole('button', { name: 'Post a copy (backup)' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Your homebrew couldn't be read just now\./);
});

test('says plainly when homebrew cannot be saved, and keeps it for another try', async () => {
  await withTurnipfolk();
  const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await type('Speed in feet', '35');
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved\./);
  save.mockRestore();
  await type('Speed in feet', '40');
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect((await stored())!.item).toMatchObject({ speed: 40 });
});

test('the form shows what another window saved, and what it deleted', async () => {
  await withTurnipfolk();
  await start(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await type('Speed in feet', '2x');
  await elsewhere({ ...TURNIPFOLK, item: { ...TURNIPFOLK.item, name: 'Swedefolk' }, updatedAt: '2099-01-01T00:00:00.000Z' } as Homebrew);
  comeBack();
  // What was half typed in the old version is gone with it.
  await screen.findByRole('heading', { name: 'Species: Swedefolk' });
  expect(screen.getByLabelText<HTMLInputElement>('Speed in feet').value).toBe('25');
  await elsewhere(null);
  comeBack();
  await screen.findByRole('heading', { name: "That homebrew isn't here." });

  // Put back from a backup, it can be changed and saved again.
  await elsewhere(TURNIPFOLK);
  await goTo('#/homebrew', 'Homebrew');
  await goTo(`#/h/${TURNIPFOLK.id}`, 'Species: Turnipfolk');
  await type('Speed in feet', '45');
  await waitFor(async () => expect((await stored())!.item).toMatchObject({ speed: 45 }));
});

test('homebrew that cannot be read is not called missing', async () => {
  await elsewhere({ ...TURNIPFOLK, schemaVersion: 4 } as unknown as Homebrew);
  location.hash = `#/h/${TURNIPFOLK.id}`;
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe("Your homebrew couldn't be opened. Nothing has been deleted.");
  await goTo('#/homebrew', 'Homebrew');
  expect(screen.getByText(/^1 homebrew item couldn't be opened\./)).toBeDefined();
  await elsewhere(null);
});

test('a copied species and background can be opened and changed without a save being refused', async () => {
  await start('#/homebrew', 'Homebrew');
  for (const [kind, name] of [['species', 'Dwarf'], ['background', 'Soldier']]) {
    await goTo('#/homebrew', 'Homebrew');
    await tap(`Copy one to change (${kind})`);
    await fireEvent.click(dialog().getByRole('button', { name }));
    await screen.findByRole('heading', { name: new RegExp(`${name} \\(copy\\)`) });
    await fireEvent.input(screen.getAllByLabelText('Name')[0]!, { target: { value: 'z'.repeat(500) } });
    await waitFor(async () => expect((await db.loadAll()).homebrew.some((h) => h.kind === kind && h.item.name === 'z'.repeat(200))).toBe(true));
    expect(screen.queryByRole('alert')).toBeNull();
  }
  for (const h of (await db.loadAll()).homebrew) expect(parseHomebrew(h).ok).toBe(true);
});
