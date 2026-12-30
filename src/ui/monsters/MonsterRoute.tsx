import type { ComponentChildren } from 'preact';
import { monsterName, type Monster } from '../../monsters/model';
import { RecordRoute, type RecordKind } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { monsterKeeper } from '../unsaved';
import { monsterHref, MONSTERS_HREF } from '../useRoute';
import { MonsterPage } from './MonsterPage';

export const MONSTER: RecordKind<Monster> = {
  keeper: monsterKeeper,
  find: (id, { monsters, unreadableMonsters, monstersFailed }) =>
    monsters.find((m) => m.id === id) ??
    (monstersFailed || unreadableMonsters.some((u) => u.id === id) ? 'failed' : 'missing'),
  gone: (id, { goneMonsters }) => goneMonsters.includes(id),
  many: 'monsters',
  missing: "That monster isn't here.",
  back: { href: MONSTERS_HREF, words: 'Back to the catalogue' },
};

/** One monster's page, found by the id in the address. */
export function MonsterRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  return (
    <RecordRoute id={id} kind={MONSTER} warning={warning}>
      {(monster) => <MonsterPage monster={monster} warning={warning} />}
    </RecordRoute>
  );
}

/** Where a monster is made and changed. The guide and the form are still to come. */
export function ChangeMonsterRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  return (
    <RecordRoute id={id} kind={MONSTER} warning={warning}>
      {(monster) => (
        <div class="stranded">
          {warning}
          <ScreenHeading>Change {monsterName(monster)}</ScreenHeading>
          <p>
            <a class="button" href={monsterHref(id)}>
              Back to its page
            </a>
          </p>
        </div>
      )}
    </RecordRoute>
  );
}
