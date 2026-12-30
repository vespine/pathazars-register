import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import type { Offer } from '../../../homebrew/guide/background/offers';
import { useFocusNext } from '../fields';
import { Had } from './Had';
import { useHold } from './useHold';
import { WhatItMeans } from './WhatItMeans';

export interface CardOffer extends Omit<Offer, 'tags'> {
  /** Beside its name, such as a price. */
  badge?: string;
  /** What the sheet will say, folded under the card. */
  rules?: string;
}
export interface Offers<O extends CardOffer = CardOffer> {
  fitting: O[];
  others: O[];
}

const cardId = (start: string, offerId: string) => `${start}-card-${offerId}`;

/** Cards to tap on and off, the others behind a button. A tap on one that is barred says why. */
export function TapCards<O extends CardOffer>(p: {
  /** Begins the id of each card. */
  start: string;
  offers: Offers<O>;
  moreName: string;
  picked: string[];
  /** Why this one can't be tapped now, if it can't. */
  barred(offer: O): string | undefined;
  /** Folded under the card, in place of its `rules`. */
  means?(offer: O): ComponentChildren;
  /** Is given the id of the card too, which `useHold` and `useFocusNext` take. */
  onToggle(offer: O, cardId: string): void;
}) {
  const [more, setMore] = useState(false);
  /** The one he tapped in vain, and what was picked then: with any change, the reason may no longer be so. */
  const [refused, setRefused] = useState<{ id: string; picked: string } | null>(null);
  const pickedNow = p.picked.join();
  const cards = (offers: O[]) => (
    <div class="cards">
      {offers.map((o) => {
        const id = cardId(p.start, o.id);
        const on = p.picked.includes(o.id);
        const why = on ? undefined : p.barred(o);
        return (
          <div class="idea" key={o.id}>
            <button
              id={id}
              type="button"
              class="card"
              aria-label={o.name}
              aria-describedby={`${id}-about`}
              aria-pressed={on}
              aria-disabled={why !== undefined}
              onClick={() => (why === undefined ? p.onToggle(o, id) : setRefused({ id: o.id, picked: pickedNow }))}
            >
              <span class="card-text">
                <strong>{o.name}</strong>
                {o.badge && <span class="badge">{o.badge}</span>}
                <small id={`${id}-about`}>
                  {o.badge && <span class="visually-hidden">{o.badge}. </span>}
                  {o.about}
                </small>
                <span class="card-why" role="status">
                  {refused?.id === o.id && refused.picked === pickedNow && why}
                </span>
              </span>
            </button>
            {p.means?.(o) ?? (o.rules && <WhatItMeans name={o.name} text={o.rules} />)}
          </div>
        );
      })}
    </div>
  );
  return (
    <>
      {cards(p.offers.fitting)}
      {p.offers.others.length > 0 &&
        (more ? (
          <>
            <h4>{p.moreName}</h4>
            {cards(p.offers.others)}
          </>
        ) : (
          <button type="button" class="show-more" onClick={() => setMore(true)}>
            {p.moreName}
          </button>
        ))}
    </>
  );
}

/**
 * Cards to tap on and off, with what is picked listed first. With `most` on, the others can't be tapped, and
 * `full` says why.
 */
export function PickCards(p: {
  question: string;
  note?: string;
  offers: Offers;
  moreName: string;
  picked: string[];
  most: number;
  full: string;
  onChange(picked: string[]): void;
}) {
  const { picked, offers } = p;
  const start = useId();
  const focusNext = useFocusNext();
  const hold = useHold(picked.join());
  const all = [...offers.fitting, ...offers.others];
  const isFull = picked.length >= p.most;
  const takeOffId = (id: string) => `${start}-off-${id}`;
  const takeOff = (id: string) => {
    // The focus can't stay on a button that has gone.
    const next = picked[picked.indexOf(id) + 1];
    focusNext(next ? takeOffId(next) : cardId(start, offers.fitting[0]!.id));
    p.onChange(picked.filter((other) => other !== id));
  };
  return (
    <section class="guide-ideas" aria-labelledby={`${start}-title`}>
      <h3 id={`${start}-title`}>{p.question}</h3>
      {p.note && <p class="note">{p.note}</p>}
      {picked.length > 0 && (
        <ul class="panel have" aria-label="Picked">
          {picked.map((id) => (
            // One that isn't on a card is a name of his own.
            <Had key={id} name={all.find((o) => o.id === id)?.name ?? id} takeOffId={takeOffId(id)} onTakeOff={() => takeOff(id)} />
          ))}
        </ul>
      )}
      {isFull && <p class="full">{p.full}</p>}
      <TapCards
        start={start}
        offers={offers}
        moreName={p.moreName}
        picked={picked}
        barred={() => (isFull ? p.full : undefined)}
        onToggle={({ id }, card) => {
          hold(card);
          p.onChange(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]);
        }}
      />
    </section>
  );
}
