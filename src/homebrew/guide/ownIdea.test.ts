import { expect, test } from 'vitest';
import { newHomebrew, parseHomebrew, withItem } from '../model';
import { howOftenOf } from './howOften';
import { goodFor, ownFeature, type OwnIdea } from './ownIdea';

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
