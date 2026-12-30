import { useRef, useState } from 'preact/hooks';
import { DANGER_CARDS, SIZE_CARDS, typeCardsFor, type DangerCard } from '../../../monsters/guide/cards';
import type { MonsterTag } from '../../../monsters/guide/tags';
import type { Danger, Monster } from '../../../monsters/model';
import { Cards } from '../../homebrew/guide/Cards';
import { openFormAt } from '../../homebrew/guide/moving';
import { monsterFormHref } from '../../useRoute';
import { Nudges } from '../Nudges';

const cardOf = (danger: Danger): DangerCard => DANGER_CARDS.find((c) => c.dangers.includes(danger))!;

export function DangerStep({ monster: m, tags, onChange }: { monster: Monster; tags: MonsterTag[]; onChange(m: Monster): void }) {
  const types = typeCardsFor(tags);
  const [more, setMore] = useState(() => types.more.some((t) => t.value === m.type));
  const card = cardOf(m.danger);
  /** The number that he last had in each, for when he comes back to it. */
  const last = useRef(new Map<string, Danger>());
  const setDanger = (danger: Danger) => {
    last.current.set(card.name, m.danger);
    onChange({ ...m, danger });
  };
  return (
    <>
      <Cards question="How big is it?" cards={SIZE_CARDS} value={m.size} onChange={(size) => onChange({ ...m, size })} />
      <div>
        <Cards
          question="What kind of creature is it?"
          cards={more ? [...types.first, ...types.more] : types.first}
          value={m.type}
          onChange={(type) => onChange({ ...m, type })}
        />
        {!more && (
          <button type="button" class="show-more" onClick={() => setMore(true)}>
            More kinds
          </button>
        )}
      </div>
      <div class="danger-question">
        <Cards
          question="How dangerous is it?"
          note="Harmless is as good an answer as any."
          cards={DANGER_CARDS.map(({ name, badge, about }) => ({ value: name, name, badge, about }))}
          value={card.name}
          onChange={(name) => setDanger(last.current.get(name) ?? DANGER_CARDS.find((c) => c.name === name)!.begin)}
        />
        <p class="note">The number is the level of four heroes who could take it on.</p>
        {card.dangers.length > 1 && (
          <fieldset class="field guide-question">
            <legend>Which number, exactly?</legend>
            <div class="tags">
              {card.dangers.map((danger) => (
                <button type="button" key={danger} aria-pressed={danger === m.danger} onClick={() => setDanger(danger)}>
                  CR {danger}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      <p>
        All its numbers come from that. If you want it a bit different, give it a nudge. Tap the same one again to put it back.
      </p>
      <Nudges monster={m} onChange={onChange} onField={(id) => openFormAt(monsterFormHref(m.id), id)} />
    </>
  );
}
