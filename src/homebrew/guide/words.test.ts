import { expect, test } from 'vitest';
import { IDEAS, textOf } from './ideas';
import { RULES_WORDS, wordsIn } from './words';

const found = (text: string) => wordsIn(text).map((w) => w.word);

test('the rules words of a text, once each and in the same order every time', () => {
  expect(found('As a Bonus Action, make two saving throws. Another Bonus Action.')).toEqual(['Bonus Action', 'Saving throw']);
  expect(found('You have proficiency in Stealth. Your Proficiency Bonus.')).toEqual(['Proficiency']);
  expect(found('You take a Reaction. You have Resistance to Fire damage until a Long Rest.')).toEqual(['Reaction', 'Resistance', 'Long Rest']);
  expect(found('The target has Disadvantage.')).toEqual([]);
  expect(found('The target has Advantage.')).toEqual(['Advantage']);
  expect(found('')).toEqual([]);
});

test('each is explained in one sentence, and is in at least one idea', () => {
  for (const { word, means } of RULES_WORDS) {
    expect(means, word).toMatch(/^[^.!?]+\.$/);
    expect(IDEAS.some((i) => found(textOf(i)).includes(word)), word).toBe(true);
  }
});
