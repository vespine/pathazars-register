import type { ComponentChildren } from 'preact';
import type { Homebrew } from '../../homebrew/model';
import type { Background, ContentItem, Species } from '../../rules/types';
import { homebrewName, KIND_NAMES } from '../format';
import { homebrewKeeper } from '../heldHomebrew';
import { postHomebrew } from '../postCopy';
import { RecordBar, RecordRoute, type RecordKind } from '../RecordRoute';
import { ScreenHeading } from '../ScreenHeading';
import { HOMEBREW_HREF } from '../useRoute';
import { BackgroundForm } from './BackgroundForm';
import { SpeciesForm } from './SpeciesForm';

const HOMEBREW: RecordKind<Homebrew> = {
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
  return (
    <RecordRoute id={id} kind={HOMEBREW} warning={warning}>
      {(h, onChange) => (
        <>
          <RecordBar warning={warning} back={HOMEBREW.back} post={() => postHomebrew(h)} />
          <div class="form">
            <ScreenHeading>
              {KIND_NAMES[h.kind]}: {homebrewName(h)}
            </ScreenHeading>
            <Form
              homebrew={h}
              onChange={(item) => onChange({ ...h, item, updatedAt: new Date().toISOString() } as Homebrew)}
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
    default:
      return <p>This can't be changed here yet.</p>;
  }
}
