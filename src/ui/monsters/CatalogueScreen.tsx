import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { dangerWords } from '../../monsters/byDanger';
import { duplicateMonster, monsterName, newMonster, type Monster } from '../../monsters/model';
import { forEveryone } from '../../monsters/page';
import { requestPersistence } from '../../storage/db';
import { CouldNotOpen, LoadFailed } from '../Alerts';
import { Pinned, type PinnedProps } from '../home/Pinned';
import { Scene } from '../home/Scene';
import { useBoard, type BoardKind } from '../home/useBoard';
import { postMonster, SECRET_INSIDE } from '../postCopy';
import { ScreenHeading } from '../ScreenHeading';
import { monsterKeeper } from '../unsaved';
import { changeMonsterHref, monsterHref, ROLL_HREF } from '../useRoute';
import { OFFICE } from './office';
import { shadowOf } from './shadows';

const MONSTERS: BoardKind<Monster> = {
  of: ({ monsters }) => monsters,
  held: () => monsterKeeper.withUnsaved([]),
  isLatest: ({ monstersFailed }) => !monstersFailed,
  name: monsterName,
  duplicate: duplicateMonster,
  contents: (m) => ({ characters: [], homebrew: [], monsters: [m] }),
  post: postMonster,
  strike: monsterKeeper.strike,
  menu: { delete: 'Take it out of the catalogue (delete)', beforePosting: SECRET_INSIDE },
};

/** Phineas in his office, and every monster on this device as a page pinned up below him. */
export function CatalogueScreen({ notices }: { notices: ComponentChildren }) {
  const board = useBoard(MONSTERS);
  const { loaded, listed } = board;
  const listing = useRef(false);

  const list = async () => {
    if (listing.current) return;
    listing.current = true;
    const m = newMonster();
    void requestPersistence();
    // If this fails, the next screen says so.
    await monsterKeeper.keep(m).catch(() => {});
    location.hash = changeMonsterHref(m.id);
  };

  const failed = loaded === 'failed' || (typeof loaded === 'object' && loaded.monstersFailed);
  const unreadable = typeof loaded === 'object' ? loaded.unreadableMonsters : [];
  return (
    <>
      <div class="booth">
        <Scene drawing={OFFICE} />
        <div class="motto shopfront">
          <ScreenHeading>Phineas's Monster Catalogue</ScreenHeading>
          <p>
            <em>Slightly used. No refunds. Pathazar needn't know.</em>
          </p>
        </div>
      </div>
      <div class="roll">
        {notices}
        {loaded !== 'loading' && (
          <>
            {failed && <LoadFailed what="monsters" onRetry={board.retry} />}
            {board.problem}
            {board.done}
            {unreadable.length > 0 && <CouldNotOpen records={unreadable} one="monster" many="monsters" />}
            <div class="board">
              <button ref={board.firstButton} type="button" class="sign" onClick={list}>
                <span class="plus" aria-hidden="true" />
                <strong>List a new monster</strong>
              </button>
              {listed.length === 0 && unreadable.length === 0 && !failed && (
                <p>Nothing in stock. Phineas blames the weather.</p>
              )}
              <ul>
                {listed.map((m) => (
                  <Page
                    key={m.id}
                    monster={m}
                    picture={board.urlOf(m.id)}
                    onBroken={board.onBroken}
                    onMore={() => board.onMore(m)}
                    focus={m.id === board.focusOn}
                  />
                ))}
              </ul>
            </div>
          </>
        )}
        <div class="toolbar">
          <a class="button" href={ROLL_HREF}>
            Back to the roll
          </a>
        </div>
        <p class="kept-here">
          Monsters, characters and homebrew are kept only on this device. “Post a copy of everything (backup)”, below the
          roll, takes them all.
        </p>
        {board.boxes}
      </div>
    </>
  );
}

/** One monster, as anybody may see it. Of its danger there are only the words. */
function Page({ monster, ...rest }: PinnedProps & { monster: Monster }) {
  const { name, size } = forEveryone(monster);
  return (
    <Pinned {...rest} name={name} href={monsterHref(monster.id)} figure={shadowOf(monster)}>
      <p class="facts">{size}</p>
      <p class="danger-words">
        <span>{dangerWords(monster.danger)}</span>
      </p>
    </Pinned>
  );
}
