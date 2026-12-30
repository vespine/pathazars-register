import type { ComponentChildren } from 'preact';

/** Gives back the buttons that move one of these up and down. `start` begins their ids. */
export function useOrder<T extends { id: string; name: string }>(
  items: T[], onChange: (items: T[]) => void, start: string, focusNext: (id: string) => void,
): (item: T) => ComponentChildren {
  const moveId = ({ id }: T, way: 'up' | 'down') => `${start}-${id}-${way}`;
  const move = (item: T, from: number, to: number) => {
    const next = items.filter((other) => other !== item);
    next.splice(to, 0, item);
    onChange(next);
    // The same button, or the other one once it can go no further.
    const up = to < from;
    const canGoOn = up ? to > 0 : to < next.length - 1;
    focusNext(moveId(item, up === canGoOn ? 'up' : 'down'));
  };
  return (item) => {
    if (items.length < 2) return null;
    const i = items.indexOf(item);
    const name = item.name.trim() || 'Not named yet';
    return (
      <>
        <button id={moveId(item, 'up')} type="button" aria-label={`Move up: ${name}`} disabled={i === 0} onClick={() => move(item, i, i - 1)}>
          Move up
        </button>
        <button
          id={moveId(item, 'down')}
          type="button"
          aria-label={`Move down: ${name}`}
          disabled={i === items.length - 1}
          onClick={() => move(item, i, i + 1)}
        >
          Move down
        </button>
      </>
    );
  };
}
