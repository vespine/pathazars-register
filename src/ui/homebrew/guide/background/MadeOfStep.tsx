import { useId, useState } from 'preact/hooks';
import { withAbilities } from '../../../../homebrew/backgroundParts';
import { ABILITY_OFFERS } from '../../../../homebrew/guide/background/abilities';
import { isKnackAsMade, KNACK_OFFERS, knackIn, knackOf } from '../../../../homebrew/guide/background/knacks';
import { offersFor, type Offer } from '../../../../homebrew/guide/background/offers';
import type { StoryTag } from '../../../../homebrew/guide/background/story';
import { oftenNameOf } from '../../../../homebrew/guide/labels';
import type { Ability, Background, Feature } from '../../../../rules/types';
import { inOrder, useFocusNext } from '../../fields';
import { AskFirst } from '../AskFirst';
import { Had } from '../Had';
import type { Draft } from '../memory';
import { goToTrait } from '../moving';
import { NEW_DRAFT, OwnIdeaDialog } from '../OwnIdeaDialog';
import { PickCards, TapCards } from '../PickCards';
import { useHold } from '../useHold';

const ABILITY_IDS = ABILITY_OFFERS.map((o) => o.id);
const marked = (o: Offer, tags: StoryTag[]) => ({ ...o, badge: o.tags.some((t) => tags.includes(t)) ? 'Fits' : undefined });

export function MadeOfStep(p: {
  background: Background;
  tags: StoryTag[];
  draft: Draft | undefined;
  onDraft(draft: Draft | undefined): void;
  onChange(background: Background): void;
}) {
  const { background: b, tags } = p;
  const abilities = b.choices.find((c) => c.kind === 'abilityBoost')?.options ?? [];
  return (
    <>
      <PickCards
        question="Pick 3 that their old life made better"
        note="On the sheet you raise one by 2 and another by 1, or all three by 1. It helps if one of them suits the class."
        // All six, in the order they are on the sheet.
        offers={{ fitting: ABILITY_OFFERS.map((o) => marked(o, tags)), others: [] }}
        moreName=""
        picked={abilities.map((o) => o.id)}
        most={3}
        full="That is 3. Take one off to swap it."
        onChange={(ids) => p.onChange(withAbilities(b, inOrder(ABILITY_IDS, ids) as Ability[]))}
      />
      <Knack {...p} onChange={(features) => p.onChange({ ...b, features })} />
    </>
  );
}

const OWN_ID = 'my-own-knack';
const nameOf = (f: Feature) => f.name.trim() || 'Not named yet';

/** `next` goes in its place, or nothing. */
interface Swap {
  old: Feature;
  next?: Feature;
  /** Whether `next` is from the four questions, whose answers are then done with. */
  own?: true;
}

function Knack(p: {
  background: Background;
  tags: StoryTag[];
  draft: Draft | undefined;
  onDraft(draft: Draft | undefined): void;
  onChange(features: Feature[]): void;
}) {
  const { features, id: backgroundId } = p.background;
  const start = useId();
  const [asking, setAsking] = useState<Swap | null>(null);
  const [own, setOwn] = useState(false);
  const focusNext = useFocusNext();
  const hold = useHold(features);
  const takeOffId = (f: Feature) => `${start}-off-${f.id}`;
  const tooMany = features.length > 1 ? `They have ${features.length} knacks already. Take one off to swap it.` : undefined;

  const swap = ({ old, next, own: isOwn }: Swap) => {
    if (document.activeElement?.id === takeOffId(old)) focusNext(OWN_ID);
    p.onChange(next ? features.map((f) => (f === old ? next : f)) : features.filter((f) => f !== old));
    if (isOwn) p.onDraft(undefined);
  };
  /** Asks first if there is something to lose. */
  const askToSwap = (change: Swap) => (isKnackAsMade(change.old) ? swap(change) : setAsking(change));
  const add = (next: Feature, isOwn?: true) => {
    const [old] = features;
    if (old) return askToSwap({ old, next, own: isOwn });
    p.onChange([next]);
    if (isOwn) p.onDraft(undefined);
  };

  const { fitting, others } = offersFor(KNACK_OFFERS, p.tags);
  const offers = [...fitting, ...others].map((o) => ({ ...marked(o, p.tags), rules: knackOf(o.id).text }));
  return (
    <section class="guide-ideas" aria-labelledby={`${start}-title`}>
      <h3 id={`${start}-title`}>Pick a special knack</h3>
      <p class="note">One extra thing that they can do. The rules call it a feat.</p>
      {features.length > 0 && (
        <ul class="panel have" aria-label="Picked">
          {features.map((f) => {
            const isOwn = !isKnackAsMade(f);
            return (
              <Had
                key={f.id}
                name={nameOf(f)}
                note={isOwn ? ['Your own', oftenNameOf(f)].filter(Boolean).join(' · ') : undefined}
                onChange={isOwn ? () => goToTrait(backgroundId, f.id) : undefined}
                takeOffId={takeOffId(f)}
                onTakeOff={() => askToSwap({ old: f })}
              />
            );
          })}
        </ul>
      )}
      {features.length > 0 && <p class="full">{tooMany ?? 'Tap another to swap it.'}</p>}
      <TapCards
        start={start}
        offers={{ fitting: offers, others: [] }}
        moreName=""
        picked={features.flatMap((f) => knackIn(f)?.id ?? [])}
        barred={() => tooMany}
        onToggle={({ id }, card) => {
          const had = features.find((f) => knackIn(f)?.id === id);
          hold(card);
          if (had) askToSwap({ old: had });
          else add(knackOf(id));
        }}
      />
      <button
        id={OWN_ID}
        type="button"
        class="row own-idea-button"
        aria-label="My own idea"
        aria-describedby={`${OWN_ID}-about`}
        disabled={tooMany !== undefined}
        onClick={() => setOwn(true)}
      >
        <span>
          My own idea
          <small id={`${OWN_ID}-about`}>
            {p.draft ? 'Go on with the one you began.' : 'Make up something that isn’t here. Four short questions.'}
          </small>
        </span>
      </button>
      {asking && (
        <AskFirst
          title={asking.next ? `Swap “${nameOf(asking.old)}” for “${nameOf(asking.next)}”?` : `Take off “${nameOf(asking.old)}”?`}
          words={knackIn(asking.old) ? 'You have changed it, and your changes will be gone.' : 'Everything you put in it will be gone.'}
          yes={asking.next ? 'Swap it' : 'Take it off'}
          onYes={() => swap(asking)}
          onClose={() => setAsking(null)}
        />
      )}
      {own && (
        <OwnIdeaDialog
          feat
          draft={p.draft ?? NEW_DRAFT}
          onChange={p.onDraft}
          onClose={() => setOwn(false)}
          onAdd={(f) => add(f, true)}
        />
      )}
    </section>
  );
}
