import { expect, test } from 'vitest';
import { LONGEST_TEXT, newHomebrew, parseHomebrew, withItem } from '../model';
import { howOftenOf } from './howOften';
import { builtIn } from '../../content';
import { BEGINNINGS, effectFor, goodFor, NUMBERS, ownFeature, SKILL_WORDS, withBeginning, type OwnIdea } from './ownIdea';

const OWN: OwnIdea = { does: 'hurt', name: 'Turnip Toss', text: 'As a Bonus Action, you throw a turnip.', often: 'few' };

test('strong things suit a few times a day, and the rest always', () => {
  expect((['hurt', 'protect', 'move', 'know', 'other'] as const).map(goodFor)).toEqual(['few', 'few', 'always', 'always', 'always']);
});

test('makes a trait from his answers', () => {
  const effect = { kind: 'bonus', target: 'speed', value: 5 } as const;
  const f = ownFeature({ ...OWN, effect });
  expect(f).toMatchObject({ name: OWN.name, text: OWN.text, level: 1, effects: [effect] });
  expect(howOftenOf(f.tracker)).toBe('few');
  expect(ownFeature(OWN).id).not.toBe(f.id);
});

test('what he leaves out isn’t there', () => {
  expect(Object.keys(ownFeature({ ...OWN, often: 'always' })).sort()).toEqual(['id', 'level', 'name', 'text']);
});

test.each(['', 'n'.repeat(200), '🎃'.repeat(100), '<b>Boo</b>'])('whatever he types is kept, and saves as version 1: %s', (typed) => {
  const f = ownFeature({ ...OWN, name: typed, text: typed });
  expect(f).toMatchObject({ name: typed, text: typed });
  const h = newHomebrew('species');
  const saved = withItem(h, { ...h.item, features: [f] });
  expect(saved.schemaVersion).toBe(1);
  expect(parseHomebrew(saved)).toEqual({ ok: true, value: saved });
});

test('each number he can pick is an ordinary effect that saves as version 1', () => {
  expect(effectFor('none')).toBeUndefined();
  // A skill still to be picked is no effect yet.
  expect(effectFor('skill')).toBeUndefined();
  expect(effectFor('skill', 'stealth')).toEqual({ kind: 'training', training: { skills: ['stealth'] } });
  for (const { id } of NUMBERS) {
    const effect = effectFor(id, 'stealth');
    const h = newHomebrew('species');
    const saved = withItem(h, { ...h.item, features: [ownFeature({ ...OWN, effect })] });
    expect(saved.schemaVersion, id).toBe(1);
    expect(parseHomebrew(saved), id).toEqual({ ok: true, value: saved });
  }
});

test('every skill has a few plain words', () => {
  expect(Object.keys(SKILL_WORDS).sort()).toEqual(builtIn.skills.map((s) => s.id).sort());
});

test('a beginning goes in front of what he wrote, in place of another beginning, and nothing he wrote is lost', () => {
  const [bonus, hit] = BEGINNINGS.hurt as [string, string];
  expect(withBeginning('', bonus)).toBe(bonus);
  expect(withBeginning(bonus, hit)).toBe(hit);
  expect(withBeginning(`${bonus}throw a turnip.`, hit)).toBe(`${hit}throw a turnip.`);
  expect(withBeginning('throw a turnip.', bonus)).toBe(`${bonus}throw a turnip.`);
  expect(withBeginning(`${bonus}throw`, bonus)).toBe(`${bonus}throw`);
  // No longer than the box holds, or it couldn't be saved.
  expect(withBeginning('n'.repeat(LONGEST_TEXT), bonus)).toHaveLength(LONGEST_TEXT);
  for (const list of Object.values(BEGINNINGS)) for (const b of list) expect(b).toMatch(/ $/);
});
