// Someone with only an idea makes a species here, one question at a time. It is a second view of the same
// record as the form, so what it makes is ordinary homebrew.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { withItem, type Homebrew } from '../../../homebrew/model';
import type { Species } from '../../../rules/types';
import { postHomebrew } from '../../postCopy';
import { RecordBar, RecordRoute } from '../../RecordRoute';
import { ScreenHeading } from '../../ScreenHeading';
import { editHref, HOMEBREW_HREF, type GuideStep } from '../../useRoute';
import { HOMEBREW } from '../HomebrewRoute';
import { BodyStep } from './BodyStep';
import { IdeaStep, tagsOf } from './IdeaStep';
import { LookOverStep } from './LookOverStep';
import { useGuideMemory, type GuideMemory } from './memory';
import { goBack, goNext, onTap } from './moving';
import { TraitsStep } from './TraitsStep';

const STEPS: Record<GuideStep, string> = {
  1: 'The idea',
  2: 'The body',
  3: 'What makes it special',
  4: 'Look it over',
};

export function GuideRoute({ id, step, warning }: { id: string; step: GuideStep; warning: ComponentChildren }) {
  const [memory, remember] = useGuideMemory(id);
  return (
    <RecordRoute id={id} kind={HOMEBREW} warning={warning}>
      {(h, onChange) =>
        h.kind !== 'species' ? (
          <ToForm id={id} />
        ) : (
          <>
            {warning && <RecordBar warning={warning} back={HOMEBREW.back} post={() => postHomebrew(h)} />}
            <div class="guide">
              <div class="guide-step" key={step}>
                <ScreenHeading>
                  Step {step} of 4: {STEPS[step]}
                </ScreenHeading>
                <Step homebrew={h} step={step} memory={memory} remember={remember} onChange={(item) => onChange(withItem(h, item))} />
                <div class="toolbar">
                  <a class="button" href={editHref(id)}>
                    Open the whole form
                  </a>
                  <a class="button" href={HOMEBREW_HREF}>
                    Back to homebrew
                  </a>
                </div>
              </div>
              {/* Not made afresh for each step, so that a double tap on Next is known for one. */}
              <nav class="guide-nav" aria-label="Steps">
                <button type="button" onClick={onTap(() => goBack(id, step))}>
                  Back
                </button>
                {step === 3 && <Count n={h.item.features.length} />}
                {step < 4 && (
                  <button type="button" class="primary" onClick={onTap(() => goNext(id, step))}>
                    Next
                  </button>
                )}
              </nav>
            </div>
          </>
        )
      }
    </RecordRoute>
  );
}

const Count = ({ n }: { n: number }) => (
  <p aria-live="polite">
    {n} {n === 1 ? 'trait' : 'traits'}
  </p>
);

function Step(p: {
  homebrew: Extract<Homebrew, { kind: 'species' }>;
  step: GuideStep;
  memory: GuideMemory;
  remember(change: Partial<GuideMemory>): void;
  onChange(item: Species): void;
}) {
  const { homebrew, memory, remember } = p;
  const species = homebrew.item;
  const change = (patch: Partial<Species>) => p.onChange({ ...species, ...patch });
  const tags = tagsOf(species, memory.tags);
  switch (p.step) {
    case 1:
      return <IdeaStep species={species} tapped={memory.tags} onChange={change} onTap={(tapped) => remember({ tags: tapped })} />;
    case 2:
      return <BodyStep species={species} tags={tags} onChange={change} />;
    case 3:
      return (
        <TraitsStep
          species={species}
          tags={tags}
          draft={memory.draft}
          onDraft={(draft) => remember({ draft })}
          onChange={(features) => change({ features })}
        />
      );
    case 4:
      return <LookOverStep homebrew={homebrew} />;
  }
}

/** The other kinds have no guide. */
function ToForm({ id }: { id: string }) {
  useLayoutEffect(() => location.replace(editHref(id)), []);
  return null;
}
