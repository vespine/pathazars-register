import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { Shadow, type Figure } from './Shadow';

export interface PinnedProps {
  /** The picture's address, null if there is none, or undefined while that isn't known. */
  picture: string | null | undefined;
  onBroken(url: string): void;
  onMore(): void;
  /** Marks it as the one whose link takes the focus. */
  focus: boolean;
}

/** A poster on a notice board. A tap anywhere but on ⋯ opens what it is of. */
export function Pinned(p: PinnedProps & {
  name: string;
  href: string;
  /** Stands in for a picture. */
  figure: Figure;
  /** What it says below the name. */
  children: ComponentChildren;
}) {
  const { name, picture } = p;
  const titleId = useId();
  return (
    <li class="poster" aria-labelledby={titleId} data-focus={p.focus || undefined}>
      <div class="frame">
        <PictureOr figure={p.figure} name={name} picture={picture} onBroken={p.onBroken} lazy />
      </div>
      <h3 id={titleId}>{name}</h3>
      {p.children}
      <a class="open" href={p.href} aria-label={`Open ${name}`} />
      <button type="button" class="more" aria-label={`More for ${name}`} aria-haspopup="dialog" onClick={p.onMore}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </button>
    </li>
  );
}

/** The picture, or the shadow if there is none. Nothing while that isn't known. */
export function PictureOr(p: Pick<PinnedProps, 'picture' | 'onBroken'> & { name: string; figure: Figure; lazy?: boolean }) {
  const { picture } = p;
  if (picture === undefined) return null;
  if (picture === null) return <Shadow figure={p.figure} />;
  return (
    <img
      src={picture}
      alt={`${p.name}'s picture`}
      loading={p.lazy ? 'lazy' : 'eager'}
      decoding="async"
      onError={() => p.onBroken(picture)}
    />
  );
}
