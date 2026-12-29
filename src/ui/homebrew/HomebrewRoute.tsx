import type { ComponentChildren } from 'preact';
import { withItem, type Homebrew } from '../../homebrew/model';
import type { Background, ClassDef, ContentItem, Species, Subclass } from '../../rules/types';
import { homebrewName, KIND_NAMES } from '../format';
import { homebrewKeeper } from '../heldHomebrew';
import { useHintsKnown } from '../hintsSetting';
import { postHomebrew } from '../postCopy';
import { RecordBar, RecordRoute, type RecordKind } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { HOMEBREW_HREF } from '../useRoute';
import { BackgroundForm } from './BackgroundForm';
import { ClassForm } from './ClassForm';
import { HintsSwitch } from './Hints';
import { SpeciesForm } from './SpeciesForm';
import { SubclassForm } from './SubclassForm';

export const HOMEBREW: RecordKind<Homebrew> = {
  keeper: homebrewKeeper,
  find: (id, { homebrew, unreadableHomebrew, homebrewFailed }) =>
    homebrew.find((h) => h.id === id) ??
    (homebrewFailed || unreadableHomebrew.some((u) => u.id === id) ? 'failed' : 'missing'),
  gone: (id, { goneHomebrew }) => goneHomebrew.includes(id),
  many: 'homebrew',
  missing: "That homebrew isn't here.",
  back: { href: HOMEBREW_HREF, words: 'Back to homebrew' },
};

/** The form for one homebrew item, found by the id in the address. */
export function HomebrewRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  const hintsKnown = useHintsKnown();
  return (
    <RecordRoute id={id} kind={HOMEBREW} warning={warning}>
      {(h, onChange) => !hintsKnown ? warning : (
        <>
          <RecordBar warning={warning} back={HOMEBREW.back} post={() => postHomebrew(h)} />
          <div class="form">
            <div class="block-head">
              <ScreenHeading>
                {KIND_NAMES[h.kind]}: {homebrewName(h)}
              </ScreenHeading>
              <HintsSwitch />
            </div>
            <Form
              homebrew={h}
              onChange={(item) => onChange(withItem(h, item))}
            />
          </div>
        </>
      )}
    </RecordRoute>
  );
}

function Form({ homebrew, onChange }: { homebrew: Homebrew; onChange(item: ContentItem): void }) {
  switch (homebrew.kind) {
    case 'species':
      return <SpeciesForm species={homebrew.item} onChange={(item: Species) => onChange(item)} />;
    case 'background':
      return <BackgroundForm background={homebrew.item} onChange={(item: Background) => onChange(item)} />;
    case 'class':
      return <ClassForm cls={homebrew.item} onChange={(item: ClassDef) => onChange(item)} />;
    case 'subclass':
      return <SubclassForm subclass={homebrew.item} onChange={(item: Subclass) => onChange(item)} />;
  }
}
