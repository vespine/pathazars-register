import { expect, test } from 'vitest';
import { STORY_TAGS, storyTagsIn, type StoryTag } from './story';

test.each<[string, StoryTag[]]>([
  ['She looked after the dragons at a zoo', ['wild', 'care']],
  ['a dragon’s DENTIST', ['care']],
  ['A lighthouse keeper', ['travel', 'care']],
  ['bakers and librarians', ['books', 'making']],
  ['<b>pirate</b>', ['fighting', 'sneaking', 'travel']],
  ['🎃 priest🎃', ['magic']],
  ['Lamplighter', []],
  ['A merchant', []],
  ['🎃', []],
  ['   ', []],
  ['', []],
])('%j taps %j', (text, tags) => expect(storyTagsIn(text)).toEqual(tags));

test('a word inside another taps nothing', () => {
  expect(storyTagsIn('A shipment of cookies, a warm farmhouse, and the songbirds')).toEqual([]);
});

test('the order is that of the tags, and each comes once', () => {
  expect(storyTagsIn('nurse, healer, priest, singer, king, sailor, forest, baker, library, thief, soldier')).toEqual(STORY_TAGS.map((t) => t.id));
});

test('the name of every tag taps that tag', () => {
  for (const { id, name } of STORY_TAGS) expect(storyTagsIn(name)).toContain(id);
});
