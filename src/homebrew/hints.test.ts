// Every hint against the included content that it speaks of.
import { expect, test } from 'vitest';
import { builtIn } from '../content';
import type { Background, ClassDef, Species, Subclass } from '../rules/types';
import { ABILITY_NAMES } from '../ui/format';
import { HINTS, lookUp, type Example, type HomebrewHintId } from './hints';

const all = Object.entries(HINTS).flatMap(([id, { examples }]) => examples.map((e) => [id, e] as const));
const places = (id: HomebrewHintId) => HINTS[id].examples.map((e) => e.featureId ?? e.itemId);
const whys = <T>(id: HomebrewHintId): [T, string][] => HINTS[id].examples.map((e) => [lookUp(e).item as T, e.why]);
const abilityNames = (ids: string[]) => ids.map((id) => new Map<string, string>(ABILITY_NAMES).get(id)).join(', ');

test.each(all)('%s: its example is included: %j', (_, e: Example) => {
  const { item, feature } = lookUp(e);
  expect(item.id).toBe(e.itemId);
  expect(feature?.id).toBe(e.featureId);
  expect(e.why).not.toBe('');
});

test('something that isn’t included is not passed over in silence', () => {
  expect(() => lookUp({ kind: 'species', itemId: 'dwarf', featureId: 'luck', why: '' })).toThrow('dwarf');
});

test('has the examples that were asked for', () => {
  expect(places('traits')).toEqual(['dwarven-toughness', 'luck', 'breath-weapon']);
  expect(places('counter')).toEqual(['relentless-rage', 'greater-divine-intervention']);
  expect(places('uses')).toEqual(['breath-weapon', 'relentless-endurance', 'rage']);
  expect(places('bonus')).toEqual(['dwarven-toughness']);
  expect(places('training')).toEqual(['keen-senses']);
  expect(places('pick')).toEqual(['giant-ancestry', 'fighting-style']);
  expect(places('grows')).toEqual(['breath-weapon', 'sneak-attack']);
  expect(places('hitDie')).toEqual(['wizard', 'barbarian']);
});

test('what is said of each example is what the content says', () => {
  for (const [s, why] of whys<Species>('size')) expect(why).toBe(s.size);
  for (const [s, why] of whys<Species>('speed')) expect(why).toBe(`${s.speed} feet`);
  for (const [b, why] of whys<Background>('abilityScores')) {
    expect(why).toBe(b.choices.find((c) => c.kind === 'abilityBoost')!.options.map((o) => o.name).join(', '));
  }
  for (const [b, why] of whys<Background>('backgroundSkills')) {
    expect(why).toBe(b.skills.map((id) => builtIn.skills.find((s) => s.id === id)!.name).join(', '));
  }
  for (const [i, why] of whys<Background | ClassDef>('tool')) expect(why).toBe(i.tools.join(', '));
  for (const [i, why] of whys<Background | ClassDef>('equipment')) {
    const { options } = i.choices.find((c) => c.kind === 'equipment')!;
    const [things, money] = why.split(', or ');
    for (const thing of things!.replace(/\ba /g, '').split(' and ')) expect(options[0]!.text).toContain(thing);
    expect(options.at(-1)!.text).toBe(money);
  }
  for (const [c, why] of whys<ClassDef>('hitDie')) expect(why).toBe(`d${c.hitDie}`);
  for (const [c, why] of whys<ClassDef>('saves')) expect(why).toBe(abilityNames(c.saves));
  for (const [c, why] of whys<ClassDef>('weapons')) expect(why).toBe(c.weapons.join(', '));
  expect(whys<ClassDef>('armor').map(([c, why]) => [why, c.armor, c.shields])).toEqual([
    ['all of it', ['light', 'medium', 'heavy'], true], ['none', [], false],
  ]);
  for (const [c, why] of whys<ClassDef>('classSkills')) {
    const { count, options } = c.choices.find((x) => x.kind === 'skill')!;
    expect(why).toBe(`${count[1]} from ${options.length}`);
  }
  for (const [c, why] of whys<ClassDef>('suggestedScores')) {
    const [ability, score] = Object.entries(c.suggestedScores!).sort((a, b) => b[1] - a[1])[0]!;
    expect(why).toBe(`${score} in ${abilityNames([ability])}`);
  }
  for (const [s, why] of whys<Subclass>('parentClass')) expect(why).toBe(builtIn.classes.find((c) => c.id === s.classId)!.name);
  for (const { why, ...e } of HINTS.grows.examples) {
    const [[, first], [level, second]] = Object.entries(lookUp(e as Example).feature!.column!.values) as [[string, string], [string, string]];
    expect(why).toBe(`${first}, then ${second} at level ${level}`);
  }
  for (const e of HINTS.levels.examples) expect(lookUp(e).feature!.level).toBe(1);
});

test('what is said of the included ones as a whole is true', () => {
  const { species, classes } = builtIn;
  const counts = species.map((s) => s.features.length);
  expect(HINTS.traits.text).toContain(`${Math.min(...counts)} to ${Math.max(...counts)}`);
  expect(species.every((s) => s.creatureType === 'Humanoid')).toBe(true);
  expect(JSON.stringify(builtIn.spells.find((s) => s.name === 'Hold Person'))).toMatch(/Humanoid/);
  expect(species.filter((s) => s.size === 'Medium').length).toBeGreaterThan(species.length / 2);
  const picked = classes.map((c) => c.choices.find((x) => x.kind === 'skill')!.count[1]);
  expect(picked.filter((n) => n === 2).length).toBeGreaterThan(classes.length / 2);
});
