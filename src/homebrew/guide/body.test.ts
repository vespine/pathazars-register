import { expect, test } from 'vitest';
import { builtIn } from '../../content';
import { CREATURE_TYPES, SIZES, SPEEDS, typesFor } from './body';

const spell = (name: string) => builtIn.spells.find((s) => s.name === name)!.text;

test('one of each is marked as the usual one, and is what most included species have', () => {
  const usual = (cards: { value: unknown; usual?: true }[]) => cards.filter((c) => c.usual).map((c) => c.value);
  expect(usual(CREATURE_TYPES)).toEqual(['Humanoid']);
  expect(usual(SPEEDS)).toEqual([30]);
  expect(usual(SIZES)).toEqual(['Medium']);
  expect(builtIn.species.every((s) => s.creatureType === 'Humanoid')).toBe(true);
  expect(builtIn.species.filter((s) => s.speed === 30).length).toBeGreaterThan(builtIn.species.length / 2);
  expect(builtIn.species.filter((s) => s.size === 'Small').length).toBeLessThan(builtIn.species.filter((s) => s.size !== 'Small').length);
});

test('what the cards say of spells is so', () => {
  expect(spell('Hold Person')).toContain('Choose a Humanoid');
  expect(spell('Charm Person')).toContain('One Humanoid');
  expect(spell('Speak with Animals')).toContain('communicate with Beasts');
  expect(spell('Blight')).toContain('A Plant creature automatically fails the save');
  expect(spell('Shatter')).toContain('A Construct has Disadvantage on the save');
  expect(spell('Detect Evil and Good')).toMatch(/sense the location of any .*Fey/);
});

test('the types that fit his tags come right after Humanoid, and none is left out', () => {
  const names = (list: { value: string }[]) => list.map((t) => t.value);
  expect(names(typesFor(['plant']).first).slice(0, 2)).toEqual(['Humanoid', 'Plant']);
  expect(names(typesFor(['spooky', 'made']).first).slice(0, 3)).toEqual(['Humanoid', 'Construct', 'Undead']);
  const { first, more } = typesFor([]);
  expect(first).toHaveLength(6);
  // Those of the SRD.
  expect(names([...first, ...more]).sort()).toEqual([
    'Aberration', 'Beast', 'Celestial', 'Construct', 'Dragon', 'Elemental', 'Fey', 'Fiend', 'Giant', 'Humanoid', 'Monstrosity', 'Ooze',
    'Plant', 'Undead',
  ]);
});
