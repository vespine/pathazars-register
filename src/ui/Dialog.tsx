import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';

/** A modal box. The buttons are given `close`, so the browser puts the focus back. */
export function Dialog(p: {
  title: string;
  onClose(): void;
  children?: ComponentChildren;
  buttons(close: () => void): ComponentChildren;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => ref.current!.showModal(), []);
  const close = () => ref.current!.close();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={p.onClose}
      // Only a tap on the backdrop has the dialog itself as its target.
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div class="dialog-body">
        <h2 id={titleId}>{p.title}</h2>
        {p.children && <div class="dialog-content">{p.children}</div>}
        <div class="dialog-buttons">{p.buttons(close)}</div>
      </div>
    </dialog>
  );
}
