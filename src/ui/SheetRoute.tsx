import type { ComponentChildren } from 'preact';
import type { Character } from '../character/model';
import { displayName } from './format';
import { postCharacter } from './postCopy';
import { PrintButton } from './PrintButton';
import { RecordBar, RecordRoute, type RecordKind } from './RecordRoute';
import { ScreenHeading } from './ScreenHeading';
import { SheetScreen } from './SheetScreen';
import { characterKeeper } from './unsaved';
import { ROLL_HREF } from './useRoute';

const CHARACTER: RecordKind<Character> = {
  keeper: characterKeeper,
  find: (id, { characters, unreadable }) =>
    characters.find((c) => c.id === id) ?? (unreadable.some((u) => u.id === id) ? 'failed' : 'missing'),
  gone: (id, { gone }) => gone.includes(id),
  many: 'characters',
  missing: "That character isn't here.",
  back: { href: ROLL_HREF, words: 'Back to the roll' },
};

/** One character's sheet, found by the id in the address. */
export function SheetRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  return (
    <RecordRoute id={id} kind={CHARACTER} warning={warning}>
      {(character, onChange) => (
        <>
          <ScreenHeading class="visually-hidden">Character sheet: {displayName(character)}</ScreenHeading>
          <RecordBar warning={warning} back={CHARACTER.back} post={() => postCharacter(character)}>
            <PrintButton name={character.name} />
          </RecordBar>
          <SheetScreen character={character} onChange={onChange} />
        </>
      )}
    </RecordRoute>
  );
}
