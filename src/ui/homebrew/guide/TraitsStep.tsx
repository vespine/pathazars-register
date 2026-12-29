import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { HOW_OFTEN, type HowOften } from '../../../homebrew/guide/howOften';
import { featureOf, ideaOf, IDEAS, ideasFor, isAsMade, textOf, type Idea } from '../../../homebrew/guide/ideas';
import { isCopied, oftenNameOf } from '../../../homebrew/guide/labels';
import type { Tag } from '../../../homebrew/guide/tags';
import { LONGEST_LIST } from '../../../homebrew/model';
import type { Feature, Species } from '../../../rules/types';
import { Dialog } from '../../Dialog';
import { useFocusNext } from '../fields';
import type { Draft } from './memory';
import { goToTrait } from './moving';
import { NEW_DRAFT, OwnIdeaDialog } from './OwnIdeaDialog';
import { WhatItMeans } from './WhatItMeans';

const OWN_ID = 'my-own-idea';
const ideaId = (idea: Idea) => `idea-${idea.id}`;
const takeOffId = (f: Feature) => `take-off-${f.id}`;
const nameOf = (f: Feature) => f.name.trim() || 'Not named yet';

/** Why it can be used that often, true of every idea. */
const WHY: Record<HowOften, string> = {
  always: 'Small, so there is no limit.',
  few: 'Strong, so it can’t be used all the time.',
  once: 'Very strong, so save it for when you need it.',
};
const oftenName = (often: HowOften): string => HOW_OFTEN.find((o) => o.id === often)!.name;

export function TraitsStep(p: {
  species: Species;
  tags: Tag[];
  draft: Draft | undefined;
  onDraft(draft: Draft | undefined): void;
  onChange(features: Feature[]): void;
}) {
  const { features } = p.species;
  const [asking, setAsking] = useState<Feature | null>(null);
  const [picking, setPicking] = useState<Idea | null>(null);
  const [own, setOwn] = useState(false);
  const [more, setMore] = useState(false);
  const focusNext = useFocusNext();
  const full = features.length >= LONGEST_LIST;

  // The list above the cards grows and shrinks, but the card he taps stays under his finger.
  const held = useRef<{ card: string; top: number } | null>(null);
  const topOf = (card: string) => document.getElementById(card)!.getBoundingClientRect().top;
  const hold = (idea: Idea) => {
    const card = ideaId(idea);
    held.current = { card, top: topOf(card) };
  };
  useLayoutEffect(() => {
    if (!held.current) return;
    const { card, top } = held.current;
    held.current = null;
    document.documentElement.scrollTop += topOf(card) - top;
  }, [features]);

  const add = (f: Feature) => p.onChange([...features, f]);
  const takeOff = (f: Feature) => {
    // The focus can't stay on a button that has gone.
    if (document.activeElement?.id === takeOffId(f)) {
      const next = features[features.indexOf(f) + 1];
      focusNext(next ? takeOffId(next) : OWN_ID);
    }
    p.onChange(features.filter((other) => other !== f));
  };
  const askToTakeOff = (f: Feature) => {
    const idea = ideaOf(f);
    if (idea && isAsMade(f, idea)) takeOff(f);
    else setAsking(f);
  };
  const toggle = (idea: Idea) => {
    const had = features.find((f) => ideaOf(f) === idea);
    if (!had && idea.pick) return setPicking(idea);
    hold(idea);
    if (had) askToTakeOff(had);
    else add(featureOf(idea));
  };

  const { fitting } = ideasFor(p.tags);
  // Without a tag, a few of all sorts to begin with.
  const first = fitting.length > 0 ? fitting : IDEAS.filter((_, i) => i % 5 === 0);
  const rest = IDEAS.filter((i) => !first.includes(i));
  const cards = (ideas: Idea[]) => (
    <div class="cards">
      {ideas.map((idea) => {
        const added = features.some((f) => ideaOf(f) === idea);
        return <IdeaCard key={idea.id} idea={idea} added={added} disabled={full && !added} onToggle={() => toggle(idea)} />;
      })}
    </div>
  );

  return (
    <>
      <p>Pick 3 to 5. That is what the included species have.</p>
      {features.length > 0 && (
        <section class="panel" aria-labelledby="have-title">
          <h3 id="have-title">What you have</h3>
          <ul class="have">
            {features.map((f) => (
              <Had key={f.id} speciesId={p.species.id} feature={f} onTakeOff={() => askToTakeOff(f)} />
            ))}
          </ul>
        </section>
      )}
      <button id={OWN_ID} type="button" class="row own-idea-button" aria-label="My own idea" aria-describedby={`${OWN_ID}-about`} disabled={full} onClick={() => setOwn(true)}>
        <span>
          My own idea
          <small id={`${OWN_ID}-about`}>
            {p.draft ? 'Go on with the one you began.' : 'Make up something that isn’t here. Four short questions.'}
          </small>
        </span>
      </button>
      <section class="guide-ideas" aria-labelledby="ideas-title">
        <h3 id="ideas-title">{fitting.length > 0 ? 'Ideas that fit' : 'Some ideas'}</h3>
        <p class="note">Tap one to add it. Tap it again to take it off.</p>
        {cards(first)}
        {more ? (
          <>
            <h3>More ideas</h3>
            {cards(rest)}
          </>
        ) : (
          rest.length > 0 && (
            <button type="button" class="show-more" onClick={() => setMore(true)}>
              More ideas
            </button>
          )
        )}
      </section>
      {asking && (
        <TakeOffDialog
          feature={asking}
          onClose={() => setAsking(null)}
          onTakeOff={() => takeOff(asking)}
        />
      )}
      {picking && (
        <PickDialog
          idea={picking}
          onClose={() => setPicking(null)}
          onPick={(kind) => {
            hold(picking);
            add(featureOf(picking, kind));
            focusNext(ideaId(picking));
          }}
        />
      )}
      {own && (
        <OwnIdeaDialog
          draft={p.draft ?? NEW_DRAFT}
          onChange={p.onDraft}
          onClose={() => setOwn(false)}
          onAdd={(f) => {
            add(f);
            p.onDraft(undefined);
          }}
        />
      )}
    </>
  );
}

