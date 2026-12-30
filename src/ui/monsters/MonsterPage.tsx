import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Monster } from '../../monsters/model';
import { forEveryone, forTheDungeonMaster, type ForEveryone } from '../../monsters/page';
import { PictureOr } from '../home/Pinned';
import { postMonster, SECRET_INSIDE } from '../postCopy';
import { PrintButton } from '../PrintButton';
import { RecordBar } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { changeMonsterHref, MONSTERS_HREF } from '../useRoute';
import { PrintBlock, PrintPoster } from './PrintMonster';
import { BlockParts, BlockTop, Secret } from './StatBlock';
import { useMonsterPicture, type MonsterPicture } from './useMonsterPicture';

const BACK = { href: MONSTERS_HREF, words: 'Back to the catalogue' };

/** A monster's page in the catalogue. It opens on the side for everyone each time, so the other is never remembered. */
export function MonsterPage({ monster, warning }: { monster: Monster; warning: ComponentChildren }) {
  const [side, setSide] = useState<'everyone' | 'dungeonMaster'>('everyone');
  const picture = useMonsterPicture(monster);
  const page = forEveryone(monster);
  const turn = (to: typeof side, words: string) => (
    <button type="button" aria-pressed={side === to} onClick={() => setSide(to)}>
      {words}
    </button>
  );
  return (
    <>
      <p class="motto">
        <strong>Phineas's Monster Catalogue.</strong> <em>No refunds.</em>
      </p>
      <div class="page-view">
        <RecordBar warning={warning} back={BACK} post={() => postMonster(monster)} beforePosting={SECRET_INSIDE}>
          <a class="button" href={changeMonsterHref(monster.id)}>
            Change it
          </a>
          <PrintButton name={side === 'everyone' ? page.name : `${page.name} (for the Dungeon Master)`} what="monster" />
        </RecordBar>
        <div class="sides" role="group" aria-label="Side of the page">
          {turn('everyone', 'For everyone')}
          {turn('dungeonMaster', 'For the Dungeon Master')}
        </div>
        {/* Only the side that he has chosen is ever made. */}
        {side === 'everyone' ? (
          <EveryonesSide page={page} {...picture} heading={<ScreenHeading>{page.name}</ScreenHeading>} />
        ) : (
          <DungeonMastersSide monster={monster} heading={<ScreenHeading>{page.name}</ScreenHeading>} />
        )}
      </div>
      {side === 'everyone' ? <PrintPoster page={page} {...picture} /> : <PrintBlock block={forTheDungeonMaster(monster)} />}
    </>
  );
}

export interface SideForEveryone extends MonsterPicture {
  page: ForEveryone;
}
interface OnScreen {
  heading: ComponentChildren;
  /** What the page is called, where that isn't its heading. */
  label?: string;
}

export function EveryonesSide({ page, heading, label, ...picture }: SideForEveryone & OnScreen) {
  const { name, look, pitch } = page;
  return (
    <article class="leaf" aria-label={label}>
      <div class="frame">
        <PictureOr name={name} {...picture} />
      </div>
      {heading}
      <p class={look ? 'look' : 'look none'}>{look || 'Nobody has described it yet.'}</p>
      {pitch && (
        <figure class="pitch">
          <blockquote>{pitch}</blockquote>
          <figcaption>Phineas</figcaption>
        </figure>
      )}
    </article>
  );
}

export function DungeonMastersSide({ monster, heading, label }: { monster: Monster } & OnScreen) {
  const block = forTheDungeonMaster(monster);
  return (
    <article class="leaf stat-block" aria-label={label}>
      {heading}
      <p class="kind">{block.kind}</p>
      <Secret secret={block.secret} />
      <div class="block-columns">
        <BlockTop block={block} />
        <BlockParts block={block} />
      </div>
    </article>
  );
}
