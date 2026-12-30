// "My own idea": four short questions, one at a time, that make a trait or a feat. His answers are kept if he closes it.

import { useLayoutEffect, useRef } from 'preact/hooks';
import {
  BEGINNINGS, effectFor, goodFor, NUMBERS, ownFeature, SKILL_WORDS, withBeginning, type Does,
} from '../../../homebrew/guide/ownIdea';
import type { Feature } from '../../../rules/types';
import { Dialog } from '../../Dialog';
import { useLibrary } from '../../LibraryContext';
import { SelectField, TextField, useFocusNext } from '../fields';
import { HowOftenField } from '../HowOftenField';
import { Cards } from './Cards';
import type { Draft } from './memory';
import { WordList } from './WhatItMeans';

export const NEW_DRAFT: Draft = { question: 1, name: '', text: '', number: 'none', skill: '' };

const QUESTIONS = {
  1: 'What is it for?',
  2: 'Say it in your own words',
  3: 'How often can you use it?',
  4: 'Does it change a number on the sheet?',
};

/** `feat` is for a person who learnt it, and `about` for a creature that is made that way. */
const DOES: { id: Does; name: string; about: string; feat: string }[] = [
  { id: 'hurt', name: 'Hurt or stop an enemy', about: 'Bite them, burn them or trip them up.', feat: 'Trip them up, or clonk them with a ladle.' },
  { id: 'protect', name: 'Keep you safe, or heal', about: 'Duck, block, or get Hit Points back.', feat: 'Dive behind a barrel, or bandage a friend.' },
  { id: 'move', name: 'Move or hide', about: 'Jump, climb, dig or disappear.', feat: 'Shin up a drainpipe, or slip off in a crowd.' },
  { id: 'know', name: 'Notice, know or talk', about: 'Sniff things out, or chat with trees.', feat: 'Spot a fib, or always know a short cut.' },
  { id: 'other', name: 'Something else', about: 'Anything you can think of.', feat: 'Anything you can think of.' },
];

const WORDS_ID = 'own-idea-words';
const LAST = 4;

export function OwnIdeaDialog(p: { feat?: boolean; draft: Draft; onChange(draft: Draft): void; onAdd(f: Feature): void; onClose(): void }) {
  const { draft } = p;
  const { question, does = 'other' } = draft;
  const often = draft.often ?? goodFor(does);
  const change = (patch: Partial<Draft>) => p.onChange({ ...draft, ...patch });
  const go = (by: 1 | -1) => change({ question: (question + by) as Draft['question'] });
  const add = () => {
    const { name, text, number, skill } = draft;
    p.onAdd(ownFeature({ does, name, text, often, effect: effectFor(number, skill) }));
  };

  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(question);
  useLayoutEffect(() => {
    if (shown.current === question) return;
    shown.current = question;
    // The button he used may be gone, and the new question is read from its top.
    heading.current!.focus();
    heading.current!.closest('.dialog-content')!.scrollTop = 0;
  }, [question]);

  return (
    <Dialog
      title="My own idea"
      head={<p class="note">Question {question} of {LAST}</p>}
      onClose={p.onClose}
      buttons={(close) => (
        <>
          {question === 1 ? (
            <button type="button" onClick={close}>
              Cancel
            </button>
          ) : (
            <button type="button" onClick={() => go(-1)}>
              Back
            </button>
          )}
          {question < LAST ? (
            <button type="button" class="primary" onClick={() => go(1)}>
              Next
            </button>
          ) : (
            <button
              type="button"
              class="primary"
              onClick={() => {
                close();
                add();
              }}
            >
              Add it
            </button>
          )}
        </>
      )}
    >
      <div class="own-idea">
        <h3 ref={heading} tabIndex={-1}>
          {QUESTIONS[question]}
        </h3>
        {question === 1 && (
          <div class="cards">
            {DOES.map((d) => (
              <button
                type="button"
                class="card"
                key={d.id}
                aria-label={d.name}
                aria-describedby={`does-${d.id}`}
                aria-pressed={draft.does === d.id}
                onClick={() => change({ does: d.id, question: 2 })}
              >
                <span class="card-text">
                  <strong>{d.name}</strong>
                  <small id={`does-${d.id}`}>{p.feat ? d.feat : d.about}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        {question === 2 && <Words does={does} draft={draft} onChange={change} />}
        {question === 3 && (
          <HowOftenField value={often} offered={['always', 'few', 'once']} good={goodFor(does)} onChange={(next) => change({ often: next })} />
        )}
        {question === 4 && <NumberQuestion draft={draft} limited={often !== 'always'} onChange={change} />}
      </div>
    </Dialog>
  );
}

function Words({ does, draft, onChange }: { does: Does; draft: Draft; onChange(patch: Partial<Draft>): void }) {
  const focusNext = useFocusNext();
  return (
    <>
      <TextField label="What is it called?" value={draft.name} onChange={(name) => onChange({ name })} />
      <div class="field">
        <p class="note" id="beginnings">
          Tap a beginning and finish it, or write it all yourself.
        </p>
        <div class="beginnings" role="group" aria-labelledby="beginnings">
          {BEGINNINGS[does].map((b) => (
            <button
              type="button"
              key={b}
              onClick={() => {
                onChange({ text: withBeginning(draft.text, b) });
                focusNext(WORDS_ID);
              }}
            >
              {b.trimEnd()}...
            </button>
          ))}
        </div>
      </div>
      <TextField
        id={WORDS_ID}
        label="What does it do?"
        long
        note={does === 'hurt' ? 'How much does it hurt? 1d6 damage is about right to begin with.' : undefined}
        value={draft.text}
        onChange={(text) => onChange({ text })}
      />
      <details class="what-it-means">
        <summary>What does that mean?</summary>
        <WordList text="Bonus Action, Reaction" />
      </details>
    </>
  );
}

function NumberQuestion({ draft, limited, onChange }: { draft: Draft; limited: boolean; onChange(patch: Partial<Draft>): void }) {
  const { skills } = useLibrary();
  const which = useRef<HTMLDivElement>(null);
  // It appears below the cards, where he may not see it.
  useLayoutEffect(() => {
    if (draft.number === 'skill') which.current!.scrollIntoView?.({ block: 'nearest' }); // jsdom has none
  }, [draft.number]);
  return (
    <>
      <Cards
        question="Pick one"
        cards={NUMBERS.map(({ id, name, about }) => ({ value: id, name, about }))}
        value={draft.number}
        onChange={(number) => onChange({ number })}
      />
      {draft.number === 'skill' && (
        <div ref={which}>
          <SelectField
            label="Which skill?"
            note={draft.skill ? undefined : 'Pick one, or nothing will change on the sheet.'}
            value={draft.skill}
            options={skills.map((s) => [s.id, `${s.name}: ${SKILL_WORDS[s.id]}`] as const)}
            onChange={(skill) => onChange({ skill })}
          />
        </div>
      )}
      {draft.number !== 'none' && limited && <p class="note">The number counts all the time, even when the rest is used up.</p>}
    </>
  );
}