function Had({ speciesId, feature: f, onTakeOff }: { speciesId: string; feature: Feature; onTakeOff(): void }) {
  const name = nameOf(f);
  const often = oftenNameOf(f);
  const isOwn = !ideaOf(f);
  return (
    <li aria-label={name}>
      <span class="had-name">
        <strong>{name}</strong>
        <small>
          {[isOwn && (isCopied(f) ? 'Copied' : 'Your own'), often].filter(Boolean).join(' · ')}
        </small>
      </span>
      <span class="had-buttons">
        {isOwn && (
          <button type="button" aria-label={`Change ${name}`} onClick={() => goToTrait(speciesId, f.id)}>
            Change
          </button>
        )}
        <button id={takeOffId(f)} type="button" aria-label={`Take off: ${name}`} onClick={onTakeOff}>
          Take off
        </button>
      </span>
    </li>
  );
}

function IdeaCard({ idea, added, disabled, onToggle }: { idea: Idea; added: boolean; disabled: boolean; onToggle(): void }) {
  const id = useId();
  return (
    <div class="idea">
      <button
        id={ideaId(idea)}
        type="button"
        class="card"
        aria-label={idea.name}
        aria-describedby={id}
        aria-pressed={added}
        disabled={disabled}
        onClick={onToggle}
      >
        <span class="card-text">
          <strong>{idea.name}</strong>
          {added && <span class="badge">Added</span>}
          <span id={id}>
            <span class="idea-about">{idea.about}</span>
            <small>
              <em>
                {oftenName(idea.often)}. {WHY[idea.often]}
                {idea.like && ` Like ${idea.like}.`}
              </em>
            </small>
          </span>
        </span>
      </button>
      <WhatItMeans name={idea.name} text={textOf(idea)} />
    </div>
  );
}

function TakeOffDialog({ feature, onClose, onTakeOff }: { feature: Feature; onClose(): void; onTakeOff(): void }) {
  return (
    <Dialog
      title={`Take off “${nameOf(feature)}”?`}
      onClose={onClose}
      buttons={(close) => (
        <>
          <button type="button" onClick={close}>
            Keep it
          </button>
          <button
            type="button"
            class="danger"
            onClick={() => {
              close();
              onTakeOff();
            }}
          >
            Take it off
          </button>
        </>
      )}
    >
      <p>{ideaOf(feature) ? 'You have changed it, and your changes will be gone.' : 'Everything you put in it will be gone.'}</p>
    </Dialog>
  );
}

function PickDialog({ idea, onClose, onPick }: { idea: Idea; onClose(): void; onPick(kind: string): void }) {
  return (
    <Dialog
      title={`${idea.name}: what comes out?`}
      onClose={onClose}
      buttons={(close) => (
        <button type="button" onClick={close}>
          Cancel
        </button>
      )}
    >
      <div class="cards">
        {idea.pick!.map(({ name, about }) => (
          <button
            type="button"
            class="card"
            key={name}
            aria-label={name}
            aria-describedby={`pick-${name}`}
            onClick={() => {
              onPick(name);
              onClose();
            }}
          >
            <span class="card-text">
              <strong>{name}</strong>
              <small id={`pick-${name}`}>{about}</small>
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
