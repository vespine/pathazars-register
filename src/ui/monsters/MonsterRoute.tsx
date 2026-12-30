import type { ComponentChildren } from 'preact';
import { sameRecord } from '../../character/backup';
import type { Monster } from '../../monsters/model';
import { RecordRoute, type RecordKind } from '../RecordRoute';
import { monsterKeeper } from '../unsaved';
import { MONSTERS_HREF } from '../useRoute';
import { MonsterPage } from './MonsterPage';

export const MONSTER: RecordKind<Monster> = {
  keeper: monsterKeeper,
  find: (id, { monsters, unreadableMonsters, monstersFailed }) =>
    monsters.find((m) => m.id === id) ??
    (monstersFailed || unreadableMonsters.some((u) => u.id === id) ? 'failed' : 'missing'),
  gone: (id, { goneMonsters }) => goneMonsters.includes(id),
  // Every screen that changes one goes through this, so none can forget its date.
  changed: (before, after) => (sameRecord(before, after) ? before : { ...after, updatedAt: new Date().toISOString() }),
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
