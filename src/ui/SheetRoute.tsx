import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Character } from '../character/model';
import { derive } from '../rules/derive';
import { OnlyNumbers, tooManyBoxes } from './boxes';
import { displayName } from './format';
import { useLibrary } from './LibraryContext';
import { postCharacter } from './postCopy';
import { PrintButton } from './PrintButton';
import { RecordBar, RecordRoute, type RecordKind } from './RecordRoute';
import { ScreenHeading } from './ScreenHeading';
import { SheetScreen } from './SheetScreen';
import { hasSpellTexts } from './spells/PrintSpells';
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
      {(character, onChange) => <SheetPage character={character} warning={warning} onChange={onChange} />}
    </RecordRoute>
  );
}

function SheetPage(p: { character: Character; warning: ComponentChildren; onChange(c: Character): void }) {
  const { character } = p;
  const library = useLibrary();
  const sheet = derive(character, library);
  const [described, setDescribed] = useState(false);
  return (
    <>
      <ScreenHeading class="visually-hidden">Character sheet: {displayName(character)}</ScreenHeading>
      <RecordBar warning={p.warning} back={CHARACTER.back} post={() => postCharacter(character)}>
        <PrintButton
          name={character.name}
          descriptions={hasSpellTexts(sheet, library.spells) ? { on: described, onChange: setDescribed } : undefined}
        />
      </RecordBar>
      <OnlyNumbers.Provider value={tooManyBoxes(sheet)}>
        <SheetScreen character={character} onChange={p.onChange} printSpellTexts={described} />
      </OnlyNumbers.Provider>
    </>
  );
}
