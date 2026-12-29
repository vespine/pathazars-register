import { useId } from 'preact/hooks';
import { TAGS, tagsIn, type Tag } from '../../../homebrew/guide/tags';
import type { Species } from '../../../rules/types';
import { TextField } from '../fields';
import type { GuideMemory } from './memory';

const wordsOf = ({ name, description = '' }: Species): string => `${name} ${description}`;

/** Those his words tap, with the ones he tapped himself and without the ones he untapped. */
export function tagsOf(species: Species, tapped: GuideMemory['tags']): Tag[] {
  const fromWords = tagsIn(wordsOf(species));
  return TAGS.map((t) => t.id).filter((id) => tapped[id] ?? fromWords.includes(id));
}

export function IdeaStep(p: {
  species: Species;
  tapped: GuideMemory['tags'];
  onChange(change: Partial<Species>): void;
  onTap(tapped: GuideMemory['tags']): void;
}) {
  const id = useId();
  const tags = tagsOf(p.species, p.tapped);
  const helped = tagsIn(wordsOf(p.species)).some((tag) => p.tapped[tag] === undefined);
  return (
    <>
      <p>You make it up, and this helps you turn it into a species. Skip anything you like. It is saved as you go.</p>
      <TextField label="What is it called?" value={p.species.name} onChange={(name) => p.onChange({ name })} />
      <TextField
        label="What is it like? Say it in your own words"
        long
        note="A few words are enough."
        value={p.species.description ?? ''}
        onChange={(description) => p.onChange({ description })}
      />
      <fieldset class="field guide-question" aria-describedby={`${id}-note`}>
        <legend>Tap all that fit</legend>
        <div class="tags">
          {TAGS.map((t) => (
            <button
              type="button"
              key={t.id}
              aria-pressed={tags.includes(t.id)}
              onClick={() => p.onTap({ ...p.tapped, [t.id]: !tags.includes(t.id) })}
            >
              {t.name}
            </button>
          ))}
        </div>
        <p class="note" id={`${id}-note`}>
          {helped
            ? 'Your own words tapped some for you. Tap one again if it doesn’t fit.'
            : 'They help to find ideas that suit it, later on.'}
        </p>
      </fieldset>
    </>
  );
}
