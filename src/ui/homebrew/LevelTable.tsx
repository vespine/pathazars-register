// Levels 1 to 20 of a class or subclass, down the page. One feature is open at a time, in its own level.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { HIGHEST_LEVEL, LONGEST_LIST, newInnerId } from '../../homebrew/model';
import { atLevel, extraAttackFeature, hasSubclassChoice, improvementFeature, subclassFeature } from '../../homebrew/usualParts';
import { stepAt, type Choice, type Feature } from '../../rules/types';
import { FeatureEditor, featureLevelId, featureNameId } from './FeatureEditor';
import { useFocusNext } from './fields';

const LEVELS = Array.from({ length: HIGHEST_LEVEL }, (_, i) => i + 1);

const rowId = (f: Feature) => `open-${f.id}`;
const addId = (level: number) => `add-at-${level}`;
const nameOf = (f: Feature): string => f.name.trim() || 'Not named yet';

interface Value {
  id: string;
  text: string;
  /** It is new at this level, or was something else at the one before. */
  changed: boolean;
}

/** What grows with level, as it stands at this one. */
function valuesAt(features: Feature[], level: number): Value[] {
  return features.flatMap((f) => {
    if (!f.column || f.level > level) return [];
    const written = Object.fromEntries(Object.entries(f.column.values).filter(([, value]) => value.trim()));
    const value = stepAt(written, level);
    if (value === undefined) return [];
    const changed = level === f.level || stepAt(written, level - 1) !== value;
    return [{ id: f.id, text: `${f.column.name.trim() || nameOf(f)}: ${value}`, changed }];
  });
}

export function LevelTable(p: {
  note: string;
  features: Feature[];
  /** For a class: the choices that come with it, whose ids a new one must not share. Subclasses have no subclass choice. */
  classChoices?: Choice[];
  onChange(features: Feature[]): void;
}) {
  const { features, classChoices, onChange } = p;
  const [open, setOpen] = useState<string | null>(null);
  const focusNext = useFocusNext();

  // Closing a long feature above the one he taps must not move it from under his finger.
  const held = useRef<{ button: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!held.current) return;
    const { button, top } = held.current;
    held.current = null;
    const moved = button.getBoundingClientRect().top - top;
    if (moved !== 0) document.documentElement.scrollTop += moved;
  });

  const add = (feature: Feature) => {
    onChange([...features, feature]);
    setOpen(feature.id);
    focusNext(featureNameId(feature));
  };
  const close = (f: Feature) => {
    setOpen(null);
    focusNext(rowId(f));
  };
  const room = features.length < LONGEST_LIST;

  return (
    <section class="panel form-fields" aria-labelledby="levels-title">
      <h2 id="levels-title">Levels</h2>
      <p class="note">{p.note}</p>
      {room && (
        <div class="usual-parts" role="group" aria-labelledby="usual-title">
          <p id="usual-title">Add a common part, ready made:</p>
          <div class="toolbar">
            {classChoices && !hasSubclassChoice(features) && (
              <button type="button" onClick={() => add(subclassFeature(features, classChoices))}>
                Subclass choice
              </button>
            )}
            <button type="button" onClick={() => add(improvementFeature(features))}>
              Raise ability scores
            </button>
            <button type="button" onClick={() => add(extraAttackFeature())}>
              Extra Attack
            </button>
          </div>
        </div>
      )}
      <ol class="levels">
        {LEVELS.map((level) => {
          const here = features.filter((f) => f.level === level);
          const values = valuesAt(features, level);
          const editing = here.find((f) => f.id === open);
          return (
            <li key={level} class="level" aria-label={`Level ${level}`}>
              <h3>Level {level}</h3>
              <div class="level-features">
                {here.map((f) => (
                  <button
                    key={f.id}
                    id={rowId(f)}
                    type="button"
                    aria-expanded={f === editing}
                    onClick={(e) => {
                      held.current = { button: e.currentTarget, top: e.currentTarget.getBoundingClientRect().top };
                      setOpen(f === editing ? null : f.id);
                    }}
                  >
                    {nameOf(f)}
                  </button>
                ))}
                {values.length > 0 && (
                  <p class="note">
                    {values.map(({ id, text, changed }) => (
                      <span key={id} class={changed ? 'level-value changed' : 'level-value'}>
                        {text}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              {room && (
                <button
                  id={addId(level)}
                  type="button"
                  class="level-add"
                  aria-label={`Add a feature at level ${level}`}
                  onClick={() => add({ id: newInnerId(), name: '', level, text: '' })}
                >
                  Add a feature
                </button>
              )}
              {editing && (
                <FeatureEditor
                  key={editing.id}
                  feature={editing}
                  withLevel
                  onChange={(next) => {
                    const moved = next.level !== editing.level;
                    const result = moved ? atLevel({ ...next, level: editing.level }, next.level) : next;
                    onChange(features.map((f) => (f === editing ? result : f)));
                    // It is now in another part of the page, still open.
                    if (moved) focusNext(featureLevelId(editing));
                  }}
                  onRemove={() => {
                    onChange(features.filter((f) => f !== editing));
                    setOpen(null);
                    focusNext(addId(level));
                  }}
                  actions={
                    <button type="button" class="primary" onClick={() => close(editing)}>
                      Done
                    </button>
                  }
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
