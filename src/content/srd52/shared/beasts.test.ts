import { expect, test } from 'vitest';
import { beasts } from './beasts';

const named = (name: string) => beasts.find((b) => b.name === name);

test('has each Beast of the SRD up to Challenge Rating 1, by name', () => {
  // Counted on pages 344 to 364, without the swarms.
  expect(beasts).toHaveLength(64);
  const names = beasts.map((b) => b.name);
  expect(names).toEqual([...names].sort());
  // Too high, a Celestial, a Monstrosity and a swarm.
  for (const name of ['Polar Bear', 'Giant Eagle', 'Giant Owl', 'Flying Snake', 'Swarm of Rats']) expect(names).not.toContain(name);
});

test('each has the level from which its rating and its flying allow it', () => {
  // One of each rating, and those that fly.
  const rows = [
    ['Rat', 'CR 0', 2],
    ['Mastiff', 'CR 1/8', 2],
    ['Wolf', 'CR 1/4', 2],
    ['Warhorse', 'CR 1/2', 4],
    ['Lion', 'CR 1', 8],
    ['Owl', 'CR 0, Fly Speed', 8],
    ['Giant Wasp', 'CR 1/2, Fly Speed', 8],
  ];
  for (const [name, text, level] of rows) expect(named(name as string), name as string).toMatchObject({ text, level });
  expect(beasts.filter((b) => b.text!.includes('Fly')).map((b) => b.name)).toEqual([
    'Bat', 'Blood Hawk', 'Eagle', 'Giant Bat', 'Giant Wasp', 'Hawk', 'Owl', 'Pteranodon', 'Raven', 'Vulture',
  ]);
});

test('ids follow the names', () => {
  expect(named('Giant Wolf Spider')!.id).toBe('giant-wolf-spider');
});
