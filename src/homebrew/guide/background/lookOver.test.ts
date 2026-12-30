import { expect, test } from 'vitest';
import { builtIn } from '../../../content';
import type { Background } from '../../../rules/types';
import { newHomebrew } from '../../model';
import { lookOverBackground } from './lookOver';

const blank = newHomebrew('background').item as Background;
const soldier = builtIn.backgrounds.find((b) => b.id === 'soldier')!;
const about = (b: Background, id: string) => lookOverBackground(b).filter((r) => r.id === id);

test('the included backgrounds have nothing to change', () => {
  for (const b of builtIn.backgrounds) {
    const remarks = lookOverBackground(b);
    expect(remarks.map((r) => r.id)).toEqual(['skills', 'tool', 'abilities', 'feat', 'equipment']);
    expect(remarks.filter((r) => !r.fine), b.name).toEqual([]);
  }
});

test('a blank one lacks everything, and each remark has its step', () => {
  expect(lookOverBackground(blank)).toEqual([
    { id: 'nameless', text: 'It has no name yet.', step: 1, fine: false },
    { id: 'skills', text: 'Every included background gives 2 skills. You have none yet.', step: 2, fine: false },
    { id: 'tool', text: 'Every included background gives 1 tool. You have none yet.', step: 2, fine: false },
    { id: 'abilities', text: 'Every included background has 3 abilities to raise. You have none yet.', step: 3, fine: false },
    { id: 'feat', text: 'Every included background gives 1 knack. You have none yet.', step: 3, fine: false },
    { id: 'equipment', text: 'There is nothing in the pack yet. Every included background gives some things, or 50 GP.', step: 4, fine: false },
  ]);
});

test('too few and too many are counted', () => {
  const b = { ...soldier, skills: ['arcana'], tools: ['Abacus'] };
  expect(about(b, 'skills')[0]!.text).toBe('Every included background gives 2 skills. You have 1.');
  // The Gaming Set that is chosen on the sheet counts too.
  expect(about(b, 'tool')[0]).toMatchObject({
    text: 'You have 2 tools. Every included background gives 1, so this one may be stronger than your friends’.', fine: false,
  });
  expect(about(soldier, 'skills')[0]!.text).toBe('You have 2 skills. Every included background gives 2.');
});

test('a knack without a name is pointed out', () => {
  const b = { ...soldier, features: [{ ...soldier.features[0]!, name: ' ' }] };
  expect(about(b, 'nameless')).toEqual([{ id: 'nameless', text: 'The knack has no name yet.', step: 3, fine: false }]);
});

test('one choice of equipment is not a choice, and a blank one is nothing', () => {
  const withTexts = (...texts: string[]): Background => ({
    ...soldier,
    choices: soldier.choices.map((c) => (c.kind === 'equipment' ? { ...c, options: texts.map((text, i) => ({ id: `${i}`, name: 'A', text })) } : c)),
  });
  expect(about(withTexts('A gate', ' '), 'equipment')[0]).toMatchObject({ text: expect.stringMatching(/^There is only one set of things/), fine: false });
  expect(about(withTexts('', ' '), 'equipment')[0]!.text).toMatch(/^There is nothing in the pack yet/);
  expect(about(withTexts('A gate', '50 GP', 'A goat'), 'equipment')[0]!.fine).toBe(true);
});
