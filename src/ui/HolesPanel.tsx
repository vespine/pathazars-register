import type { ActiveChoice, Hole } from '../rules/derive';
import { holeText } from './holes';

const holeButtonId = (hole: Hole) => `hole-${hole.id}`;

/** Focuses the hole now at this place in the list, or the heading if there are none. */
export function focusHole(holes: Hole[], index: number): void {
  const hole = holes[Math.min(Math.max(index, 0), holes.length - 1)];
  document.getElementById(hole ? holeButtonId(hole) : 'holes-title')?.focus();
}

export function HolesPanel(p: { holes: Hole[]; choices: ActiveChoice[]; onOpen(hole: Hole): void }) {
  const texts = p.holes.map((hole) => {
    const count = p.choices.find((a) => a.key === hole.choiceKey)?.count;
    return { hole, ...holeText(hole, count) };
  });
  // One joke at a time.
  const quipped = texts.find((t) => t.quip);

  return (
    <section class="panel holes" aria-labelledby="holes-title">
      <h2 id="holes-title" tabIndex={-1}>
        Holes in the record <small>{p.holes.length > 0 && `Still to choose: ${p.holes.length}`}</small>
      </h2>
      {p.holes.length === 0 && <p>No holes. I hardly know what to do with myself.</p>}
      <ul class="rows">
        {texts.map((t) => (
          <li key={t.hole.id}>
            <button id={holeButtonId(t.hole)} type="button" class="row" onClick={() => p.onOpen(t.hole)}>
              {t.plain}
            </button>
            {t === quipped && <p class="quip">{t.quip}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
