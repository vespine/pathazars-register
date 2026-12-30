import { useId, useState } from 'preact/hooks';
import { lookOverMonster } from '../../../monsters/guide/lookOver';
import { isOwnPitch, pitchesFor } from '../../../monsters/guide/pitches';
import type { MonsterTag } from '../../../monsters/guide/tags';
import type { Monster } from '../../../monsters/model';
import { forEveryone } from '../../../monsters/page';
import { TextField } from '../../homebrew/fields';
import { AskFirst } from '../../homebrew/guide/AskFirst';
import { changeMonsterHref, monsterFormHref, monsterHref } from '../../useRoute';
import { DungeonMastersSide, EveryonesSide } from '../MonsterPage';
import { useMonsterPicture } from '../useMonsterPicture';

export function MonsterLookOver({ monster: m, tags, onPitch }: { monster: Monster; tags: MonsterTag[]; onPitch(pitch: string): void }) {
  const page = forEveryone(m);
  const { readAgain: _, ...picture } = useMonsterPicture(m);
  return (
    <>
      <EveryonesSide page={page} {...picture} label="The page as everyone will see it" heading={<h3>{page.name}</h3>} />
      <details class="other-side">
        <summary>For the Dungeon Master</summary>
        <DungeonMastersSide monster={m} label="The page as the Dungeon Master will see it" heading={<h3>{page.name}</h3>} />
      </details>
      <section aria-labelledby="remarks-title">
        <h3 id="remarks-title">What Phineas makes of it</h3>
        <p class="note">He puts it beside the free rules’ monsters of the same danger. It is only his opinion. You don’t have to change a thing.</p>
        <ul class="remarks">
          {lookOverMonster(m).map(({ id, text, step, fine }) => (
            <li key={`${id} ${text}`} class={fine ? 'remark fine' : 'remark'}>
              <p>{text}</p>
              <a class="button" href={changeMonsterHref(m.id, step)}>
                Go to step {step}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <SalesPitch pitch={m.pitch} tags={tags} onChange={onPitch} />
      <div class="toolbar">
        <a class="button primary" href={monsterHref(m.id)}>
          See its page
        </a>
        <a class="button" href={monsterFormHref(m.id)}>
          Open the whole form
        </a>
      </div>
    </>
  );
}

/** How many of his lines to begin with. */
const A_FEW = 4;

function SalesPitch({ pitch, tags, onChange }: { pitch: string; tags: MonsterTag[]; onChange(pitch: string): void }) {
  const id = useId();
  const all = pitchesFor(tags).map((p) => p.text);
  const isOn = (text: string) => pitch.trim() === text;
  const [more, setMore] = useState(() => all.slice(A_FEW).some(isOn));
  /** The one that would take the place of his own words. */
  const [asking, setAsking] = useState<string | null>(null);
  const take = (text: string) => {
    if (isOn(text)) onChange('');
    else if (isOwnPitch(pitch)) setAsking(text);
    else onChange(text);
  };
  return (
    <>
      <TextField
        label="What Phineas says to sell it"
        long
        note="Everybody gets to read this too, so don’t let him give the secret away."
        value={pitch}
        onChange={onChange}
      />
      <fieldset class="field guide-question" aria-describedby={`${id}-note`}>
        <legend>Or take one of mine</legend>
        <p class="note" id={`${id}-note`}>
          Tap one to use it. Tap it again to take it off.
        </p>
        <div class="cards">
          {(more ? all : all.slice(0, A_FEW)).map((text) => (
            <button type="button" class="card" key={text} aria-pressed={isOn(text)} onClick={() => take(text)}>
              {text}
            </button>
          ))}
        </div>
        {!more && (
          <button type="button" class="show-more" onClick={() => setMore(true)}>
            More from Phineas
          </button>
        )}
      </fieldset>
      {asking && (
        <AskFirst
          title="Use his words, not yours?"
          words="What you wrote will be gone."
          no="Keep mine"
          yes="Use his"
          onYes={() => onChange(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}
