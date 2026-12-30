import type { HintId } from '../../homebrew/hints';
import { LONGEST_LIST, newInnerId } from '../../homebrew/model';
import type { Feature } from '../../rules/types';
import { FeatureEditor, featureNameId } from './FeatureEditor';
import { useFocusNext } from './fields';
import { useOpenAtPart } from './guide/moving';
import { Hint } from './Hints';
import { useOrder } from './useOrder';

/** A list of traits or feats, which can be added to and put in order. */
export function FeaturesEditor(p: {
  title: string;
  /** What one is called, such as "trait". */
  one: string;
  note: string;
  hint: HintId;
  features: Feature[];
  onChange(features: Feature[]): void;
}) {
  const { features, onChange } = p;
  const focusNext = useFocusNext();
  const addId = `add-${p.one}`;

  useOpenAtPart();

  const add = () => {
    const feature: Feature = { id: newInnerId(), name: '', level: 1, text: '' };
    onChange([...features, feature]);
    focusNext(featureNameId(feature));
  };
  const moveButtons = useOrder(features, onChange, 'feature', focusNext);

  return (
    <section class="features-editor" aria-labelledby={`${addId}-title`}>
      <h2 id={`${addId}-title`}>{p.title}</h2>
      <p class="note">{p.note}</p>
      <Hint id={p.hint} of={p.title} />
      {features.map((f) => (
        <FeatureEditor
          key={f.id}
          feature={f}
          withLevel={false}
          onChange={(next) => onChange(features.map((other) => (other === f ? next : other)))}
          onRemove={() => {
            onChange(features.filter((other) => other !== f));
            focusNext(addId);
          }}
          actions={moveButtons(f)}
        />
      ))}
      {features.length < LONGEST_LIST && (
        <button id={addId} type="button" class="primary" onClick={add}>
          Add a {p.one}
        </button>
      )}
    </section>
  );
}
