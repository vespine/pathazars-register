import type { Hole } from '../rules/derive';

const QUIPS: Record<string, string> = {
  name: 'A fine start. Whose is it?',
  species: "Species left blank. I shan't guess.",
  class: 'No calling listed. The line is patient.',
  background: "No background given. I've had worse gaps.",
  abilities: "Numbers missing. I've filed emptier.",
};

/** What a hole says. `count` is how many the choice asks for in all. */
export function holeText(h: Hole, count = h.missing): { plain: string; quip?: string } {
  if (!h.choiceKey) {
    const plain = h.id === 'abilities' ? `${h.label}: ${h.missing} blank` : h.label;
    return { plain, quip: QUIPS[h.id] };
  }
  if (h.missing < count) return { plain: `${h.label}: ${h.missing} more` };
  return { plain: count === 1 ? h.label : `${h.label}: choose ${count}` };
}
