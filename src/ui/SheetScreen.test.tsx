import { fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { library } from '../content';
import type { Feature, Species } from '../rules/types';
import { SheetScreen } from './SheetScreen';

const SCORES = { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 };
const ABILITIES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

/** Renders the screen with a host that keeps its changes, as the app does. */
function open(start: Partial<Character> = {}) {
  let current: Character = { ...newCharacter(), updatedAt: '2020-01-01T00:00:00.000Z', ...start };
  function Host() {
    const [character, setCharacter] = useState(current);
    current = character;
    return <SheetScreen character={character} onChange={setCharacter} />;
  }
  const { container } = render(<Host />);
  return { container, saved: () => current };
}

const input = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const type = (label: string | RegExp, value: string) =>
  fireEvent.input(input(label), { target: { value } });
const holes = () => within(screen.getByRole('region', { name: /Holes in the record/ }));
const picker = () => within(screen.getByRole('dialog'));
const ability = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const scores = () => ABILITIES.map((a) => input(`${a} score`).value);
const barbarian = (level = 1): Partial<Character> => ({ classId: 'barbarian', level, baseScores: SCORES });

test('class first: Rage appears and species stays a hole', async () => {
  const { saved } = open();
  await choose('Class', 'barbarian');
  expect(within(screen.getByRole('region', { name: 'Features' })).getByText('Rage')).toBeDefined();
  expect(holes().getByRole('button', { name: /Species/ })).toBeDefined();
  expect(saved().updatedAt > '2020-01-01T00:00:00.000Z').toBe(true);
});

test('species, class and background can each be cleared again', async () => {
  const { saved } = open({ speciesId: 'dwarf', classId: 'barbarian', backgroundId: 'soldier' });
  for (const label of ['Species', 'Class', 'Background']) await choose(label, '');
  expect(saved()).toMatchObject({ speciesId: null, classId: null, backgroundId: null });
});

test('the skills hole opens the six skills, with granted ones disabled', async () => {
  open({ classId: 'barbarian', backgroundId: 'soldier' });
  await fireEvent.click(holes().getByRole('button', { name: /Barbarian skills/ }));
  const boxes = picker().getAllByRole<HTMLInputElement>('checkbox');
  expect(boxes.map((b) => b.closest('label')!.textContent)).toEqual([
    'Animal Handling', 'AthleticsAlready have this', 'IntimidationAlready have this',
    'Nature', 'Perception', 'Survival',
  ]);
  expect(boxes.map((b) => b.disabled)).toEqual([false, true, true, false, false, false]);
});

test('the picker can be closed half finished, and the pick changed later', async () => {
  const { saved } = open({ classId: 'barbarian' });
  await fireEvent.click(holes().getByRole('button', { name: /Barbarian skills/ }));
  await fireEvent.click(picker().getByLabelText('Nature'));
  await fireEvent.click(picker().getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await fireEvent.click(holes().getByRole('button', { name: 'Barbarian skills: 1 more' }));

  await fireEvent.click(picker().getByLabelText('Survival'));
  expect(picker().getByLabelText<HTMLInputElement>('Perception').disabled).toBe(true);
  await fireEvent.click(picker().getByRole('button', { name: 'Done' }));
  expect(holes().queryByRole('button', { name: /Barbarian skills/ })).toBeNull();

  await fireEvent.click(button(/Barbarian skills.*Nature, Survival/));
  await fireEvent.click(picker().getByLabelText('Nature'));
  await fireEvent.click(picker().getByLabelText('Perception'));
  expect(saved().choices['barbarian:skills']).toEqual(['survival', 'perception']);
});

test('made choices are named with their short text; equipment is spelled out', () => {
  open({
    classId: 'barbarian',
    choices: { 'barbarian:weapon-mastery': ['greataxe', 'handaxe'], 'barbarian:equipment': ['a'] },
  });
  expect(button(/Weapon Mastery.*Handaxe \(Mastery: Vex\), Greataxe \(Mastery: Cleave\)/)).toBeDefined();
  expect(button(/starting equipment.*Explorer’s Pack/)).toBeDefined();
});

test('a single choice replaces, and can be cleared', async () => {
  const { saved } = open({ classId: 'barbarian' });
  await fireEvent.click(holes().getByRole('button', { name: /starting equipment/ }));
  await fireEvent.click(picker().getByLabelText(/Greataxe/));
  await fireEvent.click(picker().getByLabelText(/75 GP/));
  expect(saved().choices['barbarian:equipment']).toEqual(['b']);
  await fireEvent.click(picker().getByLabelText('Not chosen'));
  expect(saved().choices['barbarian:equipment']).toEqual([]);
});

test('editing a choice at a lower level keeps the picks the level hides', async () => {
  const key = 'barbarian:weapon-mastery';
  const { saved } = open({
    classId: 'barbarian', level: 4, choices: { [key]: ['greataxe', 'handaxe', 'maul'] },
  });
  await choose('Level', '3');
  await fireEvent.click(button(/Weapon Mastery.*Change/));
  await fireEvent.click(picker().getByLabelText(/Handaxe/));
  expect(saved().choices[key]).toEqual(['greataxe']); // the hidden pick does not step in
  await fireEvent.click(picker().getByLabelText(/Handaxe/));
  await fireEvent.click(picker().getByRole('button', { name: 'Done' }));
  expect(button(/Weapon Mastery.*Change/).textContent).not.toContain('Maul');
  await choose('Level', '4');
  expect(button(/Weapon Mastery.*Change/).textContent).toContain('Handaxe (Mastery: Vex), Greataxe (Mastery: Cleave), Maul (Mastery: Topple)');
});

test('a boost can go on Strength twice but not three times', async () => {
  const { saved } = open({ backgroundId: 'soldier', baseScores: SCORES });
  await fireEvent.click(holes().getByRole('button', { name: /Soldier ability scores/ }));
  const plus = (name: string) => picker().getByRole<HTMLButtonElement>('button', { name: `Add 1 to ${name}` });
  await fireEvent.click(plus('Strength'));
  await fireEvent.click(plus('Strength'));
  expect(plus('Strength').disabled).toBe(true);
  await fireEvent.click(plus('Constitution'));
  expect(plus('Dexterity').disabled).toBe(true);
  expect(ability('Strength').textContent).toContain('17');

  await fireEvent.click(picker().getByRole('button', { name: 'Take 1 from Strength' }));
  await fireEvent.click(plus('Dexterity'));
  expect([...saved().choices['soldier:ability-scores']].sort()).toEqual(['con', 'dex', 'str']);
});

test('the standard set fills blank scores, by class or in order', async () => {
  open();
  await fireEvent.click(button('Use standard set'));
  expect(scores()).toEqual(['15', '14', '13', '12', '10', '8']);
});

test('the standard set follows the class, and asks before replacing', async () => {
  open({ classId: 'barbarian' });
  await type('Wisdom score', '9');
  await fireEvent.click(button('Use standard set'));
  expect(picker().getByText("Replace the scores you've entered?")).toBeDefined();
  await fireEvent.click(picker().getByRole('button', { name: 'Keep mine' }));
  expect(scores()).toEqual(['', '', '', '', '9', '']);
  await fireEvent.click(button('Use standard set'));
  await fireEvent.click(picker().getByRole('button', { name: 'Replace' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(scores()).toEqual(['15', '13', '14', '10', '12', '8']);
});

test('blank and silly scores show a dash, never NaN or null', async () => {
  const { container, saved } = open({ classId: 'barbarian', speciesId: 'dwarf' });
  expect(ability('Strength').textContent).toContain('—');
  await type('Strength score', '99');
  expect(input('Strength score').value).toBe('99');
  expect(input('Strength score').getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText('Use a whole number from 1 to 20')).toBeDefined();
  expect(saved().baseScores.str).toBeNull();
  expect(holes().getByRole('button', { name: /Ability scores: 6 blank/ })).toBeDefined();
  expect(container.textContent).not.toMatch(/NaN|null|undefined/);

  await type('Strength score', '16');
  expect(ability('Strength').textContent).toContain('+3');
  expect(screen.queryByText('Use a whole number from 1 to 20')).toBeNull();
});

test('a name containing HTML is only text', () => {
  const name = '<img src=x onerror=alert(1)>';
  const { container } = open({ name });
  expect(input('Name').value).toBe(name);
  expect(input('Name').maxLength).toBe(100);
  expect(container.querySelector('img')).toBeNull();
});

test('Rage boxes toggle, and a long rest clears them and restores hit points', async () => {
  const { saved } = open(barbarian());
  const boxes = () => within(screen.getByRole('group', { name: 'Rages' })).getAllByRole<HTMLInputElement>('checkbox');
  const ticked = () => boxes().map((b) => b.checked);
  expect(ticked()).toEqual([false, false]);
  await fireEvent.click(boxes()[1]); // any box spends one use
  expect(ticked()).toEqual([true, false]);
  await fireEvent.click(boxes()[1]);
  expect(ticked()).toEqual([true, true]);
  await fireEvent.click(boxes()[1]);
  expect(ticked()).toEqual([true, false]);

  await fireEvent.click(button('Lose 1 hit point'));
  expect(input('Current hit points').value).toBe('13');
  await fireEvent.click(button('Long rest'));
  expect(ticked()).toEqual([false, false]);
  expect(input('Current hit points').value).toBe('14');
  expect(saved().currentHp).toBeNull();
});

test('a short rest gives one Rage back', async () => {
  const { saved } = open({ ...barbarian(), trackersUsed: { 'barbarian:rage': 2 } });
  await fireEvent.click(button('Short rest'));
  expect(saved().trackersUsed['barbarian:rage']).toBe(1);
});

test('more stored uses than boxes still draws only the boxes', () => {
  open({ ...barbarian(), trackersUsed: { 'barbarian:rage': 1_000_000 } });
  expect(within(screen.getByRole('group', { name: 'Rages' })).getAllByRole('checkbox')).toHaveLength(2);
});

test('hit points stay between 0 and the maximum', async () => {
  const { saved } = open(barbarian());
  expect(button('Regain 1 hit point').disabled).toBe(true);
  await type('Current hit points', '0');
  expect(saved().currentHp).toBe(0);
  expect(button('Lose 1 hit point').disabled).toBe(true);
  await fireEvent.blur(input('Current hit points'));
  await type('Current hit points', '15');
  expect(input('Current hit points').value).toBe('15');
  expect(input('Current hit points').getAttribute('aria-invalid')).toBe('true');
  expect(saved().currentHp).toBe(0);
  await fireEvent.blur(input('Current hit points'));
  expect(input('Current hit points').value).toBe('0');
  await type('Current hit points', '14');
  expect(saved().currentHp).toBeNull();
});

test.each([
  ['blank', ['1', '']],
  ['too high', ['', '1', '15']],
])('leaving the hit points box %s puts back the number from before', async (_, keystrokes) => {
  const { saved } = open({ ...barbarian(), currentHp: 13 });
  await fireEvent.focus(input('Current hit points'));
  for (const text of keystrokes) await type('Current hit points', text);
  await fireEvent.blur(input('Current hit points'));
  expect(input('Current hit points').value).toBe('13');
  expect(saved().currentHp).toBe(13);
});

test('leaving the hit points box with a good number keeps it', async () => {
  const { saved } = open({ ...barbarian(), currentHp: 13 });
  await fireEvent.focus(input('Current hit points'));
  for (const text of ['', '1', '12']) await type('Current hit points', text);
  await fireEvent.blur(input('Current hit points'));
  expect(saved().currentHp).toBe(12);
});

test('current hit points wait for a maximum', () => {
  open({ classId: 'barbarian' });
  expect(screen.queryByLabelText('Current hit points')).toBeNull();
});

test('levels run to the highest supported, and a higher one is left alone', async () => {
  const { saved } = open({ level: 7 });
  const level = screen.getByLabelText<HTMLSelectElement>('Level');
  expect(level.value).toBe('7');
  expect([...level.options].map((o) => o.value)).toEqual(['1', '2', '3', '4', '5', '7']);
  await choose('Class', 'barbarian');
  expect(saved().level).toBe(7);
  await choose('Level', '5');
  expect(saved().level).toBe(5);
  expect([...level.options].map((o) => o.value)).toEqual(['1', '2', '3', '4', '5']);
});

test('tapping a field hole moves to that field', async () => {
  open({ baseScores: { ...SCORES, con: null } });
  for (const [hole, label] of [
    ['Name', 'Name'], ['Species', 'Species'], ['Class', 'Class'], ['Background', 'Background'],
    ['Ability scores', 'Constitution score'],
  ]) {
    await fireEvent.click(holes().getByRole('button', { name: new RegExp(`^${hole}`) }));
    expect(document.activeElement).toBe(screen.getByLabelText(label));
  }
});

test('only one quip shows, and an empty list has its own', () => {
  const { container } = open();
  expect(container.querySelectorAll('.quip')).toHaveLength(1);
});

test('a finished record has no holes', () => {
  open({
    name: 'Thora', baseScores: SCORES,
    speciesId: 'dwarf', classId: 'barbarian', backgroundId: 'soldier',
    choices: {
      'common:languages': ['dwarvish', 'giant'],
      'barbarian:skills': ['nature', 'survival'],
      'barbarian:equipment': ['a'],
      'barbarian:weapon-mastery': ['greataxe', 'handaxe'],
      'soldier:ability-scores': ['str', 'str', 'con'],
      'soldier:gaming-set': ['dice'],
      'soldier:equipment': ['a'],
    },
  });
  expect(holes().getByText('No holes. I hardly know what to do with myself.')).toBeDefined();
  expect(holes().queryAllByRole('button')).toEqual([]);
});

test('worn armour changes AC, and is kept when the training goes', async () => {
  // No class yet, so nothing is ruled out. Then a class with no training at all.
  const { saved } = open({ baseScores: SCORES });
  await choose('Armour worn', 'hide');
  await fireEvent.click(input('Shield'));
  expect(saved()).toMatchObject({ armorId: 'hide', shield: true });
  expect(screen.getByRole('group', { name: 'Armour Class' }).textContent).toContain('15');

  const untrained = { ...library.classes[0], id: 'untrained', armor: [], shields: false };
  library.classes.push(untrained);
  try {
    await choose('Species', 'dwarf'); // draws the new class in the list
    await choose('Class', 'untrained');
    expect(saved()).toMatchObject({ classId: 'untrained', armorId: 'hide', shield: true });
    const worn = screen.getByLabelText<HTMLSelectElement>('Armour worn');
    expect([...worn.options].map((o) => o.textContent)).toEqual(['None', 'Hide Armor (not trained)']);
    expect(worn.value).toBe('hide');
    expect(input('Shield (not trained)').checked).toBe(true);
    expect(screen.getByRole('group', { name: 'Armour Class' }).textContent).toContain('13');

    await choose('Armour worn', '');
    await fireEvent.click(input('Shield (not trained)'));
    expect(saved()).toMatchObject({ armorId: null, shield: false });
    expect(screen.queryByLabelText(/Shield/)).toBeNull();
  } finally {
    library.classes.splice(library.classes.indexOf(untrained), 1);
  }
});

test('size and a Stealth penalty from worn armour are shown', async () => {
  open({ speciesId: 'dwarf', armorId: 'half-plate' });
  expect(screen.getByRole('group', { name: 'Speed' }).textContent).toContain('Size: Medium');
  expect(screen.getByLabelText('Armour worn').getAttribute('aria-describedby')).toBe('armor-note');
  expect(document.getElementById('armor-note')!.textContent).toBe('Disadvantage on Stealth');
  await choose('Armour worn', 'hide');
  expect(screen.queryByText('Disadvantage on Stealth')).toBeNull();
});

test('content this version does not know stays selected', () => {
  const { saved } = open({ speciesId: 'gnoll', armorId: 'plate' });
  expect(screen.getByLabelText<HTMLSelectElement>('Species').selectedOptions[0].textContent).toBe('Not in this version');
  expect(screen.getByLabelText<HTMLSelectElement>('Armour worn').selectedOptions[0].textContent).toBe('Not in this version');
  expect(saved().speciesId).toBe('gnoll');
});

const features = () => within(screen.getByRole('region', { name: 'Features' }));

/** Adds a species with this one trait to the library, until the test ends. */
function turnipfolk(trait: Partial<Feature>): Partial<Character> {
  const species: Species = {
    ...library.species[0], id: 'turnipfolk', name: 'Turnipfolk', choices: [],
    features: [{ id: 'trait', name: 'Deep Roots', level: 1, text: 'Roots.', ...trait }],
  };
  library.species.push(species);
  return { speciesId: 'turnipfolk', baseScores: SCORES };
}
afterEach(() => {
  library.species.splice(1);
});

test('a column’s value is beside its feature’s name', () => {
  open(barbarian());
  expect(features().getByText('Rage').closest('summary')!.textContent).toBe('Rage Rage Damage: +2');
  expect(features().getByText('Unarmored Defense').textContent).toBe('Unarmored Defense');
});

test('chosen options with text are under their feature', async () => {
  open({ ...barbarian(), choices: { 'barbarian:weapon-mastery': ['handaxe'], 'barbarian:equipment': ['b'] } });
  const mastery = features().getByText('Weapon Mastery').closest('details')!;
  expect(within(mastery).getByText('Handaxe.')).toBeDefined();
  expect(within(mastery).getByText('Mastery: Vex')).toBeDefined();
  expect(mastery.textContent).not.toContain('Greataxe.');
});

test('a counter goes up and down, takes a typed number, and is cleared by a rest', async () => {
  const { saved } = open(turnipfolk({
    tracker: { id: 'water', name: 'Water', mode: 'counter', max: null, shortRest: 0, longRest: 'all' },
  }));
  const stored = () => saved().trackersUsed['turnipfolk:water'];
  expect(features().queryByRole('checkbox')).toBeNull();
  expect(input('Water').value).toBe('0');
  expect(button('Take 1 from Water').disabled).toBe(true);
  await fireEvent.click(button('Add 1 to Water'));
  expect(stored()).toBe(1);
  await type('Water', '250');
  expect(stored()).toBe(250);
  await fireEvent.click(button('Take 1 from Water'));
  expect(input('Water').value).toBe('249');
  expect(features().getByText('Long rest sets it to 0.')).toBeDefined();
  await type('Water', '99999999999999999999');
  expect(features().getByText('Use a whole number from 0 to 999999')).toBeDefined();
  expect(stored()).toBe(249);
  await fireEvent.blur(input('Water'));
  await fireEvent.click(button('Long rest'));
  expect(input('Water').value).toBe('0');
});

test('a counter past its limit is left alone, and can only go down', async () => {
  const { saved } = open({
    ...turnipfolk({
      tracker: { id: 'water', name: 'Water', mode: 'counter', max: 5, shortRest: 0, longRest: 0 },
    }),
    trackersUsed: { 'turnipfolk:water': 9 },
  });
  expect(input('Water').value).toBe('9');
  expect(input('Water').getAttribute('aria-invalid')).toBe('false');
  expect(input('Water').closest('.uses')!.textContent).toContain('of 5');
  expect(button('Add 1 to Water').disabled).toBe(true);
  await fireEvent.click(button('Take 1 from Water'));
  expect(saved().trackersUsed['turnipfolk:water']).toBe(8);
});

test.each([[12, 12], [13, 0]])('a tracker with %i uses has %i boxes', async (max, boxes) => {
  const { saved } = open(turnipfolk({
    tracker: { id: 'seeds', name: 'Seeds', max, shortRest: 1, longRest: 'all' },
  }));
  expect(features().queryAllByRole('checkbox')).toHaveLength(boxes);
  if (boxes > 0) return;
  expect(input('Seeds used').closest('.uses')!.textContent).toContain('of 13');
  await type('Seeds used', '13');
  expect(button('Add 1 to Seeds used').disabled).toBe(true);
  await fireEvent.click(button('Short rest'));
  expect(saved().trackersUsed['turnipfolk:seeds']).toBe(12);
});

test('uses that follow a missing score can still be counted', async () => {
  const { container, saved } = open({
    ...turnipfolk({
      tracker: { id: 'seeds', name: 'Seeds', max: { ability: 'cha', min: 1 }, shortRest: 0, longRest: 'all' },
    }),
    baseScores: { ...SCORES, cha: null },
  });
  expect(input('Seeds used').closest('.uses')!.textContent).toContain('of —');
  await fireEvent.click(button('Add 1 to Seeds used'));
  expect(saved().trackersUsed['turnipfolk:seeds']).toBe(1);
  expect(container.textContent).not.toMatch(/NaN|null|undefined/);
});

test('armour a species is trained in is offered to its class', () => {
  const start = turnipfolk({ effects: [{ kind: 'training', training: { armor: ['light'], shields: true } }] });
  const untrained = { ...library.classes[0], id: 'untrained', armor: [], shields: false };
  library.classes.push(untrained);
  try {
    open({ ...start, classId: 'untrained' });
    const worn = screen.getByLabelText<HTMLSelectElement>('Armour worn');
    expect([...worn.options].map((o) => o.textContent)).toEqual([
      'None', 'Padded Armor', 'Leather Armor', 'Studded Leather Armor',
    ]);
    expect(input('Shield')).toBeDefined();
  } finally {
    library.classes.splice(library.classes.indexOf(untrained), 1);
  }
});
