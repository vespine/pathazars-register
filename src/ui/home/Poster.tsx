import type { Character } from '../../character/model';
import { derive } from '../../rules/derive';
import { displayName, summary } from '../format';
import { useLibrary } from '../LibraryContext';
import { sheetHref } from '../useRoute';
import { FIGURES } from './figures';
import { Pinned, type PinnedProps } from './Pinned';
import { shadowFor } from './shadows';

/** One character on the notice board. */
export function Poster({ character: c, ...rest }: PinnedProps & { character: Character }) {
  const library = useLibrary();
  const holes = derive(c, library).holes.length;
  return (
    <Pinned {...rest} name={displayName(c)} href={sheetHref(c.id)} figure={FIGURES[shadowFor(c, library)]}>
      <p class="facts">{summary(c, library)}</p>
      <p class="holes-left">{holes === 0 ? 'No holes' : holes === 1 ? '1 hole to fill' : `${holes} holes to fill`}</p>
    </Pinned>
  );
}
