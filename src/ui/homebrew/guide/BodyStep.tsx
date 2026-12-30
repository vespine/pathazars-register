import { useState } from 'preact/hooks';
import { SIZES, SPEEDS, typesFor, type BodyCard } from '../../../homebrew/guide/body';
import type { Tag } from '../../../homebrew/guide/tags';
import type { Species } from '../../../rules/types';
import { editHref } from '../../useRoute';
import { Cards, type Card } from './Cards';

function withBadge<T>({ value, name, about, usual }: BodyCard<T>): Card<T> {
  return { value, name, about, badge: usual && 'The usual one' };
}

/** With a card for what it had before he began here, if none of the others has that. */
export function withOwn<T extends string | number>(cards: BodyCard<T>[], own: T, name: string): Card<T>[] {
  const known = own === '' || cards.some((c) => c.value === own);
  return [...(known ? [] : [{ value: own, name, about: 'What it has now.' }]), ...cards.map(withBadge)];
}

/** Whether its size is picked on the sheet, as a Human's is. */
const picksSize = ({ choices }: Species): boolean =>
  choices.some((c) => c.options.some((o) => o.effects?.some((e) => e.kind === 'size')));

export function BodyStep(p: { species: Species; tags: Tag[]; onChange(change: Partial<Species>): void }) {
  const { species: s } = p;
  const [first] = useState(s);
  const types = typesFor(p.tags);
  const [more, setMore] = useState(() => types.more.some((t) => t.value === s.creatureType));
  return (
    <>
      {picksSize(s) ? (
        <fieldset class="field guide-question">
          <legend>How big is it?</legend>
          <p>
            Each player picks that on the sheet. You can change it in <a href={editHref(s.id)}>the whole form</a>.
          </p>
        </fieldset>
      ) : (
        <Cards
          question="How big is it?"
          cards={withOwn(SIZES, first.size, first.size)}
          value={s.size}
          onChange={(size) => p.onChange({ size })}
        />
      )}
      <Cards
        question="How fast is it?"
        cards={withOwn(SPEEDS, first.speed, `${first.speed} feet`)}
        value={s.speed}
        onChange={(speed) => p.onChange({ speed })}
      />
      <div>
        <Cards
          question="What kind of creature is it?"
          note="Every included species is Humanoid. Some spells care: Hold Person only works on Humanoids."
          cards={withOwn([...types.first, ...types.more], first.creatureType, first.creatureType).filter(
            (c) => more || !types.more.some((t) => t.value === c.value),
          )}
          value={s.creatureType}
          onChange={(creatureType) => p.onChange({ creatureType })}
        />
        {!more && (
          <button type="button" class="show-more" onClick={() => setMore(true)}>
            More kinds
          </button>
        )}
      </div>
    </>
  );
}
