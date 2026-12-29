import { expect, test } from 'vitest';
import { TAGS, tagsIn, type Tag } from './tags';

test.each<[string, Tag[]]>([
  ['A GHOSTLY turnip', ['spooky', 'plant']],
  ['turnips', ['plant']],
  ['Wolves, foxes and leaves', ['plant', 'animal', 'sneaky']],
  ['A cat’s claws', ['animal']],
  ['🎃👻 ghost🎃', ['spooky']],
  ['<b>robot</b>', ['made']],
  ['Turnipfolk', []],
  ['🎃', []],
  ['   ', []],
  ['', []],
])('%j taps %j', (text, tags) => expect(tagsIn(text)).toEqual(tags));

test('a word inside another taps nothing', () => {
  expect(tagsIn('A catalogue of planets, a batch of beards, and the constructor')).toEqual([]);
});

test('the order is that of the tags, whatever order he writes in, and each comes once', () => {
  expect(tagsIn('friendly friend, a magic, clever, quick, tough, sneaky animal plant made spooky')).toEqual(TAGS.map((t) => t.id));
});

test('the name of every tag taps that tag', () => {
  for (const { id, name } of TAGS) expect(tagsIn(name)).toContain(id);
});
