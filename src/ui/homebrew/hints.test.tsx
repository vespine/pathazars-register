// The hints on the four forms, and the switch that this device remembers.
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeBackup } from '../../character/backup';
import { builtIn } from '../../content';
import { HINTS, type HomebrewHintId } from '../../homebrew/hints';
import { copyOf, newHomebrew, type Homebrew, type HomebrewKind } from '../../homebrew/model';
import * as db from '../../storage/db';
import { App } from '../App';
import { resetHints } from '../hintsSetting';
import { reset } from '../unsaved';

/** As a reload would, for what is only in memory. */
const reload = () => {
  cleanup();
  reset();
  resetHints();
};
beforeEach(async () => {
  reload();
  location.hash = '';
  await db.loadAll();
  const raw = await openDB('pathazar');
  await Promise.all([raw.clear('homebrew'), raw.clear('meta')]);
  raw.close();
});
afterEach(() => void vi.restoreAllMocks());

async function open(h: Homebrew) {
  await db.saveHomebrew(h);
  location.hash = `#/h/${h.id}`;
  render(<App />);
  await screen.findByRole('heading', { name: /^(Species|Background|Class|Subclass): / });
}
const blank = (kind: HomebrewKind) => newHomebrew(kind);
const hintSwitch = () => screen.getByRole('button', { name: /^Hints: / });
const isOn = () => [hintSwitch().textContent, hintSwitch().getAttribute('aria-pressed')];
const shown = () => [...document.querySelectorAll('.form-hint')];
const button = (name: string | RegExp) => screen.getByRole('button', { name });

const PARTS: Record<HomebrewKind, HomebrewHintId[]> = {
  species: ['creatureType', 'size', 'speed', 'traits'],
  background: ['abilityScores', 'backgroundSkills', 'tool', 'feat', 'equipment'],
  class: ['hitDie', 'saves', 'weapons', 'armor', 'tool', 'classSkills', 'equipment', 'suggestedScores', 'levels'],
  subclass: ['parentClass', 'subclass'],
};

test.each(Object.entries(PARTS) as [HomebrewKind, HomebrewHintId[]][])('every part of a blank %s has a hint, in order, and the switch comes first', async (kind, ids) => {
  await open(blank(kind));
  expect(shown().map((h) => h.querySelector('span')!.textContent)).toEqual(ids.map((id) => HINTS[id].text));
  expect(document.querySelector('.form button')).toBe(hintSwitch());
  expect(isOn()).toEqual(['Hints: on', 'true']);
});

test('a hint names two real examples, and opens all of them in full', async () => {
  await open(blank('species'));
  const traits = shown().at(-1)!;
  expect(traits.textContent).toContain(
    'The included species have 3 to 5. A Dwarf has Dwarven Toughness (more Hit Points). A Halfling has Luck (rerolls a 1).',
  );
  expect(shown()[1]!.textContent).toContain('Most are Medium. Dwarf (Medium). Halfling (Small).');
  await fireEvent.click(button('See examples: Traits'));
  const dialog = within(screen.getByRole('dialog', { name: 'Examples: Traits' }));
  expect(dialog.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Dwarven Toughness', 'Luck', 'Breath Weapon']);
  const luck = builtIn.species.find((s) => s.id === 'halfling')!.features.find((f) => f.id === 'luck')!;
  expect(dialog.getByText(luck.text)).toBeDefined();
  expect(dialog.getByText(/^Halfling/)).toBeDefined();
  await fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a copied species that has something to pick gets a hint for it', async () => {
  await open(copyOf('species', builtIn.species.find((s) => s.id === 'human')!));
  expect(shown().map((h) => h.querySelector('span')!.textContent)).toContain(HINTS.speciesChoices.text);
});

test('every example opens with something to read', async () => {
  for (const kind of Object.keys(PARTS) as HomebrewKind[]) {
    await open(blank(kind));
    for (const see of screen.getAllByRole('button', { name: /^See examples/ })) {
      await fireEvent.click(see);
      const items = [...screen.getByRole('dialog').querySelectorAll('.example')];
      expect(items.length).toBeGreaterThanOrEqual(2);
      for (const item of items) {
        expect(item.querySelector('.example-text')!.textContent!.length).toBeGreaterThan(20);
        expect(item.textContent).not.toMatch(/undefined|null|NaN|\[object/);
      }
      await fireEvent.click(button('Close'));
    }
    cleanup();
  }
});

test('things to add have an example with hints on, and only their one line with hints off', async () => {
  await open(blank('species'));
  await fireEvent.click(button('Add a trait'));
  await fireEvent.click(button('Add to this...'));
  const says = () => button('A number bonus').querySelector('small')!.textContent;
  expect(says()).toBe('It changes a number on the sheet. A Dwarf has more Hit Points.');
  await fireEvent.click(button('See examples: Things to add'));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
    'Limited uses', 'A counter', 'A number bonus', 'Training', 'A pick from a list', 'Something that grows with level',
  ]);
  expect(dialog.getByRole('heading', { name: 'Greater Divine Intervention' })).toBeDefined();
  // With so many, the long ones are folded.
  expect(dialog.getAllByText(/^Read more/).length).toBeGreaterThan(5);
  expect(dialog.getAllByText(/^You are descended from Giants\./)[0]!.textContent).not.toContain('Fire’s Burn');
  await fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  await fireEvent.click(hintSwitch());
  expect(says()).toBe('It changes a number on the sheet.');
  expect(screen.queryByRole('button', { name: /^See examples/ })).toBeNull();
});

