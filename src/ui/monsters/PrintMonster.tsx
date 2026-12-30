// The paper copies of a monster's page. Hidden on screen; print.css shows the one that is there, and nothing else.

import { ATTRIBUTION, DISCLAIMER } from '../../content/attribution';
import type { StatBlock } from '../../monsters/page';
import { PictureOr } from '../home/Pinned';
import type { SideForEveryone } from './MonsterPage';
import { posterFit } from './posterFit';
import { BlockParts, BlockTop, Secret } from './StatBlock';

/** One page, to hold up at the table. */
export function PrintPoster({ page, ...picture }: SideForEveryone) {
  const { name, look, pitch } = page;
  const fit = posterFit(page);
  return (
    <article
      class={fit.onePage ? 'print-sheet print-poster' : 'print-sheet print-poster print-poster-long'}
      style={{ '--name': `${fit.name}pt`, '--words': `${fit.words}pt` }}
      hidden
    >
      <p class="print-shop">Phineas's Monster Catalogue</p>
      <h2>{name}</h2>
      <div class="print-picture">
        <PictureOr name={name} {...picture} />
      </div>
      {look && <p class="print-look">{look}</p>}
      {pitch && (
        <div class="print-pitch">
          <p>{pitch}</p>
          <p class="print-by">Phineas</p>
        </div>
      )}
      <p class="print-terms">Slightly used. No refunds.</p>
    </article>
  );
}

/** As many pages as it needs. */
export const PrintBlock = ({ block }: { block: StatBlock }) => (
  <article class="print-sheet print-block" hidden>
    <h2>{block.name}</h2>
    <p class="kind">{block.kind}. For the Dungeon Master.</p>
    {block.secret.length > 0 && <Secret secret={block.secret} />}
    <div class="block-columns">
      <BlockTop block={block} />
      <BlockParts block={block} />
    </div>
    <footer>
      {ATTRIBUTION} {DISCLAIMER}
    </footer>
  </article>
);
