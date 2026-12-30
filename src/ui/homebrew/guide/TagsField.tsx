import { useId } from 'preact/hooks';
import type { GuideMemory } from './memory';

type AnyTag = keyof GuideMemory['tags'];

/** Those his words tap, with the ones he tapped himself and without the ones he untapped. */
export const tappedOf = <T extends AnyTag>(tags: { id: T }[], fromWords: T[], tapped: GuideMemory['tags']): T[] =>
  tags.map((t) => t.id).filter((id) => tapped[id] ?? fromWords.includes(id));

export function TagsField<T extends AnyTag>(p: {
  tags: { id: T; name: string }[];
  /** Those that his own words tap. */
  fromWords: T[];
  tapped: GuideMemory['tags'];
  onTap(tapped: GuideMemory['tags']): void;
}) {
  const id = useId();
  const tags = tappedOf(p.tags, p.fromWords, p.tapped);
  const helped = p.fromWords.some((tag) => p.tapped[tag] === undefined);
  return (
    <fieldset class="field guide-question" aria-describedby={`${id}-note`}>
      <legend>Tap all that fit</legend>
      <div class="tags">
        {p.tags.map((t) => (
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
  );
}
