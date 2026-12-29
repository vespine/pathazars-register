import { describe, expect, test } from 'vitest';
import { builtIn } from '../../content';
import type { Feature, Species } from '../../rules/types';
import { copyOf, newHomebrew } from '../model';
import { featureOf, IDEAS } from './ideas';
import { trackerFor } from './howOften';
import { lookOver } from './lookOver';

const trait = (id: string, change: Partial<Feature> = {}): Feature => ({ id, name: `Trait ${id}`, level: 1, text: 'Words.', ...change });
const three = [trait('a'), trait('b'), trait('c')];
const species = (features: Feature[], speed = 30): Species => ({ ...(newHomebrew('species').item as Species), name: 'Turnipfolk', features, speed });
const remarks = (id: string, s: Species) => lookOver(s).filter((r) => r.id === id);
const many = (n: number) => species(Array.from({ length: n }, (_, i) => trait(`t${i}`)));

describe('how many traits', () => {
  test.each([
    [0, 'You have no traits so far. The included species have 3 to 5.', false],
    [1, 'You have 1 trait so far. The included species have 3 to 5.', false],
    [2, 'You have 2 traits so far. The included species have 3 to 5.', false],
    [3, 'You have 3 traits. The included species have 3 to 5.', true],
    [5, 'You have 5 traits. The included species have 3 to 5.', true],
    [6, 'You have 6 traits. The included species have 3 to 5, so this one may be stronger than your friends’.', false],
  ])('%i', (n, text, fine) => expect(lookOver(many(n))).toEqual([{ id: 'count', text, fine }]));

  test('3 to 5, and a Speed of 30 or 35, is what the included species really have', () => {
    const counts = builtIn.species.map((s) => s.features.length);
    expect([Math.min(...counts), Math.max(...counts)]).toEqual([3, 5]);
    expect(new Set(builtIn.species.map((s) => s.speed))).toEqual(new Set([30, 35]));
  });
});

test('each trait without a name', () => {
  const s = species([trait('a'), trait('b', { name: '' }), trait('c', { name: '  ' })]);
  const text = 'One trait has no name yet.';
  expect(remarks('nameless', s)).toEqual([
    { id: 'nameless', text, featureId: 'b', fine: false },
    { id: 'nameless', text, featureId: 'c', fine: false },
  ]);
});

describe('dice without a limit', () => {
  const punch = trait('p', { name: 'Fire Punch', text: 'You deal 2d6 Fire damage.' });
  const limits = (f: Feature) => remarks('limit', species([...three, f]));

  test('is remarked on', () => {
    const text = 'Fire Punch rolls dice and can be used all the time. Strong things usually have a limit.';
    expect(limits(punch)).toEqual([{ id: 'limit', text, featureId: 'p', fine: false }]);
    expect(limits({ ...punch, text: 'Roll d8.' })).toHaveLength(1);
    expect(limits({ ...punch, name: '' })[0]!.text).toMatch(/^Unnamed trait rolls dice/);
  });

  test('but not with a limit, or without dice', () => {
    expect(limits({ ...punch, tracker: trackerFor('once') })).toEqual([]);
    expect(limits({ ...punch, text: 'A D20 Test, the word add2d6x, and 26 turnips.' })).toEqual([]);
  });

  test('nor for our own ideas, until he changes their words', () => {
    for (const idea of IDEAS) expect(limits(featureOf(idea)), idea.name).toEqual([]);
    const claws = featureOf(IDEAS.find((i) => i.name === 'Claws')!);
    expect(limits({ ...claws, name: 'Turnip Claws' })).toEqual([]);
    expect(limits({ ...claws, text: claws.text.replace('1d6', '6d6') })).toHaveLength(1);
  });

  test('nor for any included species, or a copy of one', () => {
    for (const s of builtIn.species) {
      for (const each of [s, copyOf('species', s).item as Species]) {
        expect(lookOver(each).filter((r) => !r.fine), s.name).toEqual([]);
      }
    }
  });
});

test('a Speed far from the included ones', () => {
  const speeds = [0, 20, 25, 30, 35, 40];
  expect(speeds.filter((n) => remarks('speed', species(three, n)).length > 0)).toEqual([0, 20, 40]);
  expect(remarks('speed', species(three, 40))).toEqual([
    { id: 'speed', text: 'The included species have a Speed of 30 or 35.', fine: false },
  ]);
});

test('a d20 alone needs no limit', () => {
  const trait = { id: 'a', name: 'Keen', level: 1, text: 'Reroll the d20 when you roll a 1.' };
  const turnipfolk = { ...builtIn.species[0]!, speed: 30, features: [trait] };
  expect(lookOver(turnipfolk).map((r) => r.id)).toEqual(['count']);
  expect(lookOver({ ...turnipfolk, features: [{ ...trait, text: 'It deals 1d6 damage.' }] }).map((r) => r.id)).toEqual(['count', 'limit']);
});
