/** Something he has, in the list above the cards. */
export function Had(p: {
  name: string;
  note?: string;
  /** Opens the form at it. */
  onChange?(): void;
  /** What taking it off is called. "Take off" when missing. */
  verb?: string;
  takeOffId: string;
  onTakeOff(): void;
}) {
  const { name, verb = 'Take off' } = p;
  return (
    <li aria-label={name}>
      <span class="had-name">
        <strong>{name}</strong>
        <small>{p.note}</small>
      </span>
      <span class="had-buttons">
        {p.onChange && (
          <button type="button" aria-label={`Change ${name}`} onClick={p.onChange}>
            Change
          </button>
        )}
        <button id={p.takeOffId} type="button" aria-label={`${verb}: ${name}`} onClick={p.onTakeOff}>
          {verb}
        </button>
      </span>
    </li>
  );
}
