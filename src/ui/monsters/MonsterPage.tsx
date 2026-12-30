import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Picture } from '../../character/picture';
import type { Monster } from '../../monsters/model';
import { forEveryone, forTheDungeonMaster, type ForEveryone } from '../../monsters/page';
import { readPictures } from '../../storage/db';
import type { Figure } from '../home/Shadow';
import { PictureOr } from '../home/Pinned';
import { usePictureUrls } from '../home/usePictureUrls';
import { postMonster, SECRET_INSIDE } from '../postCopy';
import { PrintButton } from '../PrintButton';
import { RecordBar } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { useOnReturn } from '../useOnReturn';
import { changeMonsterHref, MONSTERS_HREF } from '../useRoute';
import { PrintBlock, PrintPoster } from './PrintMonster';
import { shadowOf } from './shadows';
import { BlockParts, BlockTop, Secret } from './StatBlock';

const BACK = { href: MONSTERS_HREF, words: 'Back to the catalogue' };

/** A monster's page in the catalogue. It opens on the side for everyone each time, so the other is never remembered. */
export function MonsterPage({ monster, warning }: { monster: Monster; warning: ComponentChildren }) {
  const [side, setSide] = useState<'everyone' | 'dungeonMaster'>('everyone');
  const { urlOf, onBroken } = usePictureUrls(useOnlyPicture(monster.id));
  const page = forEveryone(monster);
  const picture = { picture: urlOf(monster.id), onBroken, figure: shadowOf(monster) };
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
        {side === 'everyone' ? <EveryonesSide page={page} {...picture} /> : <DungeonMastersSide monster={monster} />}
      </div>
      {side === 'everyone' ? <PrintPoster page={page} {...picture} /> : <PrintBlock block={forTheDungeonMaster(monster)} />}
    </>
  );
}

/** Just this one's, once it has been read. If it can't be, that is as good as none. */
function useOnlyPicture(id: string): Map<string, Picture> | undefined {
  const [pictures, setPictures] = useState<Map<string, Picture>>();
  const read = () =>
    void readPictures().then(
      (all) => setPictures(new Map([...all].filter(([of]) => of === id))),
      () => setPictures((known) => known ?? new Map()),
    );
  useEffect(read, [id]);
  useOnReturn(read);
  return pictures;
}

export interface SideForEveryone {
  page: ForEveryone;
  picture: string | null | undefined;
  onBroken(url: string): void;
  figure: Figure;
}

function EveryonesSide({ page, ...picture }: SideForEveryone) {
  const { name, look, pitch } = page;
  return (
    <article class="leaf">
      <div class="frame">
        <PictureOr name={name} {...picture} />
      </div>
      <ScreenHeading>{name}</ScreenHeading>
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

function DungeonMastersSide({ monster }: { monster: Monster }) {
  const block = forTheDungeonMaster(monster);
  return (
    <article class="leaf stat-block">
      <ScreenHeading>{block.name}</ScreenHeading>
      <p class="kind">{block.kind}</p>
      <Secret secret={block.secret} />
      <div class="block-columns">
        <BlockTop block={block} />
        <BlockParts block={block} />
      </div>
    </article>
  );
}
