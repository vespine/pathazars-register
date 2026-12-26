import { expect, test } from 'vitest';
import { holeText } from './holes';

test('a field hole is named plainly, with a quip after it', () => {
  expect(holeText({ id: 'background', label: 'Background', missing: 1 })).toEqual({
    plain: 'Background',
    quip: "No background given. I've had worse gaps.",
  });
});

test('counts blank scores', () => {
  expect(holeText({ id: 'abilities', label: 'Ability scores', missing: 1 }).plain).toBe('Ability scores: 1 blank');
});

test('a choice says how many to choose, then how many more', () => {
  const hole = { id: 'x:skills', label: 'Skills', choiceKey: 'x:skills' };
  expect(holeText({ ...hole, missing: 2 }, 2)).toEqual({ plain: 'Skills: choose 2' });
  expect(holeText({ ...hole, missing: 1 }, 2)).toEqual({ plain: 'Skills: 1 more' });
  expect(holeText({ ...hole, missing: 1 }, 1)).toEqual({ plain: 'Skills' });
});

test('quips are short', () => {
  for (const id of ['name', 'species', 'class', 'background', 'abilities']) {
    const { quip } = holeText({ id, label: id, missing: 1 });
    expect(quip!.split(' ').length).toBeLessThan(12);
  }
});
