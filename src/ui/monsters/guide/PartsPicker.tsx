// The ideas for what a monster does and what is special about it, with those that it has listed first.

import { useMemo, useState } from 'preact/hooks';
import { offersToShow } from '../../../homebrew/guide/background/offers';
import { ATTACK_IDEAS, type AttackIdea } from '../../../monsters/guide/attacks';
import { OFTEN_CARDS } from '../../../monsters/guide/cards';
import { ENOUGH_ACTIONS } from '../../../monsters/guide/lookOver';
import { NEW_OWN_PART, type OwnKind, type OwnPartDraft } from '../../../monsters/guide/ownPart';
import { ideaCalled, isAsMade, partFromAttack } from '../../../monsters/guide/parts';
import type { MonsterTag } from '../../../monsters/guide/tags';
import { TRAIT_IDEAS } from '../../../monsters/guide/traits';
import { MOST_PARTS, type Monster, type Part } from '../../../monsters/model';
import { numbersOf } from '../../../monsters/numbers';
import { useFocusNext } from '../../homebrew/fields';
import { AskFirst } from '../../homebrew/guide/AskFirst';
import { Had } from '../../homebrew/guide/Had';
import { openFormAt } from '../../homebrew/guide/moving';
import { TapCards } from '../../homebrew/guide/PickCards';
import { useHold } from '../../homebrew/guide/useHold';
import { monsterFormHref } from '../../useRoute';
import { partElementId } from '../PartEditor';
import { AttackDialog } from './AttackDialog';
import { MonsterMeans } from './MonsterMeans';
import { OwnPartDialog } from './OwnPartDialog';

/** What differs between the two steps. A trait has no attack in the guide. */
const KINDS = {
  action: {
    ideas: ATTACK_IDEAS,
    have: 'What it does',
    most: ENOUGH_ACTIONS,
    full: 'It has 4 things to do already, and you have to remember them all. Take one off first.',
    own: 'Make up something that isn’t here. A few short questions.',
  },
  trait: {
    ideas: TRAIT_IDEAS as AttackIdea[],
    have: 'What makes it special so far',
    most: MOST_PARTS,
    full: 'There’s no more room on the page. Take one off first.',
    own: 'Make up something that isn’t here. Two short questions.',
  },
};
const OWN_ID = 'my-own-part';
const nameOf = (part: Part) => part.name.trim() || 'Not named yet';
const oftenName = (often: Part['often']) => OFTEN_CARDS.find((c) => c.value === often)?.name;

