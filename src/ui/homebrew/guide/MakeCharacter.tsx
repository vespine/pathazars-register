import { useRef } from 'preact/hooks';
import { newCharacter, type Character } from '../../../character/model';
import { requestPersistence } from '../../../storage/db';
import { keep } from '../../unsaved';
import { sheetHref } from '../../useRoute';

/** Makes a new character that has only this, and opens its sheet. */
export function MakeCharacter({ with: having }: { with: Partial<Character> }) {
  const leaving = useRef(false);
  const make = async () => {
    if (leaving.current) return;
    leaving.current = true;
    void requestPersistence();
    const c = { ...newCharacter(), ...having };
    // If this fails, the sheet says so.
    await keep(c).catch(() => {});
    location.hash = sheetHref(c.id);
  };
  return (
    <button type="button" class="primary" onClick={make}>
      Make a character with it
    </button>
  );
}
