import type { ComponentChildren } from 'preact';
import { monsterName } from '../../monsters/model';
import { useHintsKnown } from '../hintsSetting';
import { HintsSwitch } from '../homebrew/Hints';
import { postMonster, SECRET_INSIDE } from '../postCopy';
import { RecordBar, RecordRoute } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { MonsterForm } from './MonsterForm';
import { MONSTER } from './MonsterRoute';

/** The whole form for one monster, found by the id in the address. */
export function MonsterFormRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  const hintsKnown = useHintsKnown();
  return (
    <RecordRoute id={id} kind={MONSTER} warning={warning}>
      {(m, onChange) => !hintsKnown ? warning : (
        <div class="page-view">
          <RecordBar warning={warning} back={MONSTER.back} post={() => postMonster(m)} beforePosting={SECRET_INSIDE} />
          <div class="form paper">
            <div class="block-head">
              <ScreenHeading>The whole form: {monsterName(m)}</ScreenHeading>
              <HintsSwitch />
            </div>
            <MonsterForm monster={m} onChange={onChange} />
          </div>
        </div>
      )}
    </RecordRoute>
  );
}
