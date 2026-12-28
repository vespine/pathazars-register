/** What stands with a part that the forms keep as it is. */
const KEPT = "You can't change this here yet, but it is kept.";

/** A part of a feature that the form has no fields for, in words. */
export const KeptLines = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
    <p class="note">{KEPT}</p>
  </>
);
