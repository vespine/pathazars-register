import type { Part } from '../../../monsters/model';
import type { Numbers } from '../../../monsters/numbers';
import { statPart } from '../../../monsters/page';
import { monsterWordsIn } from '../../../monsters/guide/words';
import { WordList } from '../../homebrew/guide/WhatItMeans';
import { BlockPart } from '../StatBlock';

/** Opens what the page says of something it does or has, with its numbers, and what the rules words among that mean. */
export function MonsterMeans({ part, what, numbers }: { part: Part; what: string; numbers: Numbers }) {
  const shown = statPart(part, what, numbers);
  const words = [...shown.rule.map(({ label, text }) => `${label}: ${text}`), shown.text].join(' ');
  return (
    <details class="what-it-means">
      <summary>
        What does that mean?<span class="visually-hidden"> ({part.name.trim() || shown.name})</span>
      </summary>
      <p class="note">Its page will say:</p>
      <BlockPart part={shown} />
      <WordList text={words} find={monsterWordsIn} />
    </details>
  );
}
