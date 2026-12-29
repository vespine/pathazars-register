// Each block as it is filled in, and exactly what is saved.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, test } from 'vitest';
import { newCharacter } from '../../character/model';
import { buildLibrary, builtIn } from '../../content';
import { byId } from '../../content/testHelpers';
import { newHomebrew, parseHomebrew, withItem, type Homebrew } from '../../homebrew/model';
import { forSheet } from '../../homebrew/onSheet';
import { derive } from '../../rules/derive';
import type { Feature, Species, Tracker } from '../../rules/types';
import { FeatureEditor } from './FeatureEditor';

const BLANK: Feature = { id: 'f', name: 'Rooted', level: 1, text: '' };
const RANDOM = expect.stringMatching(/^[0-9a-f-]{36}$/);

const asHomebrew = (feature: Feature): Homebrew => {
  const h = newHomebrew('species');
  return withItem(h, { ...h.item, features: [feature] });
};

/** Everything the form has handed on. */
let handedOn: Feature[] = [];

// Whatever he does, the result can be saved and does no harm on a sheet.
afterEach(() => {
  for (const feature of handedOn) {
    const h = asHomebrew(feature);
    expect(parseHomebrew(JSON.parse(JSON.stringify(h)))).toEqual({ ok: true, value: h });
    const c = {
      ...newCharacter(), speciesId: h.id, classId: 'barbarian', baseScores: { str: 9, dex: 9, con: 9, int: 9, wis: 9, cha: 9 },
    };
    const sheet = derive(c, buildLibrary([h]));
    expect(JSON.stringify([sheet.ac, sheet.speed, sheet.hpMax, sheet.initiative])).not.toContain('null');
    for (const hole of sheet.holes) expect(hole.label.trim()).not.toBe('');
  }
  handedOn = [];
});

function edit(start: Partial<Feature> = {}, withLevel = false) {
  let current: Feature = { ...BLANK, ...start };
  function Host() {
    const [feature, setFeature] = useState(current);
    current = feature;
    const change = (f: Feature) => {
      handedOn.push(f);
      setFeature(f);
    };
    return <FeatureEditor feature={feature} withLevel={withLevel} onChange={change} onRemove={() => {}} />;
  }
  render(<Host />);
  return { saved: () => current, last: () => { const { id, name, level, text, ...rest } = current; return rest; } };
}

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const add = async (block: string) => {
  await tap('Add to this...');
  await tap(block);
};
const answer = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
/** Limited uses, with the fields to fill in himself. */
const addOwnUses = async () => {
  await add('Limited uses');
  await fireEvent.click(answer('Something else'));
};
const block = (name: string) => within(screen.getByRole('group', { name }));
const type = (el: HTMLElement, value: string) => fireEvent.input(el, { target: { value } });
const pick = (el: HTMLElement, words: string) => {
  const option = [...(el as HTMLSelectElement).options].find((o) => o.textContent === words)!;
  return fireEvent.change(el, { target: { value: option.value } });
};

test('the name and the text', async () => {
  const { saved } = edit();
  await type(screen.getByLabelText('Name'), 'Deep Roots');
  await type(screen.getByLabelText('What it does'), 'You are hard to push.\nVery.');
  expect(saved()).toEqual({ id: 'f', name: 'Deep Roots', level: 1, text: 'You are hard to push.\nVery.' });
});

test('names and texts are cut to what can be saved', async () => {
  const { saved } = edit();
  await type(screen.getByLabelText('Name'), 'x'.repeat(300));
  await type(screen.getByLabelText('What it does'), 'y'.repeat(20_001));
  expect([saved().name.length, saved().text.length]).toEqual([200, 20_000]);
});

test('has a level only when asked to', async () => {
  const { saved } = edit({}, true);
  await pick(screen.getByLabelText('Level'), '7');
  expect(saved().level).toBe(7);
  screen.getByLabelText('Level').remove();
});