export function PartsPicker(p: {
  kind: OwnKind;
  monster: Monster;
  tags: MonsterTag[];
  draft: OwnPartDraft | undefined;
  onDraft(draft: OwnPartDraft | undefined): void;
  onChange(parts: Part[]): void;
}) {
  const { kind, monster } = p;
  const { ideas, have, most, full, own } = KINDS[kind];
  const parts = kind === 'action' ? monster.actions : monster.traits;
  const numbers = useMemo(() => numbersOf(monster), [monster]);
  /** The one he may not have meant to take off. */
  const [doubtful, setDoubtful] = useState<Part | null>(null);
  const [adding, setAdding] = useState<{ idea: AttackIdea; card: string } | null>(null);
  const [changing, setChanging] = useState<Part | null>(null);
  const [making, setMaking] = useState(false);
  const [refused, setRefused] = useState(false);
  const focusNext = useFocusNext();
  const hold = useHold(parts);
  const isFull = parts.length >= most;
  const takeOffId = ({ id }: Part) => `take-off-${id}`;

  const add = (part: Part) => p.onChange([...parts, part]);
  const takeOff = (part: Part) => {
    // The focus can't stay on a button that has gone.
    if (document.activeElement?.id === takeOffId(part)) {
      const next = parts[parts.indexOf(part) + 1];
      focusNext(next ? takeOffId(next) : OWN_ID);
    }
    p.onChange(parts.filter((other) => other !== part));
  };
  const askToTakeOff = (part: Part) => {
    const idea = ideaCalled(ideas, part.name);
    if (idea && isAsMade(part, partFromAttack(idea))) takeOff(part);
    else setDoubtful(part);
  };
  const toggle = (idea: AttackIdea, card: string) => {
    const had = parts.find((part) => ideaCalled(ideas, part.name)?.id === idea.id);
    if (!had && idea.attack) return setAdding({ idea, card });
    hold(card);
    if (had) askToTakeOff(had);
    else add(partFromAttack(idea));
  };
  const noteOf = (part: Part) => {
    const { attack, often } = part;
    const damage = attack && [attack.damageType, `about ${numbers.damage(attack).average} damage`];
    return [!ideaCalled(ideas, part.name) && !attack && 'Your own', ...(damage ?? []), oftenName(often)].filter(Boolean).join(' · ');
  };

  const cards = ideas.map((idea) => ({ ...idea, badge: oftenName(idea.often) }));
  const offers = useMemo(() => offersToShow(cards, p.tags), [ideas, p.tags.join()]);
  const fits = offers.fitting.some((o) => o.tags.some((t) => p.tags.includes(t)));
  return (
    <>
      {parts.length > 0 && (
        <section class="panel" aria-labelledby="have-title">
          <h3 id="have-title">{have}</h3>
          <ul class="have">
            {parts.map((part) => (
              <Had
                key={part.id}
                name={nameOf(part)}
                note={noteOf(part)}
                onChange={() => setChanging(part)}
                takeOffId={takeOffId(part)}
                onTakeOff={() => askToTakeOff(part)}
              />
            ))}
          </ul>
        </section>
      )}
      <button
        id={OWN_ID}
        type="button"
        class="row own-idea-button"
        aria-label="My own idea"
        aria-describedby={`${OWN_ID}-about`}
        aria-disabled={isFull}
        onClick={() => (isFull ? setRefused(true) : setMaking(true))}
      >
        <span>
          My own idea
          <small id={`${OWN_ID}-about`}>{p.draft ? 'Go on with the one you began.' : own}</small>
          <span class="card-why" role="status">
            {refused && isFull && full}
          </span>
        </span>
      </button>
      <section class="guide-ideas" aria-labelledby="ideas-title">
        <h3 id="ideas-title">{fits ? 'Ideas that fit' : 'Some ideas'}</h3>
        <p class="note">Tap one to add it. Tap it again to take it off.</p>
        <TapCards
          start="idea"
          offers={offers}
          moreName="More ideas"
          picked={ideas.filter((idea) => parts.some((part) => ideaCalled(ideas, part.name) === idea)).map(({ id }) => id)}
          barred={() => (isFull ? full : undefined)}
          onToggle={toggle}
          // An idea has all that a part has.
          means={(idea) => <MonsterMeans part={idea} what={kind} numbers={numbers} />}
        />
      </section>
      {doubtful && (
        <AskFirst
          title={`Take off “${nameOf(doubtful)}”?`}
          words={ideaCalled(ideas, doubtful.name) ? 'You have changed it, and your changes will be gone.' : 'Everything you put in it will be gone.'}
          yes="Take it off"
          onYes={() => takeOff(doubtful)}
          onClose={() => setDoubtful(null)}
        />
      )}
      {adding && (
        <AttackDialog
          part={partFromAttack(adding.idea)}
          usual={adding.idea}
          isNew
          onDone={(part) => {
            hold(adding.card);
            add(part);
            focusNext(adding.card);
          }}
          onClose={() => setAdding(null)}
        />
      )}
      {changing && (
        <AttackDialog
          part={changing}
          usual={ideaCalled(ideas, changing.name)}
          isNew={false}
          onOpenForm={() => openFormAt(monsterFormHref(monster.id), partElementId(changing))}
          onDone={(part) => p.onChange(parts.map((other) => (other === changing ? part : other)))}
          onClose={() => setChanging(null)}
        />
      )}
      {making && (
        <OwnPartDialog
          kind={kind}
          draft={p.draft ?? NEW_OWN_PART}
          onChange={p.onDraft}
          onClose={() => setMaking(false)}
          onAdd={(part) => {
            add(part);
            p.onDraft(undefined);
          }}
        />
      )}
    </>
  );
}
