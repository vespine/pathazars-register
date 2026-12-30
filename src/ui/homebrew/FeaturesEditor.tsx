import { useLayoutEffect } from 'preact/hooks';
import type { HintId } from '../../homebrew/hints';
import { LONGEST_LIST, newInnerId } from '../../homebrew/model';
import type { Feature } from '../../rules/types';
import { FeatureEditor, featureId, featureNameId } from './FeatureEditor';
import { useFocusNext } from './fields';
import { takeTrait } from './guide/moving';
import { Hint } from './Hints';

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
  const moveId = (f: Feature, way: 'up' | 'down') => `feature-${f.id}-${way}`;

  useLayoutEffect(() => {
    const id = takeTrait();
    const editor = id && document.getElementById(featureId({ id }));
    if (!editor) return;
    editor.focus({ preventScroll: true });
    editor.scrollIntoView?.(); // jsdom has none
  }, []);

  const add = () => {
    const feature: Feature = { id: newInnerId(), name: '', level: 1, text: '' };
    onChange([...features, feature]);
    focusNext(featureNameId(feature));
  };
  const move = (from: number, to: number) => {
    const feature = features[from]!;
    const next = features.filter((f) => f !== feature);
    next.splice(to, 0, feature);
    onChange(next);
    // The same button, or the other one once it can go no further.
    const up = to < from;
    const canGoOn = up ? to > 0 : to < next.length - 1;
    focusNext(moveId(feature, up === canGoOn ? 'up' : 'down'));
  };

  return (
    <section class="features-editor" aria-labelledby={`${addId}-title`}>
      <h2 id={`${addId}-title`}>{p.title}</h2>
      <p class="note">{p.note}</p>
      <Hint id={p.hint} of={p.title} />
      {features.map((f, i) => {
        const name = f.name.trim() || 'Not named yet';
        return (
          <FeatureEditor
            key={f.id}
            feature={f}
            withLevel={false}
            onChange={(next) => onChange(features.map((other) => (other === f ? next : other)))}
            onRemove={() => {
              onChange(features.filter((other) => other !== f));
              focusNext(addId);
            }}
            actions={
              features.length > 1 && (
                <>
                  <button id={moveId(f, 'up')} type="button" aria-label={`Move up: ${name}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    Move up
                  </button>
                  <button
                    id={moveId(f, 'down')}
                    type="button"
                    aria-label={`Move down: ${name}`}
                    disabled={i === features.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    Move down
                  </button>
                </>
              )
            }
          />
        );
      })}
      {features.length < LONGEST_LIST && (
        <button id={addId} type="button" class="primary" onClick={add}>
          Add a {p.one}
        </button>
      )}
    </section>
  );
}
