import { useRef, useState } from 'preact/hooks';
import type { Picture } from '../../character/picture';
import { monsterName, type Monster } from '../../monsters/model';
import { removePicture, savePicture } from '../../storage/db';
import { PictureOr } from '../home/Pinned';
import { AskFirst } from '../homebrew/guide/AskFirst';
import { PictureDialog } from '../pictures/PictureDialog';
import { useMonsterPicture } from './useMonsterPicture';

/** Its picture, or the shadow until there is one, and what adds it. It is saved apart from the monster. */
export function PictureField({ monster, note }: { monster: Monster; note?(hasPicture: boolean | undefined): string | false }) {
  const { readAgain, ...frame } = useMonsterPicture(monster);
  const [file, setFile] = useState<File | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const adder = useRef<HTMLButtonElement>(null);
  const name = monsterName(monster);
  const has = frame.picture === undefined ? undefined : frame.picture !== null;

  const store = async (act: Promise<void>, failed: string) => {
    setProblem(null);
    await act.then(readAgain, () => setProblem(failed));
  };
  const pinUp = (picture: Picture) => void store(savePicture(monster.id, picture), "The picture couldn't be saved. Nothing was changed.");
  const takeOff = () => {
    // Its own button is about to go.
    adder.current?.focus();
    void store(removePicture(monster.id), "The picture couldn't be taken off. Nothing was changed.");
  };
  const words = note?.(has);

  return (
    <div class="picture-field" role="group" aria-label="Its picture">
      <div class="frame">
        <PictureOr name={name} {...frame} />
      </div>
      <div class="picture-buttons">
        {words && <p>{words}</p>}
        <button ref={adder} type="button" onClick={() => input.current!.click()}>
          {has ? 'Change the picture' : 'Add a picture'}
        </button>
        {has && (
          <button type="button" onClick={() => setAsking(true)}>
            Take the picture off
          </button>
        )}
      </div>
      {problem && (
        <p class="alert" role="alert">
          {problem}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Picture file"
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0];
          // So that the same file can be picked again.
          e.currentTarget.value = '';
          if (picked) setFile(picked);
        }}
      />
      {file && <PictureDialog name={name} file={file} onPin={pinUp} onClose={() => setFile(null)} />}
      {asking && (
        <AskFirst
          title="Take the picture off?"
          words="To put it back, you will need the picture again."
          yes="Take it off"
          onYes={takeOff}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
