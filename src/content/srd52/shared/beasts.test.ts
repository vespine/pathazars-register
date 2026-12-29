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

/** Every rating as printed in the stat blocks, with the level that the Beast Shapes table asks for. */
const RATINGS: [rating: string, level: number, names: string[]][] = [
  ['0', 2, [
    'Baboon', 'Badger', 'Bat', 'Cat', 'Crab', 'Deer', 'Eagle', 'Frog', 'Giant Fire Beetle', 'Goat', 'Hawk',
    'Hyena', 'Jackal', 'Lizard', 'Octopus', 'Owl', 'Piranha', 'Rat', 'Raven', 'Scorpion', 'Seahorse',
    'Spider', 'Vulture', 'Weasel',
  ]],
  ['1/8', 2, [
    'Blood Hawk', 'Camel', 'Giant Crab', 'Giant Rat', 'Giant Weasel', 'Mastiff', 'Mule', 'Pony',
    'Venomous Snake',
  ]],
  ['1/4', 2, [
    'Boar', 'Constrictor Snake', 'Draft Horse', 'Elk', 'Giant Badger', 'Giant Bat', 'Giant Centipede',
    'Giant Frog', 'Giant Lizard', 'Giant Venomous Snake', 'Giant Wolf Spider', 'Panther', 'Pteranodon',
    'Riding Horse', 'Wolf',
  ]],
  ['1/2', 4, [
    'Ape', 'Black Bear', 'Crocodile', 'Giant Goat', 'Giant Seahorse', 'Giant Wasp', 'Reef Shark', 'Warhorse',
  ]],
  ['1', 8, [
    'Brown Bear', 'Dire Wolf', 'Giant Hyena', 'Giant Octopus', 'Giant Spider', 'Giant Toad', 'Lion', 'Tiger',
  ]],
];
/** Those with a Fly Speed in their stat block. */
const FLIERS = ['Bat', 'Blood Hawk', 'Eagle', 'Giant Bat', 'Giant Wasp', 'Hawk', 'Owl', 'Pteranodon', 'Raven', 'Vulture'];

test('each of the 64 has its rating, whether it flies, and the level those allow it from', () => {
  const rows = RATINGS.flatMap(([rating, level, names]) =>
    names.map((name): [string, string, number] =>
      FLIERS.includes(name) ? [name, `CR ${rating}, Fly Speed`, 8] : [name, `CR ${rating}`, level],
    ),
  );
  expect(beasts.map((b) => [b.name, b.text, b.level])).toEqual(rows.sort(([a], [b]) => (a < b ? -1 : 1)));
});

test('ids follow the names', () => {
  expect(named('Giant Wolf Spider')!.id).toBe('giant-wolf-spider');
});
