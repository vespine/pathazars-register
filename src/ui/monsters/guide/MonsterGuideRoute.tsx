// Phineas has a few questions. Someone with only an idea answers them, and has a monster. It is a second view of the
// same record as the whole form.

import type { ComponentChildren } from 'preact';
import type { Monster } from '../../../monsters/model';
import { useOneTap } from '../../homebrew/guide/doubleTap';
import { useGuideMemory, type GuideMemory } from '../../homebrew/guide/memory';
import { goBack, goNext } from '../../homebrew/guide/moving';
import { postMonster, SECRET_INSIDE } from '../../postCopy';
import { RecordBar, RecordRoute } from '../../RecordRoute';
import { ScreenHeading } from '../../ScreenHeading';
import { changeMonsterHref, monsterFormHref, monsterHref, MONSTERS_HREF, type MonsterStep } from '../../useRoute';
import { MONSTER } from '../MonsterRoute';
import { DangerStep } from './DangerStep';
import { MonsterLookOver } from './LookOverStep';
import { PartsPicker } from './PartsPicker';
import { SecretStep } from './SecretStep';
import { BodyQuestions } from './SpecialStep';
import { monsterTagsOf, WhatStep } from './WhatStep';

const STEPS: Record<MonsterStep, { title: string; says: string }> = {
  1: { title: 'What is it?', says: 'Go on. Describe it to a customer. I’ll write it down.' },
  2: { title: 'How big, and how dangerous?', says: 'Big is good. Small is good too. I charge by the tooth.' },
  3: { title: 'What does it do?', says: 'They all do something. I had one that only stared. Sold it in an hour.' },
  4: { title: 'What makes it special?', says: 'This is the bit that goes on the label in big letters.' },
  5: { title: 'Has it got a secret?', says: 'Is it what it says it is? You can tell me. I’m very nearly honest.' },
  6: { title: 'Look it over', says: 'Let’s have a look at it, then. Oh, now that is lovely.' },
};
const LAST = 6;

export function MonsterGuideRoute({ id, step, warning }: { id: string; step: MonsterStep; warning: ComponentChildren }) {
  const [memory, remember] = useGuideMemory(id);
  useOneTap();
  return (
    <RecordRoute id={id} kind={MONSTER} warning={warning}>
      {(m, onChange) => (
        <div class="page-view">
          {warning && <RecordBar warning={warning} back={MONSTER.back} post={() => postMonster(m)} beforePosting={SECRET_INSIDE} />}
          <div class="guide paper">
            <div class="guide-step" key={step}>
              <div class="toolbar">
                <a class="button" href={monsterFormHref(id)}>
                  Open the whole form
                </a>
                <a class="button" href={monsterHref(id)}>
                  See its page
                </a>
              </div>
              <div>
                <ScreenHeading>
                  Step {step} of {LAST}: {STEPS[step].title}
                </ScreenHeading>
                {step === 1 && <p>Phineas has a few questions.</p>}
                <p class="phineas">“{STEPS[step].says}”</p>
              </div>
              <Step monster={m} step={step} memory={memory} remember={remember} onChange={onChange} />
            </div>
            <nav class="guide-nav" aria-label="Steps">
              <button type="button" onClick={() => goBack(step === 1 ? MONSTERS_HREF : changeMonsterHref(id, step - 1))}>
                Back
              </button>
              {step === 3 && <p aria-live="polite">{countOf(m.actions.length)}</p>}
              {step < LAST && (
                <button type="button" class="primary" onClick={() => goNext(changeMonsterHref(id, step + 1))}>
                  Next
                </button>
              )}
            </nav>
          </div>
        </div>
      )}
    </RecordRoute>
  );
}

const countOf = (n: number): string => (n === 0 ? 'Nothing yet' : `${n} ${n === 1 ? 'thing' : 'things'}`);

function Step(p: {
  monster: Monster;
  step: MonsterStep;
  memory: GuideMemory;
  remember(change: Partial<GuideMemory>): void;
  onChange(m: Monster): void;
}) {
  const { monster: m, memory, remember } = p;
  const change = (patch: Partial<Monster>) => p.onChange({ ...m, ...patch });
  const tags = monsterTagsOf(m, memory.tags);
  switch (p.step) {
    case 1:
      return <WhatStep monster={m} tapped={memory.tags} onChange={change} onTap={(tapped) => remember({ tags: tapped })} />;
    case 2:
      return <DangerStep monster={m} tags={tags} onChange={p.onChange} />;
    case 3: {
      const others = [...m.bonusActions, ...m.reactions].map((part) => part.name.trim() || 'one with no name yet');
      return (
        <>
          <p>Pick up to 4 things for it to do on its turn. One is enough, if it’s a good one.</p>
          <PartsPicker
            kind="action"
            monster={m}
            tags={tags}
            draft={memory.action}
            onDraft={(action) => remember({ action })}
            onChange={(actions) => change({ actions })}
          />
          {others.length > 0 && <p class="note">In the whole form it has more: {others.join(', ')}.</p>}
        </>
      );
    }
    case 4:
      return (
        <>
          <BodyQuestions monster={m} memory={memory} remember={remember} onChange={change} />
          <p>Is there anything else that is special about it? Lots of monsters have one or two things, and lots have none.</p>
          <PartsPicker
            kind="trait"
            monster={m}
            tags={tags}
            draft={memory.trait}
            onDraft={(trait) => remember({ trait })}
            onChange={(traits) => change({ traits })}
          />
        </>
      );
    case 5:
      return <SecretStep monster={m} onChange={change} />;
    case 6:
      return <MonsterLookOver monster={m} tags={tags} onPitch={(pitch) => change({ pitch })} />;
  }
}
