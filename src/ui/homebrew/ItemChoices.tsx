import { usualLabel, type HomebrewKind } from '../../homebrew/model';
import { itemName } from '../../homebrew/onSheet';
import type { Choice, ContentItem } from '../../rules/types';
import { ChoiceEditor } from './ChoiceEditor';

/** The choices that come with an item itself and have no fields of their own, such as a kind of Gaming Set. */
export function ItemChoices(p: {
  kind: HomebrewKind;
  item: ContentItem;
  /** Those that the form shows in another way. */
  shown?: (Choice | undefined)[];
  onChange(choices: Choice[]): void;
}) {
  const { choices, name } = p.item;
  return (
    <>
      {choices
        .filter((c) => !p.shown?.includes(c))
        .map((c) => (
          <ChoiceEditor
            key={c.id}
            id={`choice-${c.id}`}
            choice={c}
            placeholder={usualLabel(itemName(p.kind, name), c.kind)}
            forGood
            onChange={(next) => p.onChange(choices.map((other) => (other === c ? next : other)))}
            onRemove={() => p.onChange(choices.filter((other) => other !== c))}
          />
        ))}
    </>
  );
}
