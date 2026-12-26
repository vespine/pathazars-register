import { useEffect, useState } from 'preact/hooks';
import { newCharacter, type Character } from '../character/model';
import { loadAll, save } from '../storage/db';
import { SheetScreen } from './SheetScreen';
import { useAutosave } from './useAutosave';

export function App() {
  const [opened, setOpened] = useState<Character | 'loading' | 'failed'>('loading');
  useEffect(() => {
    loadAll().then(
      // Newest first. The roll will let him choose.
      ({ characters }) => setOpened(characters[0] ?? newCharacter()),
      () => setOpened('failed'),
    );
  }, []);

  return (
    <main>
      <header class="banner">
        <h1>Pathazar's Register of Adventurers</h1>
        <p>
          <em>Kept by Pathazar the Unpostponed, Frog of the Post</em>
        </p>
        <p>
          <em>Sign clearly. Mind the damp.</em>
        </p>
      </header>
      {opened === 'failed' ? (
        <p class="alert" role="alert">
          Your characters couldn't be opened. Nothing has been deleted. Close the app and open it again.
        </p>
      ) : (
        opened !== 'loading' && <OpenCharacter key={opened.id} opened={opened} />
      )}
    </main>
  );
}

/** Holds the character being edited and keeps it saved. */
function OpenCharacter(p: { opened: Character }) {
  const [character, setCharacter] = useState(p.opened);
  const { status } = useAutosave(character, save);
  return (
    <>
      {status === 'failed' && (
        <p class="alert" role="alert">
          Not saved. Keep the app open and post a copy (backup) now.
        </p>
      )}
      <SheetScreen character={character} onChange={setCharacter} />
    </>
  );
}
