import { expect, test } from 'vitest';
import { artisansTools, gamingSets, musicalInstruments } from './tools';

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

test('gives every tool its own id', () => {
  const ids = [...artisansTools, ...musicalInstruments, ...gamingSets].map((o) => o.id);
  expect(new Set(ids).size).toBe(ids.length);
});
