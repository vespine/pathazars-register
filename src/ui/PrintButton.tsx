import { useLayoutEffect, useState } from 'preact/hooks';

/** The PDF's suggested filename comes from this, so it keeps only what a filename allows. */
const printTitle = (name: string, what: string): string =>
  name.replace(/[\\/:*?"<>|\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim() || `Unnamed ${what}`;

/** Opens the print screen. While this is shown, the browser's own print menu gives the same page. */
export function PrintButton({ name, what = 'character', descriptions }: {
  name: string;
  what?: 'character' | 'monster';
  /** Whether to print what each spell does. Only for a character with spells. */
  descriptions?: { on: boolean; onChange(on: boolean): void };
}) {
  const [failed, setFailed] = useState(false);

  // A layout effect, so that leaving the sheet puts the title back at once.
  useLayoutEffect(() => {
    const appTitle = document.title;
    const before = () => {
      document.title = printTitle(name, what);
    };
    const after = () => {
      document.title = appTitle;
    };
    addEventListener('beforeprint', before);
    addEventListener('afterprint', after);
    return () => {
      removeEventListener('beforeprint', before);
      removeEventListener('afterprint', after);
      after();
    };
  }, [name, what]);

  const print = () => {
    setFailed(false);
    try {
      // Missing altogether in some browsers, which also throws.
      window.print();
    } catch {
      setFailed(true);
    }
  };

  return (
    <div class="print-option">
      <button type="button" aria-describedby="print-hint" onClick={print}>
        Print or save as PDF
      </button>
      {descriptions && (
        <label class="option">
          <input type="checkbox" checked={descriptions.on} onChange={(e) => descriptions.onChange(e.currentTarget.checked)} />
          Print the spell descriptions too
        </label>
      )}
      <p class="note" id="print-hint">
        For paper or a PDF. To be able to load a {what} again, post a copy (backup).
      </p>
      {failed && (
        <p class="alert" role="alert">
          This device couldn't open its print screen.
        </p>
      )}
    </div>
  );
}
