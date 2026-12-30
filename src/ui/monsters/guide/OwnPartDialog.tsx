// "My own idea" for a monster: something it does, or something that is true of it. His answers are kept if he closes it.

import {
  beginningsFor, beginWith, goodOften, partFromDraft, questionsFor, type OwnDoes, type OwnKind, type OwnPartDraft, type OwnQuestion,
} from '../../../monsters/guide/ownPart';
import type { Way } from '../../../monsters/guide/parts';
import type { Part } from '../../../monsters/model';
import { TextField, useFocusNext } from '../../homebrew/fields';
import { HowOften, KindOfHurt, QuestionsDialog, TapToAnswer } from './QuestionsDialog';

const QUESTIONS: Record<OwnQuestion, string> = {
  does: 'What is it for?',
  words: 'Say it in your own words',
  way: 'Who does it hurt?',
  hurt: 'What kind of hurt?',
  often: 'How often can it do that?',
};

const DOES: { value: OwnDoes; name: string; about: string }[] = [
  { value: 'hurt', name: 'Hurt somebody', about: 'Bonk them, burn them, or drop a piano on them.' },
  { value: 'stop', name: 'Stop them or scare them', about: 'Trip them up, stick them down, or go “boo”.' },
  { value: 'move', name: 'Move or hide', about: 'Jump, dig, or be somewhere else.' },
  { value: 'other', name: 'Something else', about: 'It doesn’t have to be useful. The best ones aren’t.' },
];

const WAYS: { value: Way; name: string; about: string }[] = [
  { value: 'close', name: 'One of them, close up', about: 'It has to be next to them.' },
  { value: 'far', name: 'One of them, far away', about: 'It throws it, spits it or shoots it, up to 60 feet.' },
  { value: 'around', name: 'Everybody near it', about: 'All of them within 10 feet, friends too. Mind out.' },
];

const WORDS_ID = 'own-part-words';

export function OwnPartDialog(p: {
  kind: OwnKind;
  draft: OwnPartDraft;
  onChange(draft: OwnPartDraft): void;
  onAdd(part: Part): void;
  onClose(): void;
}) {
  const { kind, draft } = p;
  const questions = questionsFor(kind, draft);
  const at = Math.min(draft.at, questions.length - 1);
  const change = (patch: Partial<OwnPartDraft>) => p.onChange({ ...draft, ...patch });
  const goOn = (patch: Partial<OwnPartDraft>) => change({ ...patch, at: at + 1 });
  const good = goodOften(kind, draft);
  const { often = good } = draft;

  const answer = () => {
    switch (questions[at]!) {
      case 'does':
        return <TapToAnswer cards={DOES} value={draft.does} onPick={(does) => goOn({ does })} />;
      case 'words':
        return <Words kind={kind} draft={draft} onChange={change} />;
      case 'way':
        return <TapToAnswer cards={WAYS} value={draft.way} onPick={(way) => goOn({ way })} />;
      case 'hurt':
        return <KindOfHurt value={draft.damageType} onPick={(damageType) => goOn({ damageType })} />;
      case 'often':
        return (
          <HowOften
            value={often === 'always' ? undefined : often}
            good={good}
            onChange={(next) => next !== 'three' && change({ often: next ?? 'always' })}
          />
        );
    }
  };

  return (
    <QuestionsDialog
      title="My own idea"
      questions={questions.map((q) => QUESTIONS[q])}
      at={at}
      onAt={(next) => change({ at: next })}
      done="Add it"
      onDone={() => p.onAdd(partFromDraft(kind, draft))}
      onClose={p.onClose}
    >
      {answer()}
    </QuestionsDialog>
  );
}

function Words({ kind, draft, onChange }: { kind: OwnKind; draft: OwnPartDraft; onChange(patch: Partial<OwnPartDraft>): void }) {
  const focusNext = useFocusNext();
  const hurts = kind === 'action' && draft.does === 'hurt';
  return (
    <>
      <TextField label="What is it called?" value={draft.name} onChange={(name) => onChange({ name })} />
      <div class="field">
        <p class="note" id="own-part-beginnings">
          Tap a beginning and finish it, or write it all yourself.
        </p>
        <div class="beginnings" role="group" aria-labelledby="own-part-beginnings">
          {beginningsFor(kind, draft).map((b) => (
            <button
              type="button"
              key={b}
              onClick={() => {
                onChange({ text: beginWith(draft.text, b) });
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
        label={kind === 'trait' ? 'What is special about it?' : 'What does it do?'}
        long
        note={
          hurts
            ? 'You can leave this empty. The dice are worked out for you, so only say what else happens.'
            : draft.does === 'stop'
              ? 'A saving throw is their chance to get out of it. The number after “DC” is put in for you.'
              : undefined
        }
        value={draft.text}
        onChange={(text) => onChange({ text })}
      />
    </>
  );
}
