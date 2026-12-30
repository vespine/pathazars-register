import { describe, expect, it } from 'vitest';
import { clatterjaw, soggyBottom } from '../test/monsters';
import { duplicateMonster, newMonster, parseMonster, type Monster, type Part } from './model';

type Raw = Record<string, unknown>;
const bite: Part = { id: 'bite', name: 'Bite', text: '', attack: { kind: 'melee', damageType: 'Piercing', share: 'usual' } };
const withAttack = (change: Raw) => ({ actions: [{ ...bite, attack: { ...bite.attack, ...change } }] });

describe('parseMonster', () => {
  it('gives back a new, a nearly empty and a full one as they are', () => {
    for (const m of [newMonster(), soggyBottom(), clatterjaw()]) {
      const parsed = parseMonster(JSON.parse(JSON.stringify(m)));
      expect(parsed).toEqual(m);
      expect(JSON.stringify(parsed)).toBe(JSON.stringify(m));
    }
  });

  it('a new one is a Medium Beast of danger 1/4 with Speed 30, and an id of its own', () => {
    const m = newMonster();
    expect(m).toMatchObject({ size: 'Medium', type: 'Beast', danger: '1/4', speeds: { walk: 30 }, name: '' });
    expect(m.id).toMatch(/^mon-/);
    expect(newMonster().id).not.toBe(m.id);
  });

  it('gives a fresh copy, without what it does not know', () => {
    const m = clatterjaw();
    const raw = structuredClone(m) as unknown as Raw & Monster;
    raw.extra = 1;
    Object.assign(raw.secret, { extra: 1 });
    Object.assign(raw.own.scores!, { luck: 18 });
    Object.assign(raw.actions[0]!, { extra: 1 });
    Object.assign(raw.actions[0]!.attack!, { extra: 1 });
    const parsed = parseMonster(raw) as Monster;
    expect(parsed).toEqual(m);
    parsed.secret.truth = 'changed';
    parsed.actions[0]!.attack!.own!.toHit = 1;
    expect([raw.secret.truth, raw.actions[0]!.attack!.own!.toHit]).toEqual([m.secret.truth, 9]);
  });

  it('takes HTML for text', () => {
    const name = '<img src=x onerror=alert(1)>';
    expect(parseMonster(soggyBottom({ name }))).toMatchObject({ name });
  });

  it('calls a later version newer, whatever else is wrong with it', () => {
    expect(parseMonster({ schemaVersion: 2 })).toBe('newer');
    expect(parseMonster({ ...soggyBottom(), schemaVersion: 7, danger: 99 })).toBe('newer');
  });

  it('keeps to its limits exactly', () => {
    const most = {
      name: 'x'.repeat(200), look: 'x'.repeat(20_000), skills: Array(200).fill('stealth'),
      traits: Array.from({ length: 50 }, (_, i) => ({ ...bite, id: `${i}` })),
      own: { armorClass: 99, hitPoints: '999d20 + 9999', scores: { str: 30, con: 1 }, attacks: 20 },
      speeds: { walk: 0, fly: 999 },
      ...withAttack({ own: { toHit: -99, dc: 99, dice: '7' }, reach: 999 }),
    };
    expect(parseMonster({ ...soggyBottom(), ...most })).toEqual({ ...soggyBottom(), ...most });
  });

  it.each<[string, unknown]>([
    ['nothing', undefined], ['null', null], ['a list', []], ['text', 'Clatterjaw'],
  ])('refuses %s', (_, raw) => expect(parseMonster(raw)).toBe('invalid'));

  it.each<[string, Raw]>([
    ['no version', { schemaVersion: undefined }],
    ['version 0', { schemaVersion: 0 }],
    ['version 1.5', { schemaVersion: 1.5 }],
    ['the id of a character', { id: crypto.randomUUID() }],
    ['the id of homebrew', { id: 'hb-a' }],
    ['an id with a colon', { id: 'mon-a:b' }],
    ['a bad date', { updatedAt: 'yesterday' }],
    ['a name that is too long', { name: 'x'.repeat(201) }],
    ['a name that is not text', { name: 7 }],
    ['a look that is too long', { look: 'x'.repeat(20_001) }],
    ['no secret', { secret: undefined }],
    ['half a secret', { secret: { truth: '', tell: '' } }],
    ['a size of its own', { size: 'Enormous' }],
    ['a type of its own', { type: 'Sandwich' }],
    ['a danger of 99', { danger: '99' }],
    ['a danger that is a number', { danger: 1 }],
    ['a danger from the prototype', { danger: 'constructor' }],
    ['a nudge of 2', { nudges: { tough: 2, hits: 0, armor: 0 } }],
    ['Armor Class of a million', { own: { armorClass: 1_000_000 } }],
    ['a million dice', { own: { hitPoints: '1000000d12' } }],
    ['a million Hit Points', { own: { hitPoints: '1000000' } }],
    ['Hit Points that are no roll', { own: { hitPoints: 'lots' } }],
    ['no dice at all', { own: { hitPoints: '0d6' } }],
    ['a score of 31', { own: { scores: { str: 31 } } }],
    ['a score of 0', { own: { scores: { str: 0 } } }],
    ['21 attacks', { own: { attacks: 21 } }],
    ['half an attack', { own: { attacks: 0.5 } }],
    ['no walking Speed', { speeds: { fly: 30 } }],
    ['a Speed of a million', { speeds: { walk: 1_000_000 } }],
    ['a Speed of NaN', { speeds: { walk: NaN } }],
    ['a kind of hurt of its own', { shrugsOff: { resists: ['Tickling'], immune: [], hates: [], conditions: [] } }],
    ['a skill that there is not', { skills: ['juggling'] }],
    ['a list with holes', { skills: Array(3) }],
    ['traits that are not a list', { traits: {} }],
    ['51 traits', { traits: Array.from({ length: 51 }, (_, i) => ({ ...bite, id: `${i}` })) }],
    ['two parts with one id', { traits: [bite], reactions: [bite] }],
    ['a part without an id', { actions: [{ name: '', text: '' }] }],
    ['a part twice a day', { actions: [{ ...bite, often: 'twice' }] }],
    ['an attack by post', withAttack({ kind: 'letter' })],
    ['an attack of a huge share', withAttack({ share: 'huge' })],
    ['a bonus to hit of a million', withAttack({ own: { toHit: 1_000_000 } })],
    ['damage of a million', withAttack({ own: { dice: '1d6 + 1000000' } })],
    ['a square area', withAttack({ area: { shape: 'square', feet: 5 } })],
    ['a save of luck', withAttack({ save: 'luck' })],
  ])('refuses %s', (_, change) => {
    expect(parseMonster({ ...soggyBottom(), ...change })).toBe('invalid');
  });
});

it('a duplicate is a second monster just like the first, that can be saved and changed', () => {
  const original = clatterjaw();
  const copy = duplicateMonster(original);
  expect(copy).toEqual({ ...original, id: copy.id, name: 'Clatterjaw (copy)', createdAt: copy.createdAt, updatedAt: copy.updatedAt });
  expect(copy.id).not.toBe(original.id);
  copy.actions[0]!.name = 'Nibble';
  expect(original.actions[0]!.name).toBe('Bite');
  expect(parseMonster(duplicateMonster(clatterjaw({ name: 'W'.repeat(200) })))).toMatchObject({ name: `${'W'.repeat(193)} (copy)` });
  expect(duplicateMonster(clatterjaw({ name: ' ' })).name).toBe('');
});