test('offers the six blocks, and leaves out those there can only be one of', async () => {
  edit();
  await tap('Add to this...');
  const offered = () => within(screen.getByRole('list', { name: 'Add to this...' })).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
  expect(offered()).toEqual([
    'Limited uses', 'A counter', 'A number bonus', 'Training', 'A pick from a list', 'Something that grows with level',
  ]);
  await tap('Limited uses');
  await add('Something that grows with level');
  await tap('Add to this...');
  expect(offered()).toEqual(['A number bonus', 'Training', 'A pick from a list']);
});

test('each thing to add says when he would want it', async () => {
  edit();
  await tap('Add to this...');
  expect(screen.getByRole('button', { name: 'A counter', description: /^For points that go up and down in a fight\./ })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Limited uses', description: /^Strong things get a limit\./ })).toBeDefined();
});

describe('limited uses', () => {
  test('two for each long rest', async () => {
    const { last } = edit();
    await addOwnUses();
    const uses = block('Limited uses');
    await type(uses.getByLabelText('Number'), '2');
    expect(last()).toEqual({
      tracker: { id: RANDOM, name: '', mode: 'uses', max: 2, shortRest: 0, longRest: 'all' },
    });
    await pick(uses.getByLabelText('A Short Rest gives back'), 'Some of them');
    await type(uses.getByLabelText('How many a Short Rest gives back'), '1');
    await pick(uses.getByLabelText('A Long Rest gives back'), 'None');
    expect(last()).toMatchObject({ tracker: { shortRest: 1, longRest: 0 } });
  });

  test('every way of saying how many, and what was typed in each is kept', async () => {
    const { last } = edit();
    await addOwnUses();
    const uses = block('Limited uses');
    const how = uses.getByLabelText('How many');
    await type(uses.getByLabelText('Number'), '3');
    const max = () => (last() as Feature).tracker!.max;

    await pick(how, 'Your Proficiency Bonus');
    expect(max()).toEqual({ proficiencyBonus: true });
    await pick(how, 'An ability modifier');
    await pick(uses.getByLabelText('Which ability'), 'Charisma');
    await type(uses.getByLabelText('At least'), '2');
    expect(max()).toEqual({ ability: 'cha', min: 2 });
    await pick(how, 'A number for every level');
    await type(uses.getByLabelText('For each level'), '5');
    expect(max()).toEqual({ perLevel: 5 });
    await pick(how, 'Different at different levels');
    expect(max()).toEqual({ byLevel: { 1: 3 } });
    await type(uses.getByLabelText('Level 5'), '4');
    await type(uses.getByLabelText('Level 9'), '0');
    await type(uses.getByLabelText('Level 9'), '');
    expect(max()).toEqual({ byLevel: { 1: 3, 5: 4 } });
    await type(uses.getByLabelText('Level 5'), '');
    expect(uses.getByLabelText<HTMLInputElement>('Level 1').value).toBe('3');
    await pick(how, 'A number');
    expect(max()).toBe(3);
    await pick(how, 'An ability modifier');
    expect(max()).toEqual({ ability: 'cha', min: 2 });
  });

  test('go by the name of the trait until they have their own', async () => {
    const { saved } = edit();
    await addOwnUses();
    const own = screen.getByLabelText<HTMLInputElement>('Name on the sheet');
    const { id } = saved().tracker!;
    await type(screen.getAllByLabelText('Name')[0]!, 'Bog Roots');
    expect([own.value, own.placeholder]).toEqual(['', 'Bog Roots']);
    expect(saved().tracker).toMatchObject({ id, name: '' });
    expect(forSheet(asHomebrew(saved())).features[0]!.tracker!.name).toBe('Bog Roots');
  });

  test('a number given back is kept while another answer is tried', async () => {
    const { last } = edit();
    await addOwnUses();
    const rest = screen.getByLabelText('A Short Rest gives back');
    await pick(rest, 'Some of them');
    await type(screen.getByLabelText('How many a Short Rest gives back'), '4');
    await pick(rest, 'All of them');
    await pick(rest, 'None');
    expect(last()).toMatchObject({ tracker: { shortRest: 0 } });
    await pick(rest, 'Some of them');
    expect(last()).toMatchObject({ tracker: { shortRest: 4 } });
  });

  test('starts with two answers, and has its fields only under the third', async () => {
    const { last } = edit();
    await add('Limited uses');
    const uses = block('Limited uses');
    expect(uses.getAllByRole('radio').map((r) => (r as HTMLInputElement).labels![0]!.textContent)).toEqual([
      expect.stringMatching(/^A few times a day.*2 times at level 1, and more as you go up levels\. A Long Rest gives them all back\.$/s),
      expect.stringMatching(/^Once a day/),
      expect.stringMatching(/^Something else/),
    ]);
    expect(answer('Once a day').checked).toBe(true);
    expect(document.activeElement).toBe(answer('Once a day'));
    expect(uses.queryByLabelText('How many')).toBeNull();
    const { tracker } = last() as Feature;
    await fireEvent.click(answer('A few times a day'));
    expect(last()).toEqual({ tracker: { ...tracker, max: 'proficiencyBonus' } });
    await fireEvent.click(answer('Something else'));
    expect(uses.getByLabelText<HTMLSelectElement>('How many').selectedOptions[0]!.textContent).toBe('Your Proficiency Bonus');
    await fireEvent.click(answer('Once a day'));
    expect(last()).toEqual({ tracker });
    expect(uses.queryByLabelText('How many')).toBeNull();
  });

  test('“Something else” and back changes nothing, whichever way it was written', async () => {
    for (const max of ['proficiencyBonus', { proficiencyBonus: true }, 1] as const) {
      const { saved } = edit({ text: 'Roots.', tracker: { id: 't', name: 'Mine', max, shortRest: 0, longRest: 'all' }, column: { name: 'c', values: { 1: 'x' } } });
      const before = saved();
      const first = max === 1 ? 'Once a day' : 'A few times a day';
      expect(answer(first).checked).toBe(true);
      await fireEvent.click(answer('Something else'));
      await fireEvent.click(answer(first));
      expect(answer(first).checked).toBe(true);
      expect(saved()).toEqual(before);
      cleanup();
    }
    expect(handedOn).toEqual([]);
  });

  test('any other limit opens as it was saved, and is kept while another answer is tried', async () => {
    const tracker: Tracker = { id: 't', name: 'Mine', mode: 'uses', max: 3, shortRest: 1, longRest: 'all', note: 'Only at night.' };
    const { last } = edit({ tracker });
    expect(answer('Something else').checked).toBe(true);
    expect(handedOn).toEqual([]);
    await fireEvent.click(answer('A few times a day'));
    expect(answer('A few times a day').checked).toBe(true);
    expect(last()).toEqual({ tracker: { ...tracker, max: 'proficiencyBonus', shortRest: 0 } });
    expect(screen.getByText('Its note on the sheet: Only at night.')).toBeDefined();
    await fireEvent.click(answer('Something else'));
    expect(last()).toEqual({ tracker });
    expect(screen.getByLabelText<HTMLInputElement>('Number').value).toBe('3');
  });

  test('stage 1 ways of writing the maximum are shown for what they are', () => {
    edit({ tracker: { id: 't', name: 'T', max: 'proficiencyBonus', shortRest: 'all', longRest: 'all' } });
    expect(screen.getByLabelText<HTMLSelectElement>('How many').selectedOptions[0]!.textContent).toBe('Your Proficiency Bonus');
  });
});

test('a counter, with no limit until he gives it one', async () => {
  const { last } = edit();
  await add('A counter');
  const counter = block('A counter');
  const tracker = { id: RANDOM, name: '', mode: 'counter', max: null, shortRest: 0, longRest: 0 };
  expect(last()).toEqual({ tracker });
  await pick(counter.getByLabelText('The most it can reach'), 'A number');
  await type(counter.getByLabelText('Number'), '20');
  await pick(counter.getByLabelText('A Long Rest'), 'Sets it back to 0');
  expect(last()).toEqual({ tracker: { ...tracker, max: 20, longRest: 'all' } });
  await pick(counter.getByLabelText('The most it can reach'), 'No limit');
  expect(last()).toMatchObject({ tracker: { max: null } });
});

describe('a number bonus', () => {
  test('starts with no number, and does nothing until it has one', async () => {
    const { last } = edit();
    await add('A number bonus');
    const bonus = block('A number bonus');
    expect(bonus.getByLabelText<HTMLInputElement>('Number').value).toBe('');
    expect(last()).toEqual({ effects: [{ kind: 'bonus', target: 'ac', value: 0, when: 'always' }] });
    await type(bonus.getByLabelText('Number'), '-1');
    await pick(bonus.getByLabelText('Which number'), 'Speed');
    await pick(bonus.getByLabelText('When'), 'While wearing no armour');
    expect(last()).toEqual({ effects: [{ kind: 'bonus', target: 'speed', value: -1, when: 'unarmored' }] });
    await pick(bonus.getByLabelText('When'), 'While wearing no armour and no Shield');
    expect(last()).toMatchObject({ effects: [{ when: 'unarmoredNoShield' }] });
    await pick(bonus.getByLabelText('How much'), 'Your Proficiency Bonus');
    expect(last()).toMatchObject({ effects: [{ value: { proficiencyBonus: true } }] });
  });

  test('to an ability score, which can only go up', async () => {
    const { last } = edit();
    await add('A number bonus');
    const bonus = block('A number bonus');
    await pick(bonus.getByLabelText('Which number'), 'An ability score');
    await pick(bonus.getByLabelText('Which ability'), 'Wisdom');
    await type(bonus.getByLabelText('How much it goes up'), '2');
    const raised = { effects: [{ kind: 'ability', ability: 'wis', value: 2, max: 20 }] };
    expect(last()).toEqual(raised);
    await type(bonus.getByLabelText('How much it goes up'), '-2');
    expect(bonus.getByText('Use a whole number from 1 to 30')).toBeDefined();
    expect(last()).toMatchObject({ effects: [{ value: 1 }] });
    await type(bonus.getByLabelText('How much it goes up'), '');
    expect(last()).toMatchObject({ effects: [{ value: 1 }] });
    await type(bonus.getByLabelText('But never above'), '24');
    expect(last()).toMatchObject({ effects: [{ max: 24 }] });
  });

  test('another way to work out Armour Class', async () => {
    const { last } = edit();
    await add('A number bonus');
    const bonus = block('A number bonus');
    await type(bonus.getByLabelText('Number'), '4');
    await pick(bonus.getByLabelText('Which number'), 'Armour Class without armour');
    expect(last()).toEqual({ effects: [{ kind: 'unarmoredAc', base: 10, abilities: ['dex'], shield: true }] });
    await type(bonus.getByLabelText('Start from'), '13');
    await fireEvent.click(bonus.getByLabelText('Wisdom'));
    await fireEvent.click(bonus.getByLabelText('Dexterity'));
    await fireEvent.click(bonus.getByLabelText('Still works while holding a Shield'));
    expect(last()).toEqual({ effects: [{ kind: 'unarmoredAc', base: 13, abilities: ['wis'], shield: false }] });
    // What he had before is still there if he goes back.
    await pick(bonus.getByLabelText('Which number'), 'Speed');
    expect(last()).toMatchObject({ effects: [{ kind: 'bonus', target: 'speed', value: 4 }] });
    await pick(bonus.getByLabelText('Which number'), 'Armour Class without armour');
    expect(last()).toMatchObject({ effects: [{ base: 13 }] });
  });

  test('removing one of two leaves the other as it was typed', async () => {
    const { last } = edit();
    await add('A number bonus');
    await add('A number bonus');
    const [first, second] = screen.getAllByLabelText<HTMLInputElement>('Number');
    await type(first!, '1');
    await type(second!, '2x');
    await fireEvent.click(screen.getAllByRole('button', { name: 'Remove: A number bonus' })[0]!);
    await fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(screen.getAllByLabelText<HTMLInputElement>('Number').map((i) => i.value)).toEqual(['2x']);
    expect(last()).toMatchObject({ effects: [{ value: 0 }] });
  });
});

test('training', async () => {
  const { last } = edit();
  await add('Training');
  const training = block('Training');
  expect(last()).toEqual({ effects: [{ kind: 'training', training: {} }] });
  for (const label of ['Stealth', 'Arcana', 'Wisdom', 'Light armour', 'Shields']) {
    await fireEvent.click(training.getByLabelText(label));
  }
  await type(training.getByLabelText('Weapons'), 'Nets, Turnip Launchers, ');
  expect(training.getByLabelText<HTMLInputElement>('Weapons').value).toBe('Nets, Turnip Launchers, ');
  await type(training.getByLabelText('Tools'), 'Watering Can');
  await type(training.getByLabelText('Languages'), 'Sylvan');
  expect(last()).toEqual({
    effects: [{
      kind: 'training',
      training: {
        skills: ['arcana', 'stealth'], saves: ['wis'], armor: ['light'], shields: true,
        weapons: ['Nets', 'Turnip Launchers'], tools: ['Watering Can'], languages: ['Sylvan'],
      },
    }],
  });
});

describe('a pick from a list', () => {
  test('two of three options', async () => {
    const { last } = edit();
    await add('A pick from a list');
    const list = block('A pick from a list');
    await type(list.getByLabelText('What is being picked'), 'Vegetable');
    await type(list.getByLabelText('Number'), '2');
    await tap('Add an option');
    await tap('Add an option');
    for (const [i, name] of ['Swede', 'Leek'].entries()) {
      await type(block(`Option ${i + 1}`).getByLabelText('Name'), name);
    }
    await type(block('Option 1').getByLabelText('What it does'), 'Round.');
    expect(last()).toEqual({
      choices: [{
        id: RANDOM, label: 'Vegetable', count: { 1: 2 }, kind: 'plain',
        options: [{ id: RANDOM, name: 'Swede', text: 'Round.' }, { id: RANDOM, name: 'Leek', text: '' }, { id: RANDOM, name: '', text: '' }],
      }],
    });
    const ids = (last() as Feature).choices![0]!.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(3);
    await tap('Remove: Option 3');
    expect((last() as Feature).choices![0]!.options.map((o) => o.id)).toEqual(ids.slice(0, 2));
  });

  test('more to pick at later levels', async () => {
    const { last } = edit();
    await add('A pick from a list');
    await pick(screen.getByLabelText('How many to pick'), 'Different at different levels');
    await type(screen.getByLabelText('Level 4'), '2');
    expect(last()).toMatchObject({ choices: [{ count: { 1: 1, 4: 2 } }] });
  });

  test('a list of skills keeps its own options, which are the rules’', () => {
    edit({
      choices: [{ id: 'c', label: 'Keen', count: { 1: 1 }, kind: 'skill', options: [{ id: 'nature', name: 'Nature' }] }],
    });
    expect(screen.queryByRole('button', { name: 'Add an option' })).toBeNull();
    expect(screen.getByText('Nature')).toBeDefined();
  });
});

test('something that grows with level', async () => {
  const { last } = edit();
  await add('Something that grows with level');
  const column = block('Something that grows with level');
  expect(last()).toEqual({ column: { name: '', values: {} } });
  await type(column.getByLabelText('What is it?'), 'Thorns');
  await type(column.getByLabelText('Level 1'), '1d4');
  await type(column.getByLabelText('Level 5'), '2d4');
  await type(column.getByLabelText('Level 7'), 'x');
  await type(column.getByLabelText('Level 7'), '');
  expect(last()).toEqual({ column: { name: 'Thorns', values: { 1: '1d4', 5: '2d4' } } });
});

describe('a mistyped number', () => {
  test('is kept and explained, and the last good one stays saved', async () => {
    const { last } = edit({ tracker: { id: 't', name: 'T', mode: 'uses', max: 25, shortRest: 0, longRest: 'all' } });
    const field = screen.getByLabelText<HTMLInputElement>('Number');
    // On the way to 1000 it is 100, which was never meant.
    for (const value of ['1', '10', '100', '1000']) await type(field, value);
    expect(field.value).toBe('1000');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe(screen.getByText('Use a whole number from 0 to 999').id);
    expect(last()).toMatchObject({ tracker: { max: 25 } });
    await fireEvent.blur(field);
    expect(field.value).toBe('1000');
    await type(field, '100');
    expect(last()).toMatchObject({ tracker: { max: 100 } });
    expect(field.getAttribute('aria-invalid')).toBe('false');
  });

  test.each(['two', '2.5', '1e3', '- 1', '٣', '-1'])('%s is not a number of uses', async (text) => {
    const { last } = edit();
    await addOwnUses();
    await type(screen.getByLabelText('Number'), text);
    expect(screen.getByLabelText<HTMLInputElement>('Number').value).toBe(text);
    expect(screen.getByText('Use a whole number from 0 to 999')).toBeDefined();
    expect(last()).toMatchObject({ tracker: { max: 1 } });
  });

  test('the plus and minus buttons mend it, and stay within what is allowed', async () => {
    const { last } = edit();
    await add('A number bonus');
    await type(screen.getByLabelText('Number'), '1000');
    await tap('Take 1 from Number');
    expect(screen.getByLabelText<HTMLInputElement>('Number').value).toBe('−1');
    expect(last()).toMatchObject({ effects: [{ value: -1 }] });
    await type(screen.getByLabelText('Number'), '999');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add 1 to Number' }).disabled).toBe(true);
  });
});

test('names he gave the blocks survive any change to the name of the trait', async () => {
  const { saved } = edit({ name: 'Root power' });
  for (const [block, label] of [
    ['Limited uses', 'Name on the sheet'], ['A pick from a list', 'What is being picked'], ['Something that grows with level', 'What is it?'],
  ] as const) {
    if (block === 'Limited uses') await addOwnUses();
    else await add(block);
    await type(screen.getByLabelText(label), 'Root');
  }
  const [name] = screen.getAllByLabelText('Name');
  for (const typed of ['Root powe', 'Root pow', 'Root po', 'Root p', 'Root ', 'Root', 'Roo', 'Ro', 'Rog', 'Rogged']) await type(name!, typed);
  expect(saved()).toMatchObject({
    name: 'Rogged', tracker: { name: 'Root' }, choices: [{ label: 'Root' }], column: { name: 'Root' },
  });
});

test('each option is a list item with a named group in it', async () => {
  edit();
  await add('A pick from a list');
  expect(block('A pick from a list').getByRole('listitem').contains(screen.getByRole('group', { name: 'Option 1' }))).toBe(true);
});

test('taking out a block that has something in it asks first', async () => {
  const { last } = edit({ column: { name: 'Thorns', values: { 1: '1d4' } } });
  await tap('Remove: Something that grows with level');
  await fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keep it' }));
  expect(last()).toHaveProperty('column');
  await tap('Remove: Something that grows with level');
  await fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
  expect(last()).toEqual({});
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add to this...' }));
});

test('a new block takes the focus', async () => {
  edit();
  await add('Training');
  expect(screen.getByRole('group', { name: 'Training' }).contains(document.activeElement)).toBe(true);
});

test.each(byId(builtIn.classes, 'barbarian').features.map((f) => [f.name, f] as const))('a copied feature can be opened and is not changed: %s', (_, f) => {
  const { saved } = edit(f, true);
  expect(saved()).toEqual(f);
  expect(handedOn).toEqual([]);
});

test('says the notes and the spells to read that it can’t change, and keeps them', async () => {
  const parts: Partial<Feature> = {
    spellsToRead: ['wish'],
    tracker: { id: 't', name: 'Oil', mode: 'counter', max: 8, shortRest: 0, longRest: 1, note: 'No glow until 0.' },
    choices: [{ id: 'c', label: 'Lamp', count: { 1: 1 }, kind: 'plain', note: 'A lamp gives light.', options: [{ id: 'o', name: 'Old', text: '' }] }],
  };
  const { last, saved } = edit(parts);
  expect(screen.getByText('Spells to read here: Wish.')).toBeDefined();
  expect(screen.getByText('Its note on the sheet: No glow until 0.')).toBeDefined();
  expect(screen.getByText('On the sheet, the list says: A lamp gives light.')).toBeDefined();
  await type(screen.getAllByLabelText('Name')[0]!, 'Lantern');
  expect(saved().name).toBe('Lantern');
  expect(last()).toEqual(parts);
});
