// Someone with only an idea makes a species or a background here, one question at a time. It is a second view
// of the same record as the form, so what it makes is ordinary homebrew.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { withItem, type Homebrew } from '../../../homebrew/model';
import type { Background, Species } from '../../../rules/types';
import { postHomebrew } from '../../postCopy';
import { RecordBar, RecordRoute } from '../../RecordRoute';
import { ScreenHeading } from '../../ScreenHeading';
import { editHref, guideHref, HOMEBREW_HREF, type GuideStep } from '../../useRoute';
import { HOMEBREW } from '../HomebrewRoute';
import { BackgroundLookOver } from './background/BackgroundLookOver';
import { GoodAtStep } from './background/GoodAtStep';
import { MadeOfStep } from './background/MadeOfStep';
import { goldLeft, PackStep } from './background/PackStep';
import { StoryStep, storyTagsOf } from './background/StoryStep';
import { BodyStep } from './BodyStep';
import { useOneTap } from './doubleTap';
import { IdeaStep, tagsOf } from './IdeaStep';
import { LookOverStep } from './LookOverStep';
import { useGuideMemory, type GuideMemory } from './memory';
import { goBack, goNext } from './moving';
import { TraitsStep } from './TraitsStep';

/** Of the kinds that have a guide. */
const STEPS = {
  species: ['The idea', 'The body', 'What makes it special', 'Look it over'],
  background: ['The story', 'What they got good at', 'What it made of them', 'What they packed', 'Look it over'],
};
type Guided = Extract<Homebrew, { kind: keyof typeof STEPS }>;
const isGuided = (h: Homebrew): h is Guided => h.kind in STEPS;

export function GuideRoute({ id, step: asked, warning }: { id: string; step: GuideStep; warning: ComponentChildren }) {
  const [memory, remember] = useGuideMemory(id);
  useOneTap();
  return (
    <RecordRoute id={id} kind={HOMEBREW} warning={warning}>
      {(h, onChange) => {
        if (!isGuided(h)) return <ToForm id={id} />;
        const steps = STEPS[h.kind];
        const last = steps.length;
        const step = Math.min(asked, last) as GuideStep;
        const count = countAt(h, step);
        return (
          <>
            {warning && <RecordBar warning={warning} back={HOMEBREW.back} post={() => postHomebrew(h)} />}
            <div class="guide">
              <div class="guide-step" key={step}>
                <ScreenHeading>
                  Step {step} of {last}: {steps[step - 1]}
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
              <nav class="guide-nav" aria-label="Steps">
                <button type="button" onClick={() => goBack(step === 1 ? HOMEBREW_HREF : guideHref(id, step - 1))}>
                  Back
                </button>
                {count && <p aria-live="polite">{count}</p>}
                {step < last && (
                  <button type="button" class="primary" onClick={() => goNext(guideHref(id, step + 1))}>
                    Next
                  </button>
                )}
              </nav>
            </div>
          </>
        );
      }}
    </RecordRoute>
  );
}

/** What stays in view between Back and Next. */
function countAt(h: Guided, step: GuideStep): string | undefined {
  if (h.kind === 'background') return step === 4 ? goldLeft(h.item) : undefined;
  const n = h.item.features.length;
  return step === 3 ? `${n} ${n === 1 ? 'trait' : 'traits'}` : undefined;
}

interface StepProps<H extends Guided> {
  homebrew: H;
  step: GuideStep;
  memory: GuideMemory;
  remember(change: Partial<GuideMemory>): void;
  onChange(item: H['item']): void;
}

const Step = ({ homebrew, ...rest }: StepProps<Guided>) =>
  homebrew.kind === 'species' ? <SpeciesStep homebrew={homebrew} {...rest} /> : <BackgroundStep homebrew={homebrew} {...rest} />;

function SpeciesStep(p: StepProps<Extract<Homebrew, { kind: 'species' }>>) {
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
    default:
      return <LookOverStep homebrew={homebrew} onChange={(features) => change({ features })} />;
  }
}

function BackgroundStep(p: StepProps<Extract<Homebrew, { kind: 'background' }>>) {
  const { homebrew, memory, remember, onChange } = p;
  const background = homebrew.item;
  const change = (patch: Partial<Background>) => onChange({ ...background, ...patch });
  const tags = storyTagsOf(background, memory.tags);
  switch (p.step) {
    case 1:
      return <StoryStep background={background} tapped={memory.tags} onChange={change} onTap={(tapped) => remember({ tags: tapped })} />;
    case 2:
      return <GoodAtStep background={background} tags={tags} onChange={change} />;
    case 3:
      return (
        <MadeOfStep background={background} tags={tags} draft={memory.draft} onDraft={(draft) => remember({ draft })} onChange={onChange} />
      );
    case 4:
      return <PackStep background={background} tags={tags} onChange={onChange} />;
    case 5:
      return <BackgroundLookOver homebrew={homebrew} />;
  }
}

/** The other kinds have no guide. */
function ToForm({ id }: { id: string }) {
  useLayoutEffect(() => location.replace(editHref(id)), []);
  return null;
}
