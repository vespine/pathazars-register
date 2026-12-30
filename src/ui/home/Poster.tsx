import { useId } from 'preact/hooks';
import type { Character } from '../../character/model';
import { derive } from '../../rules/derive';
import { displayName, summary } from '../format';
import { useLibrary } from '../LibraryContext';
import { sheetHref } from '../useRoute';
import { Shadow } from './Shadow';
import { shadowFor } from './shadows';

/** One character on the notice board. A tap anywhere but on ⋯ opens it. */
export function Poster(p: {
  character: Character;
  /** The picture's address, null if there is none, or undefined while that isn't known. */
  picture: string | null | undefined;
  onBroken(url: string): void;
  onMore(): void;
  /** Marks it as the one whose link takes the focus. */
  focus: boolean;
}) {
  const { character: c, picture } = p;
  const library = useLibrary();
  const name = displayName(c);
  const titleId = useId();
  const holes = derive(c, library).holes.length;
  return (
    <li class="poster" aria-labelledby={titleId} data-focus={p.focus || undefined}>
      <div class="frame">
        {picture && (
          <img src={picture} alt={`${name}'s picture`} loading="lazy" decoding="async" onError={() => p.onBroken(picture)} />
        )}
        {picture === null && <Shadow id={shadowFor(c, library)} />}
      </div>
      <h3 id={titleId}>{name}</h3>
      <p class="facts">{summary(c, library)}</p>
      <p class="holes-left">{holes === 0 ? 'No holes' : holes === 1 ? '1 hole to fill' : `${holes} holes to fill`}</p>
      <a class="open" href={sheetHref(c.id)} aria-label={`Open ${name}`} />
      <button type="button" class="more" aria-label={`More for ${name}`} aria-haspopup="dialog" onClick={p.onMore}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </button>
    </li>
  );
}
