import { FIGURES } from './figures';
import type { ShadowId } from './shadows';

/** Stands in for a picture. */
export function Shadow({ id }: { id: ShadowId }) {
  return (
    <svg class="shadow" viewBox="0 0 200 250" aria-hidden="true">
      {FIGURES[id].map(([tone, outline], i) => (
        <path key={i} class={tone} d={outline} />
      ))}
    </svg>
  );
}
