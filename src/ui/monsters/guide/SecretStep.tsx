import type { Monster } from '../../../monsters/model';
import { TextField } from '../../homebrew/fields';
import { PictureField } from '../PictureField';

export function SecretStep({ monster: m, onChange }: { monster: Monster; onChange(change: Partial<Monster>): void }) {
  const { secret } = m;
  const change = (patch: Partial<Monster['secret']>) => onChange({ secret: { ...secret, ...patch } });
  const hasSecret = Object.values(secret).some((text) => text.trim());
  return (
    <>
      <p>Only the Dungeon Master’s side of its page has what you write here. Nobody else sees it.</p>
      <TextField label="What is it really?" long value={secret.truth} onChange={(truth) => change({ truth })} />
      <TextField
        label="How could somebody find out?"
        long
        note="A clue or two. A secret that nobody can find out is no fun."
        value={secret.tell}
        onChange={(tell) => change({ tell })}
      />
      <TextField label="What does it want?" long value={secret.wants} onChange={(wants) => change({ wants })} />
      <p class="no-secret" aria-live="polite">
        {!hasSecret && 'No secrets. How dull. How honest.'}
      </p>
      {hasSecret && (
        <PictureField
          monster={m}
          note={(has) =>
            has === false &&
            `Until it has a picture, its page has this shadow, which goes by what kind of creature it is (${m.type}), and might give it away. A picture of what it pretends to be keeps the secret better.`
          }
        />
      )}
    </>
  );
}
