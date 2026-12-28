// Homebrew as the sheet and the pickers show it. The forms never see this: what he has typed so far is
// kept as it is, while on a sheet a missing name gets a stand-in and an unfinished part is left out.

import { maxAmount } from '../rules/amounts';
import type { Amount, Choice, ContentItem, Feature, Option, Tracker } from '../rules/types';
import { usualFeatureLabel, usualLabel, type Homebrew, type HomebrewKind } from './model';

/** What each kind calls its features. */
export const FEATURE_WORDS: Record<HomebrewKind, string> = {
  species: 'trait',
  background: 'feat',
  class: 'feature',
  subclass: 'feature',
};

const named = (name: string, otherwise: string): string => (name.trim() ? name : otherwise);

export const itemName = (kind: HomebrewKind, name: string): string => name.trim() || `Unnamed ${kind}`;

/** Whether there is anything to pick. A tool or language is only its name, and equipment only its text. */
function begun(kind: Choice['kind'], o: Option): boolean {
  const name = o.name.trim() !== '';
  const text = (o.text ?? '').trim() !== '';
  if (kind === 'tool' || kind === 'language') return name;
  if (kind === 'equipment') return text;
  return name || text || o.effects !== undefined || o.choices !== undefined;
}

function choiceForSheet(choice: Choice, label: string): Choice {
  const result = { ...choice, label: named(choice.label, label) };
  // These get their options from elsewhere.
  if (choice.kind === 'subclass' || choice.kind === 'expertise' || choice.kind === 'spell') return result;
  const options = choice.options.filter((o) => begun(choice.kind, o)).map(optionForSheet);
  // Asking for more than there is to pick would leave a hole that can never be filled.
  const times = (o: Option) => (choice.kind === 'abilityBoost' ? (choice.maxEach ?? Infinity) : (o.repeat ?? 1));
  const most = options.reduce((sum, o) => sum + times(o), 0);
  const count = Object.fromEntries(Object.entries(choice.count).map(([level, n]) => [level, Math.min(n, most)]));
  return { ...result, options, count };
}

function optionForSheet(o: Option): Option {
  const name = named(o.name, 'Unnamed option');
  return { ...o, name, ...(o.choices && { choices: o.choices.map((c) => choiceForSheet(c, name)) }) };
}

/** No number filled in yet, whichever way it is to be worked out. */
function isBlank(a: Amount | null): boolean {
  if (typeof a !== 'object' || a === null) return a === 0;
  if ('byLevel' in a) return Object.keys(a.byLevel).length === 0;
  return 'perLevel' in a && a.perLevel === 0;
}

function trackerForSheet(t: Tracker, featureName: string): Tracker {
  // A counter whose limit is still blank must not be stuck at 0.
  const max = t.mode === 'counter' && isBlank(maxAmount(t.max)) ? null : t.max;
  return { ...t, max, name: named(t.name, featureName) };
}

function featureForSheet(f: Feature, word: string, copyName: string | undefined): Feature {
  const name = named(f.name, `Unnamed ${word}`);
  const { column, tracker, choices } = f;
  return {
    ...f,
    name,
    ...(tracker && { tracker: trackerForSheet(tracker, name) }),
    ...(choices && { choices: choices.map((c) => choiceForSheet(c, usualFeatureLabel(name, c.kind, copyName))) }),
    ...(column && {
      column: {
        name: named(column.name, name),
        values: Object.fromEntries(Object.entries(column.values).filter(([, value]) => value.trim())),
      },
    }),
  };
}

export function forSheet({ kind, item }: Homebrew): ContentItem {
  const name = itemName(kind, item.name);
  const copyName = 'subclassesFrom' in item ? name : undefined;
  return {
    ...item,
    name,
    features: item.features.map((f) => featureForSheet(f, FEATURE_WORDS[kind], copyName)),
    choices: item.choices.map((c) => choiceForSheet(c, usualLabel(name, c.kind))),
  };
}
