import { expect, test } from 'vitest';
import { builtIn } from '../../index';
import type { Choice, ContentItem, Effect } from '../../../rules/types';
import { allTools, artisansTools, gamingSets, musicalInstruments } from './tools';

const names = (options: { name: string }[]) => options.map((o) => o.name);

test('lists the 17 Artisan’s Tools', () => {
  expect(names(artisansTools)).toEqual([
    'Alchemist’s Supplies', 'Brewer’s Supplies', 'Calligrapher’s Supplies', 'Carpenter’s Tools',
    'Cartographer’s Tools', 'Cobbler’s Tools', 'Cook’s Utensils', 'Glassblower’s Tools', 'Jeweler’s Tools',
    'Leatherworker’s Tools', 'Mason’s Tools', 'Painter’s Supplies', 'Potter’s Tools', 'Smith’s Tools',
    'Tinker’s Tools', 'Weaver’s Tools', 'Woodcarver’s Tools',
  ]);
});

test('lists the 10 Musical Instruments', () => {
  expect(names(musicalInstruments)).toEqual(
    ['Bagpipes', 'Drum', 'Dulcimer', 'Flute', 'Horn', 'Lute', 'Lyre', 'Pan Flute', 'Shawm', 'Viol']
      .map((n) => `Musical Instrument (${n})`),
  );
});

test('lists the 4 Gaming Sets', () => {
  expect(gamingSets.map((o) => o.id)).toEqual(['dice', 'dragonchess', 'playing-cards', 'three-dragon-ante']);
});

test('lists every tool, each with an id of its own', () => {
  expect(names(allTools.slice(17, 23))).toEqual([
    'Disguise Kit', 'Forgery Kit', 'Herbalism Kit', 'Navigator’s Tools', 'Poisoner’s Kit', 'Thieves’ Tools',
  ]);
  expect(allTools).toEqual(expect.arrayContaining([...artisansTools, ...musicalInstruments, ...gamingSets]));
  expect(allTools).toHaveLength(37);
  expect(new Set(allTools.map((o) => o.id)).size).toBe(37);
});

test('every tool that anything gives or offers is one of these, by exact name', () => {
  const inChoices = (choices: Choice[]): string[] =>
    choices.flatMap((c) => [
      ...(c.kind === 'tool' ? names(c.options) : []),
      ...c.options.flatMap((o) => [...inEffects(o.effects), ...inChoices(o.choices ?? [])]),
    ]);
  const inEffects = (effects: Effect[] = []): string[] =>
    effects.flatMap((e) => (e.kind === 'training' ? (e.training.tools ?? []) : []));
  const { species, classes, subclasses, backgrounds } = builtIn;
  const items: ContentItem[] = [...species, ...classes, ...subclasses, ...backgrounds];
  const given = [
    ...[...classes, ...backgrounds].flatMap((i) => i.tools),
    ...items.flatMap((i) => [...inChoices(i.choices), ...i.features.flatMap((f) => [...inEffects(f.effects), ...inChoices(f.choices ?? [])])]),
  ];
  expect(given).toEqual(expect.arrayContaining(['Thieves’ Tools', 'Herbalism Kit', 'Calligrapher’s Supplies']));
  expect(given.filter((name) => !names(allTools).includes(name))).toEqual([]);
});
