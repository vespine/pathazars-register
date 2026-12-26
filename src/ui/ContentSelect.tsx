/** A drop-down of content, which can always be set back to nothing. */
export function ContentSelect(p: {
  id: string;
  label: string;
  none: string;
  value: string | null;
  items: { id: string; name: string }[];
  /** Something to know about the chosen item. */
  note?: string | false;
  onChange(id: string | null): void;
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
        {p.items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
          </option>
        ))}
        {unknown && <option value={p.value!}>Not in this version</option>}
      </select>
      {p.note && (
        <p class="note" id={`${p.id}-note`}>
          {p.note}
        </p>
      )}
    </div>
  );
}
