import { wordsIn, type RulesWord } from '../../../homebrew/guide/words';
import { FeatureText } from '../../FeatureText';

/** Each rules word of a text, explained. `find` has the words of a monster, which are said of "it". */
export function WordList({ text, find = wordsIn }: { text: string; find?(text: string): RulesWord[] }) {
  const words = find(text);
  if (words.length === 0) return null;
  return (
    <dl class="rules-words">
      {words.map(({ word, means }) => (
        <div key={word}>
          <dt>{word}</dt>
          <dd>{means}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Opens the words that go on the sheet, and what the rules words among them mean. */
export function WhatItMeans({ name, text }: { name: string; text: string }) {
  return (
    <details class="what-it-means">
      <summary>
        What does that mean?<span class="visually-hidden"> ({name})</span>
      </summary>
      <p class="note">Your sheet will say:</p>
      <FeatureText text={text} />
      <WordList text={text} />
    </details>
  );
}
