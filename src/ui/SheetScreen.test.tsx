import { fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { buildLibrary, builtIn } from '../content';
import { byId } from '../content/testHelpers';
import { copyOf } from '../homebrew/model';
import { missingFrom } from '../homebrew/uses';
import type { ClassDef, Feature, Library, Species, Subclass } from '../rules/types';
import type { Loaded } from '../storage/db';
import { resetHomebrew, takeIn } from './heldHomebrew';
import { LibraryContext } from './LibraryContext';
import { SheetScreen } from './SheetScreen';

const SCORES = { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 };
const ABILITIES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

/** Renders the screen with a host that keeps its changes, as the app does. */
function open(start: Partial<Character> = {}, library: Library = builtIn) {
  let current: Character = { ...newCharacter(), updatedAt: '2020-01-01T00:00:00.000Z', ...start };
  function Host() {
    const [character, setCharacter] = useState(current);
    current = character;
    return (
      <LibraryContext.Provider value={library}>
        <SheetScreen character={character} onChange={setCharacter} />
      </LibraryContext.Provider>
    );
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

test('“Not chosen” also forgets a pick that is gone, which a backup would warn about', async () => {
  const key = 'barbarian:subclass';
  const { saved } = open({ classId: 'barbarian', level: 3, choices: { [key]: ['hb-gone'] } });
  expect(missingFrom([], saved())).toBe(true);
  await fireEvent.click(holes().getByRole('button', { name: /Barbarian subclass/ }));
  await fireEvent.click(picker().getByLabelText(/Berserker/));
  expect(saved().choices[key]).toEqual(['berserker', 'hb-gone']);
  expect(missingFrom([], saved())).toBe(false);
  await fireEvent.click(picker().getByLabelText('Not chosen'));
  expect(saved().choices[key]).toEqual([]);
  expect(missingFrom([], saved())).toBe(false);
});

test('“Not chosen” can be tapped when it is what shows already', async () => {
  const key = 'barbarian:subclass';
  const { saved } = open({ classId: 'barbarian', level: 3, choices: { [key]: ['hb-gone'] } });
  await fireEvent.click(holes().getByRole('button', { name: /Barbarian subclass/ }));
  await fireEvent.click(picker().getByLabelText('Not chosen'));
  expect(saved().choices[key]).toEqual([]);
  const { updatedAt } = saved();
  await fireEvent.click(picker().getByLabelText('Not chosen'));
  expect(saved().updatedAt).toBe(updatedAt);
});

describe('“Not chosen” where more is stored than counts', () => {
  const KEY = 'gleaner:tricks';
  const gleaner: ClassDef = {
    ...byId(builtIn.classes, 'barbarian'),
    id: 'gleaner',
    name: 'Gleaner',
    choices: [{
      id: 'tricks', label: 'Tricks', count: { 1: 1, 2: 3 }, kind: 'plain',
      options: ['Hop', 'Skip', 'Jump', 'Spin'].map((name) => ({ id: name.toLowerCase(), name })),
    }],
    features: [],
  };
  const library = { ...builtIn, classes: [...builtIn.classes, gleaner] };
  const openTricks = async (...picks: string[]) => {
    const { saved } = open({ classId: 'gleaner', level: 2, choices: { [KEY]: picks } }, library);
    await choose('Level', '1');
    await fireEvent.click(button(/^Tricks/));
    return saved;
  };
  const notChosen = async () => {
    await fireEvent.click(picker().getByLabelText('Not chosen'));
    await fireEvent.click(picker().getByRole('button', { name: 'Done' }));
  };
  const couldNotRead = (change: Partial<Loaded>) =>
    takeIn({
      characters: [], unreadable: [], gone: [], homebrew: [], unreadableHomebrew: [], goneHomebrew: [], homebrewFailed: false,
      monsters: [], unreadableMonsters: [], goneMonsters: [], monstersFailed: false,
      ...change,
    });
  afterEach(resetHomebrew);

  test('takes back that pick alone, and the rest return with the level', async () => {
    const saved = await openTricks('hop', 'skip', 'jump');
    await notChosen();
    expect(holes().getByRole('button', { name: /^Tricks/ })).toBeDefined();
    await choose('Level', '2');
    expect(button(/^Tricks.*Skip, Jump/)).toBeDefined();
    expect(saved().choices[KEY]).toEqual(['taken-back:hop', 'skip', 'jump']);
  });

  test('changes nothing the second time', async () => {
    const saved = await openTricks('hop', 'skip', 'jump');
    await fireEvent.click(picker().getByLabelText('Not chosen'));
    const { updatedAt } = saved();
    await fireEvent.click(picker().getByLabelText('Not chosen'));
    expect(saved().updatedAt).toBe(updatedAt);
  });

  test('forgets deleted homebrew among them, and nothing else that isn’t offered', async () => {
    const saved = await openTricks('hop', 'hb-gone', 'skip', 'from-a-newer-version');
    await notChosen();
    expect(saved().choices[KEY]).toEqual(['taken-back:hop', 'skip', 'from-a-newer-version']);
  });

  const subclass = 'barbarian:subclass';
  const clearSubclass = async () => {
    const { saved } = open({ classId: 'barbarian', level: 3, choices: { [subclass]: ['berserker', 'hb-gone'] } });
    await fireEvent.click(button(/Barbarian subclass.*Berserker/));
    await notChosen();
    return saved().choices[subclass];
  };

  test.each<[string, Partial<Loaded>]>([
    ['it couldn’t be read', { unreadableHomebrew: [{ id: 'hb-gone', reason: 'newer' }] }],
    ['no homebrew could be read', { homebrewFailed: true }],
  ])('keeps a homebrew subclass if %s', async (_, loaded) => {
    couldNotRead(loaded);
    expect(await clearSubclass()).toEqual(['taken-back:berserker', 'hb-gone']);
  });

  test('forgets one that is gone though other homebrew couldn’t be read', async () => {
    couldNotRead({ unreadableHomebrew: [{ id: 'hb-other', reason: 'invalid' }] });
    expect(await clearSubclass()).toEqual([]);
  });

  test('keeps a homebrew subclass that is here, for a class that doesn’t offer it now', async () => {
    const elsewhere = { ...byId(builtIn.subclasses, 'thief'), id: 'hb-here' };
    const { saved } = open(
      { classId: 'barbarian', level: 3, choices: { [subclass]: ['berserker', 'hb-here'] } },
      { ...builtIn, subclasses: [...builtIn.subclasses, elsewhere] },
    );
    await fireEvent.click(button(/Barbarian subclass.*Berserker/));
    await notChosen();
    expect(saved().choices[subclass]).toEqual(['taken-back:berserker', 'hb-here']);
  });
});

test('editing a choice at a lower level keeps the picks the level hides', async () => {
  const key = 'barbarian:weapon-mastery';
  const { saved } = open({
    classId: 'barbarian', level: 4, choices: { [key]: ['greataxe', 'handaxe', 'maul'] },
  });
  await choose('Level', '3');
  await fireEvent.click(button(/Weapon Mastery.*Change/));
  await fireEvent.click(picker().getByLabelText(/Handaxe/));
  expect(saved().choices[key]).toEqual(['greataxe', 'taken-back:handaxe', 'maul']); // the hidden pick does not step in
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
  const supported = Array.from({ length: 20 }, (_, i) => String(i + 1));
  const { saved } = open({ level: 25 });
  const level = screen.getByLabelText<HTMLSelectElement>('Level');
  expect(level.value).toBe('25');
  expect([...level.options].map((o) => o.value)).toEqual([...supported, '25']);
  await choose('Class', 'barbarian');
  expect(saved().level).toBe(25);
  await choose('Level', '5');
  expect(saved().level).toBe(5);
  expect([...level.options].map((o) => o.value)).toEqual(supported);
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

/** A class with no training in armour or shields. */
const UNTRAINED: ClassDef = { ...byId(builtIn.classes, 'barbarian'), id: 'untrained', armor: [], shields: false };
const withUntrained: Library = { ...builtIn, classes: [...builtIn.classes, UNTRAINED] };

test('worn armour changes AC, and is kept when the training goes', async () => {
  // No class yet, so nothing is ruled out.
  const { saved } = open({ baseScores: SCORES }, withUntrained);
  await choose('Armour worn', 'hide');
  await fireEvent.click(input('Shield'));
  expect(saved()).toMatchObject({ armorId: 'hide', shield: true });
  expect(screen.getByRole('group', { name: 'Armour Class' }).textContent).toContain('15');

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
});

test('size and a Stealth penalty from worn armour are shown', async () => {
  open({ speciesId: 'dwarf', armorId: 'half-plate' });
  expect(screen.getByRole('group', { name: 'Speed' }).textContent).toContain('Size: Medium');
  expect(screen.getByLabelText('Armour worn').getAttribute('aria-describedby')).toBe('armor-note');
  expect(document.getElementById('armor-note')!.textContent).toBe('Disadvantage on Stealth');
  await choose('Armour worn', 'hide');
  expect(screen.queryByText('Disadvantage on Stealth')).toBeNull();
});

test('armour too heavy for his Strength says what it needs and what it costs', async () => {
  open({ speciesId: 'dwarf', classId: 'fighter', baseScores: { ...SCORES, str: 12 }, armorId: 'plate' });
  const note = () => document.getElementById('armor-note')!.textContent;
  expect(note()).toBe('Disadvantage on Stealth; needs Strength 15: speed −10 ft');
  await choose('Armour worn', 'ring-mail');
  expect(note()).toBe('Disadvantage on Stealth');
});

describe('the picker for raising scores', () => {
  const ASI = 'barbarian:ability-score-improvement';
  const WASTED = 'Strength is already 20, the highest this can raise it to.';
  const openPicker = async (str: number, picks: string[] = [], more: Partial<Character> = {}) => {
    const { saved } = open({ classId: 'barbarian', level: 4, baseScores: { ...SCORES, str }, choices: { [ASI]: picks }, ...more });
    await fireEvent.click(screen.getAllByRole('button', { name: /^Ability Score Improvement/ })[0]!);
    return { saved, dialog: within(screen.getByRole('dialog')) };
  };

  test('says when a raise would be wasted, and still allows it', async () => {
    const { saved, dialog } = await openPicker(20);
    const plus = dialog.getByRole<HTMLButtonElement>('button', { name: 'Add 1 to Strength' });
    expect(dialog.getByText(WASTED).id).toBe(plus.getAttribute('aria-describedby'));
    expect(plus.disabled).toBe(false);
    expect(dialog.getByRole('button', { name: 'Add 1 to Dexterity' }).hasAttribute('aria-describedby')).toBe(false);
    await fireEvent.click(plus);
    await fireEvent.click(plus);
    expect(saved().choices[ASI]).toEqual(['str', 'str']);
    expect(dialog.getByText(WASTED)).toBeDefined();
  });

  test('says so once the points picked here reach the highest and another could be added', async () => {
    const { dialog } = await openPicker(19);
    expect(dialog.queryByText(WASTED)).toBeNull();
    await fireEvent.click(dialog.getByRole('button', { name: 'Add 1 to Strength' }));
    expect(dialog.getByText(WASTED)).toBeDefined();
    await fireEvent.click(dialog.getByRole('button', { name: 'Add 1 to Dexterity' }));
    expect(dialog.queryByText(WASTED)).toBeNull();
  });

  test('says the score on his sheet when something else takes it past what this can do', async () => {
    const { dialog } = await openPicker(20, [], { level: 20 });
    expect(dialog.getByText('Strength is already 24, and this can only raise it to 20.')).toBeDefined();
  });

  test('says nothing when no point is wasted', async () => {
    const { dialog } = await openPicker(18, ['str', 'str']);
    expect(dialog.queryByText(WASTED)).toBeNull();
  });
});

test('one point to share out is not called points', async () => {
  const boon = 'fighter:epic-boon/truesight/ability-score';
  open({ classId: 'fighter', level: 19, baseScores: SCORES, choices: { 'fighter:epic-boon': ['truesight'], [boon]: ['str'] } });
  await fireEvent.click(screen.getByRole('button', { name: /^Boon of Truesight ability score/ }));
  expect(screen.getByRole('dialog').textContent).toContain('1 point to share out.');
});

test('content this version does not know stays selected', () => {
  const { saved } = open({ speciesId: 'gnoll', armorId: 'mirror-mail' });
  expect(screen.getByLabelText<HTMLSelectElement>('Species').selectedOptions[0].textContent).toBe('Not in this version');
  expect(screen.getByLabelText<HTMLSelectElement>('Armour worn').selectedOptions[0].textContent).toBe('Not in this version');
  expect(saved().speciesId).toBe('gnoll');
});

const features = () => within(screen.getByRole('region', { name: 'Features' }));

const TURNIP: Partial<Character> = { speciesId: 'turnipfolk', baseScores: SCORES };

/** A library with a species that has only this trait. */
function withTrait(trait: Partial<Feature>, library: Library = builtIn): Library {
  const turnipfolk: Species = {
    ...byId(builtIn.species, 'dwarf'), id: 'turnipfolk', name: 'Turnipfolk', choices: [],
    features: [{ id: 'trait', name: 'Deep Roots', level: 1, text: 'Roots.', ...trait }],
  };
  return { ...library, species: [...library.species, turnipfolk] };
}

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
  const { saved } = open(TURNIP, withTrait({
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
  const { saved } = open({ ...TURNIP, trackersUsed: { 'turnipfolk:water': 9 } }, withTrait({
    tracker: { id: 'water', name: 'Water', mode: 'counter', max: 5, shortRest: 0, longRest: 0 },
  }));
  expect(input('Water').value).toBe('9');
  expect(input('Water').getAttribute('aria-invalid')).toBe('false');
  expect(input('Water').closest('.uses')!.textContent).toContain('of 5');
  expect(button('Add 1 to Water').disabled).toBe(true);
  await fireEvent.click(button('Take 1 from Water'));
  expect(saved().trackersUsed['turnipfolk:water']).toBe(8);
});

test.each([[12, 12], [13, 0]])('a tracker with %i uses has %i boxes', async (max, boxes) => {
  const { saved } = open(TURNIP, withTrait({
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
  const { container, saved } = open({ ...TURNIP, baseScores: { ...SCORES, cha: null } }, withTrait({
    tracker: { id: 'seeds', name: 'Seeds', max: { ability: 'cha', min: 1 }, shortRest: 0, longRest: 'all' },
  }));
  expect(input('Seeds used').closest('.uses')!.textContent).toContain('of —');
  await fireEvent.click(button('Add 1 to Seeds used'));
  expect(saved().trackersUsed['turnipfolk:seeds']).toBe(1);
  expect(container.textContent).not.toMatch(/NaN|null|undefined/);
});

test('armour a species is trained in is offered to its class', () => {
  const lib = withTrait(
    { effects: [{ kind: 'training', training: { armor: ['light'], shields: true } }] },
    withUntrained,
  );
  open({ ...TURNIP, classId: 'untrained' }, lib);
  const worn = screen.getByLabelText<HTMLSelectElement>('Armour worn');
  expect([...worn.options].map((o) => o.textContent)).toEqual([
    'None', 'Padded Armor', 'Leather Armor', 'Studded Leather Armor',
  ]);
  expect(input('Shield')).toBeDefined();
});

const EXPERTISE_HELP = 'Choose your skills first. Expertise goes on skills you already have.';

test.each([
  ['no skills', {}, 0, true],
  ['one skill', { choices: { 'rogue:skills': ['insight'] } }, 1, true],
  ['the Criminal’s two', { backgroundId: 'criminal' }, 2, false],
] as const)('the Expertise picker with %s says what to do if it needs to', async (_, start, options, told) => {
  open({ classId: 'rogue', ...(start as Partial<Character>) });
  await fireEvent.click(holes().getByRole('button', { name: /^Expertise/ }));
  expect(picker().queryAllByRole('checkbox')).toHaveLength(options);
  expect(picker().queryByText(EXPERTISE_HELP) !== null).toBe(told);
});

const skillRow = (name: string) =>
  within(screen.getByRole('region', { name: 'Skills' })).getByText(name, { exact: false }).closest('li')!;

test('a skill with Expertise is marked, with words for those who can’t see the mark', () => {
  open({ classId: 'rogue', backgroundId: 'criminal', choices: { 'rogue:expertise': ['stealth'] } });
  const stealth = skillRow('Stealth');
  expect(stealth.textContent).toContain('●');
  expect(stealth.textContent).toContain('★');
  expect(within(stealth).getByText('★').getAttribute('aria-hidden')).toBe('true');
  expect(within(stealth).getByText('Expertise').className).toBe('visually-hidden');
  expect(skillRow('Sleight of Hand').textContent).not.toContain('★');
  expect(screen.getByRole('region', { name: 'Skills' }).textContent).toContain('★ means Expertise.');
});

test('without Expertise the skills say nothing of it', () => {
  open({ classId: 'rogue', backgroundId: 'criminal' });
  expect(screen.getByRole('region', { name: 'Skills' }).textContent).not.toMatch(/★|Expertise/);
});

describe('the subclass picker says what each one is', () => {
  const berserker = byId(builtIn.subclasses, 'berserker');
  const copy = (change: Partial<Subclass>) => {
    const h = copyOf('subclass', { ...berserker, ...change });
    return { ...h, item: { ...h.item, name: change.name! } } as typeof h;
  };
  const openPicker = async (homebrew: ReturnType<typeof copy>[] = []) => {
    const { container } = open({ classId: 'barbarian', level: 3 }, buildLibrary(homebrew));
    await fireEvent.click(holes().getByRole('button', { name: /Barbarian subclass/ }));
    return container;
  };
  const row = (name: string) => picker().getByText(name).closest('label')!;
  const words = (name: string) => row(name).querySelector('small')?.textContent;

  test('with the introduction of an included one', async () => {
    const container = await openPicker();
    expect(words('Path of the Berserker')).toMatch(/^Channel Rage into Violent Fury\nBarbarians who walk the Path .* empower them\.$/);
    // The sheet and the paper copy stay without it.
    await fireEvent.click(row('Path of the Berserker').querySelector('input')!);
    await fireEvent.click(picker().getByRole('button', { name: 'Done' }));
    expect(container.textContent).toContain('Frenzy');
    expect(container.textContent).not.toContain('Channel Rage into Violent Fury');
  });

  test('with his own words for homebrew, as plain text, and nothing for a blank one', async () => {
    await openPicker([
      copy({ name: 'Path of the Lamp', description: ' <b>Bright</b>\nVery. ' }),
      copy({ name: 'Path of the Blank', description: ' \n ' }),
      // As one copied before there were introductions.
      copy({ name: 'Path of the Old', description: undefined }),
    ]);
    expect(words('Path of the Lamp')).toBe('<b>Bright</b>\nVery.');
    expect(words('Path of the Blank')).toBeUndefined();
    expect(words('Path of the Old')).toBeUndefined();
  });
});

describe('a list with fewer left than it asks for', () => {
  const toll = (count: number, names: string[]): Library => ({
    ...builtIn,
    backgrounds: [{
      ...byId(builtIn.backgrounds, 'soldier'), id: 'toll', name: 'Toll Keeper', features: [],
      choices: [{ id: 'tool', label: 'Toll Keeper tool', count: { 1: count }, kind: 'tool', options: names.map((name) => ({ id: name[0]!, name })) }],
    }],
  });
  const row = () => button(/^Toll Keeper tool/);

  test('says that he has all of them, and leaves no hole', async () => {
    open({ classId: 'rogue', backgroundId: 'toll' }, toll(1, ['Thieves’ Tools']));
    expect(holes().queryByRole('button', { name: /Toll Keeper tool/ })).toBeNull();
    expect(row().textContent).toBe('Toll Keeper tool You have all of these already. Look');
    await fireEvent.click(row());
    expect(picker().getByText('You have all of these already.')).toBeDefined();
    expect(picker().queryByText(/Choose/)).toBeNull();
    expect(picker().getByRole<HTMLInputElement>('checkbox').disabled).toBe(true);
  });

  test('says why it asks for only one', async () => {
    open({ classId: 'rogue', backgroundId: 'toll' }, toll(2, ['Thieves’ Tools', 'Lamp']));
    await fireEvent.click(holes().getByRole('button', { name: 'Toll Keeper tool' }));
    expect(picker().getByText('Choose 1. 1 left.')).toBeDefined();
    expect(picker().getByText('You have all the others already.')).toBeDefined();
    await fireEvent.click(picker().getByLabelText('Lamp'));
    expect(row().textContent).toBe('Toll Keeper tool Lamp Change');
  });

  test('says what to do when he picked them elsewhere, and which those are', async () => {
    open({ speciesId: 'elf', classId: 'druid', backgroundId: 'acolyte', choices: { 'druid:skills': ['perception', 'survival'] } });
    await fireEvent.click(holes().getByRole('button', { name: 'Keen Senses' }));
    expect(picker().getByText('You picked these elsewhere. Take one back there, and pick it here.')).toBeDefined();
    const words = (name: string) => picker().getByText(name).closest('label')!.textContent;
    expect(['Insight', 'Perception', 'Survival'].map(words)).toEqual([
      'InsightAlready have this', 'PerceptionPicked elsewhere', 'SurvivalPicked elsewhere',
    ]);
  });

  test('says nothing of it when there are enough', async () => {
    open({ classId: 'rogue', backgroundId: 'toll' }, toll(1, ['Thieves’ Tools', 'Lamp']));
    await fireEvent.click(holes().getByRole('button', { name: 'Toll Keeper tool' }));
    expect(picker().queryByText(/all the others/)).toBeNull();
  });

  test('says of Expertise what is missing: a skill', async () => {
    const expert = (count: number): Library => ({
      ...toll(1, ['Lamp']),
      classes: [{ ...byId(builtIn.classes, 'rogue'), features: [], choices: [{ id: 'expert', label: 'Expert', count: { 1: count }, kind: 'expertise', options: [] }] }],
      species: [{ ...byId(builtIn.species, 'dwarf') }],
    });
    open({ speciesId: 'dwarf', classId: 'rogue', backgroundId: 'toll' }, expert(3));
    await fireEvent.click(holes().getByRole('button', { name: 'Expert: choose 2' }));
    expect(picker().getByText('You have no other skills for this.')).toBeDefined();
  });
});

describe('long options', () => {
  const versatile = async () => {
    const opened = open({ speciesId: 'human' });
    await fireEvent.click(holes().getByRole('button', { name: 'Versatile' }));
    return opened;
  };

  test('are folded when a picker has several, with the name and what each does in view', async () => {
    await versatile();
    expect(picker().getByText('Skilled is recommended.')).toBeDefined();
    const words = (name: RegExp) => picker().getByRole('radio', { name }).closest('label')!.textContent;
    expect(words(/^Alert/)).toBe(
      'AlertInitiative Proficiency. When you roll Initiative, you can add your Proficiency Bonus to the roll.\nInitiative Swap. Immediately after you roll Initiative, you can swap your Initiative with the Initiative of one willing ally in the same combat.',
    );
    expect(words(/^Magic Initiate \(Druid\)/)).toBe(
      'Magic Initiate (Druid)Two Cantrips. You learn two cantrips of your choice from the Cleric, Druid, or Wizard spell list.\nLevel 1 Spell. Choose a level 1 spell from the same list you selected for this feat’s cantrips.',
    );
    // The short ones are there in full.
    expect(words(/^Savage Attacker/)).toContain('use either roll against the target.');
    expect(picker().getAllByText(/^Read more/)).toHaveLength(4);
  });

  test('“Read more” shows the rest, and picks nothing', async () => {
    const { saved } = await versatile();
    const more = picker().getAllByText('Read more')[0]!.closest('details')!;
    const summary = more.querySelector('summary')!;
    expect(summary.textContent).toBe('Read more: Alert');
    expect(summary.closest('label')).toBeNull();
    await fireEvent.click(summary);
    expect(more.textContent).toContain('Initiative Swap. Immediately after you roll Initiative');
    expect(saved().choices).toEqual({});
  });

  test('stay whole where there are only one or two', async () => {
    open({ speciesId: 'gnome' });
    await fireEvent.click(holes().getByRole('button', { name: 'Gnomish Lineage' }));
    expect(picker().queryByText(/^Read more/)).toBeNull();
    expect(picker().getByRole('radio', { name: /^Rock Gnome.*as a Utilize action\.$/s })).toBeDefined();
  });
});
