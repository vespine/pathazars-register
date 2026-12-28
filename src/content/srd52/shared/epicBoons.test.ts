import { expect, test } from 'vitest';
import { epicBoon } from './epicBoons';

const feature = epicBoon('Fighter', 'Boon of Combat Prowess');
const boons = feature.choices![0]!.options;
const forCasters = epicBoon('Bard', 'Boon of Spell Recall', { spellcasting: true }).choices![0]!.options;

test('is a level 19 feature that names its class and recommends a boon', () => {
  expect(feature).toMatchObject({ id: 'epic-boon', name: 'Epic Boon', level: 19 });
  expect(feature.text).toBe(
    'You gain an Epic Boon feat (see “Feats”) or another feat of your choice for which you qualify. Boon of Combat Prowess is recommended.',
  );
  expect(feature.choices).toHaveLength(1);
  expect(feature.choices![0]).toMatchObject({
    id: 'epic-boon', label: 'Fighter Epic Boon', kind: 'plain', count: { 1: 1 },
  });
});

test('offers every boon that needs no spells', () => {
  expect(boons.map((o) => [o.id, o.name])).toEqual([
    ['combat-prowess', 'Boon of Combat Prowess'],
    ['dimensional-travel', 'Boon of Dimensional Travel'],
    ['fate', 'Boon of Fate'],
    ['irresistible-offense', 'Boon of Irresistible Offense'],
    ['night-spirit', 'Boon of the Night Spirit'],
    ['truesight', 'Boon of Truesight'],
  ]);
});

test('offers a class with spellcasting Boon of Spell Recall too', () => {
  expect(forCasters.filter((o) => o.id !== 'spell-recall')).toEqual(boons);
  // Where the rules have it.
  expect(forCasters.map((o) => o.id).slice(3, 6)).toEqual(['irresistible-offense', 'spell-recall', 'night-spirit']);
});

test.each(forCasters.map((o) => [o.name, o] as const))('%s raises one score by 1, to 30 at most', (name, o) => {
  const anyAbility = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  expect(o.choices).toHaveLength(1);
  const [score] = o.choices!;
  expect(score).toMatchObject({
    id: 'ability-score', label: `${name} ability score`, kind: 'abilityBoost', count: { 1: 1 }, max: 30,
  });
  const some: Record<string, string[]> = { 'irresistible-offense': ['str', 'dex'], 'spell-recall': ['int', 'wis', 'cha'] };
  expect(score!.options.map((a) => a.id)).toEqual(some[o.id] ?? anyAbility);
});
