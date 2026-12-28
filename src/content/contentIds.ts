// Lists every id that a saved character or a homebrew item may hold, one line each.
// published-ids.json keeps the list, and `npm run lock-ids` adds to it.

import type { Choice, ContentItem, Library } from '../rules/types';

export const putThemBack = (missing: string[]): string =>
  `These were published, so saved characters may use them. Put them back: ${missing.join(', ')}`;

/** A choice inside an option is named as a character stores it: `choice/option/choice`. */
const choiceIds = (owner: string, choices: Choice[], prefix = ''): string[] =>
  choices.flatMap((c) => {
    const key = `${prefix}${c.id}`;
    return [
      // With its kind, because picks made for one kind may not count for another.
      `${owner} choice ${key} (${c.kind})`,
      ...c.options.flatMap((o) => [
        `${owner} choice ${key} option ${o.id}`,
        ...choiceIds(owner, o.choices ?? [], `${key}/${o.id}/`),
      ]),
    ];
  });

const insideIds = ({ id, features, choices }: ContentItem): string[] => [
  ...choiceIds(id, choices),
  ...features.flatMap((f) => [
    `${id} feature ${f.id}`,
    ...(f.tracker ? [`${id} tracker ${f.tracker.id}`] : []),
    ...choiceIds(id, f.choices ?? []),
  ]),
];

export function contentIds(lib: Library): string[] {
  const items: ContentItem[] = [...lib.species, ...lib.classes, ...lib.subclasses, ...lib.backgrounds];
  return [
    ...lib.species.map((s) => `species ${s.id}`),
    ...lib.classes.map((c) => `class ${c.id}`),
    // With its class, because a character offers only its own class's subclasses.
    ...lib.subclasses.map((s) => `subclass ${s.id} of ${s.classId}`),
    ...lib.backgrounds.map((b) => `background ${b.id}`),
    ...lib.armor.map((a) => `armor ${a.id}`),
    ...lib.spells.map((s) => `spell ${s.id}`),
    ...lib.skills.map((s) => `skill ${s.id}`),
    ...choiceIds('common', lib.common),
    ...items.flatMap(insideIds),
  ].sort();
}
