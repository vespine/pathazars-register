import type { ComponentChildren } from 'preact';
import type { ContentItem } from '../rules/types';
import { missingName } from './format';

interface Item {
  id: string;
  name: string;
  /** Items with one are grouped by it. */
  source?: ContentItem['source'];
}

/** The groups that he sees content in, wherever he picks from it. */
export const SOURCES: [ContentItem['source'], string][] = [
  ['srd', 'Included'],
  ['homebrew', 'Homebrew'],
];

/** A drop-down of content, which can always be set back to nothing. */
export function ContentSelect(p: {
  id: string;
  label: string;
  none: string;
  value: string | null;
  items: Item[];
  /** Something to know about the chosen item. */
  note?: ComponentChildren;
  onChange(id: string | null): void;
  /** Goes below the drop-down. */
  children?: ComponentChildren;
}) {
  const unknown = p.value !== null && !p.items.some((i) => i.id === p.value);
  return (
    <div class="field">
      <label for={p.id}>{p.label}</label>
      <select
        id={p.id}
        aria-describedby={p.note ? `${p.id}-note` : undefined}
        value={p.value ?? ''}
        onChange={(e) => p.onChange(e.currentTarget.value || null)}
      >
        <option value="">{p.none}</option>
        {p.items.filter((i) => !i.source).map(asOption)}
        {SOURCES.map(([source, words]) => {
          const items = p.items.filter((i) => i.source === source);
          return (
            items.length > 0 && (
              <optgroup key={source} label={words}>
                {items.map(asOption)}
              </optgroup>
            )
          );
        })}
        {unknown && <option value={p.value!}>{missingName(p.value!)}</option>}
      </select>
      {p.note && (
        <p class="note" id={`${p.id}-note`}>
          {p.note}
        </p>
      )}
      {p.children}
    </div>
  );
}

const asOption = ({ id, name }: Item) => (
  <option key={id} value={id}>
    {name}
  </option>
);