test('turning them off keeps what is half typed, what is open and the focus', async () => {
  await open(blank('species'));
  await fireEvent.click(button('Add a trait'));
  await fireEvent.click(button('Add to this...'));
  const speed = screen.getByLabelText<HTMLInputElement>('Speed in feet');
  const field = screen.getAllByLabelText('Name')[1];
  await fireEvent.input(speed, { target: { value: '2x' } });
  hintSwitch().focus();
  await fireEvent.click(hintSwitch());
  expect(isOn()).toEqual(['Hints: off', 'false']);
  expect(shown()).toEqual([]);
  expect(document.activeElement).toBe(hintSwitch());
  expect(screen.getByLabelText('Speed in feet')).toBe(speed);
  expect(speed.value).toBe('2x');
  expect(screen.getAllByLabelText('Name')[1]).toBe(field);
  expect(button('Add to this...').getAttribute('aria-expanded')).toBe('true');
  await fireEvent.click(hintSwitch());
  expect(shown()).toHaveLength(PARTS.species.length);
  expect(speed.value).toBe('2x');
});

test('off is remembered on the other forms and after a reload', async () => {
  await open(blank('species'));
  await fireEvent.click(hintSwitch());
  await waitFor(async () => expect(await db.readHintsOff()).toBe(true));
  cleanup();
  await open(blank('background'));
  expect(isOn()).toEqual(['Hints: off', 'false']);
  reload();
  await open(blank('class'));
  expect(isOn()).toEqual(['Hints: off', 'false']);
  expect(shown()).toEqual([]);
});

test('a form waits for the setting, so that hints never show and then go', async () => {
  let answer!: (off: boolean) => void;
  vi.spyOn(db, 'readHintsOff').mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const opened = open(blank('class'));
  await new Promise((r) => setTimeout(r, 100));
  expect(document.querySelector('.form')).toBeNull();
  answer(true);
  await opened;
  expect(isOn()).toEqual(['Hints: off', 'false']);
});

test('hints are on if the setting can’t be read, and can still be turned off', async () => {
  vi.spyOn(db, 'readHintsOff').mockRejectedValue(new Error('broken'));
  vi.spyOn(db, 'writeHintsOff').mockRejectedValue(new Error('broken'));
  await open(blank('background'));
  expect(isOn()).toEqual(['Hints: on', 'true']);
  await fireEvent.click(hintSwitch());
  expect(isOn()).toEqual(['Hints: off', 'false']);
});

test('anything odd in the store counts as on', async () => {
  const raw = await openDB('pathazar');
  await raw.put('meta', 'yes', 'hintsOff');
  raw.close();
  expect(await db.readHintsOff()).toBe(false);
});

test('the setting isn’t in a backup, and doesn’t disturb what else is remembered', async () => {
  const h = blank('species');
  await db.saveHomebrew(h);
  await db.writeMeta({ lastFullBackup: '2026-01-01T00:00:00.000Z' });
  await db.writeHintsOff(true);
  expect((await db.readMeta()).lastFullBackup).toBe('2026-01-01T00:00:00.000Z');
  const { characters, homebrew } = await db.loadAll();
  expect(makeBackup({ characters, homebrew, monsters: [], pictures: new Map() }, new Date(), 'all').text).not.toMatch(/hints/i);
});

test('how many traits are usual is said once, with hints on or off', async () => {
  await open(blank('species'));
  const traits = () => screen.getByRole('region', { name: 'Traits' }).textContent;
  expect(traits()).toContain('The included species have 3 to 5.');
  expect(traits()).not.toContain('Most species have a few.');
  await fireEvent.click(hintSwitch());
  expect(traits()).toContain('What makes them special. Most species have a few.');
  expect(traits()).not.toContain('3 to 5');
});
