import type { Character } from '../character/model';
import { MAX_LEVEL } from '../content';
import { ContentSelect } from './ContentSelect';
import { useLibrary } from './LibraryContext';
import { HOMEBREW_HREF } from './useRoute';

const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

/** The field ids are `field-` and the id of the matching hole. */
export function HeaderFields(p: { character: Character; onChange(patch: Partial<Character>): void }) {
  const { character: c, onChange } = p;
  const library = useLibrary();
  // A character from a later version keeps its level until he changes it.
  const levels = LEVELS.includes(c.level) ? LEVELS : [...LEVELS, c.level];
  return (
    <section class="panel header-fields" aria-label="Who they are">
      <div class="field name-field">
        <label for="field-name">Name</label>
        <input
          id="field-name"
          type="text"
          maxLength={100}
          autocomplete="off"
          spellcheck={false}
          value={c.name}
          onInput={(e) => onChange({ name: e.currentTarget.value })}
        />
      </div>
      <div class="field">
        <label for="field-level">Level</label>
        <select
          id="field-level"
          value={c.level}
          onChange={(e) => onChange({ level: Number(e.currentTarget.value) })}
        >
          {levels.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </div>
      <ContentSelect
        id="field-species"
        label="Species"
        none="Not chosen"
        value={c.speciesId}
        items={library.species}
        onChange={(speciesId) => onChange({ speciesId })}
      >
        <MakeYourOwn what="species" />
      </ContentSelect>
      <ContentSelect
        id="field-class"
        label="Class"
        none="Not chosen"
        value={c.classId}
        items={library.classes}
        onChange={(classId) => onChange({ classId })}
      />
      <ContentSelect
        id="field-background"
        label="Background"
        none="Not chosen"
        value={c.backgroundId}
        items={library.backgrounds}
        onChange={(backgroundId) => onChange({ backgroundId })}
      >
        <MakeYourOwn what="background" />
      </ContentSelect>
    </section>
  );
}

const MakeYourOwn = ({ what }: { what: string }) => (
  <a class="make-own" href={HOMEBREW_HREF}>
    Make your own <span class="visually-hidden">{what}</span>
  </a>
);
