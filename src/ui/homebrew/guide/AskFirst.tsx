import { Dialog } from '../../Dialog';

/** Before something of his is gone. */
export function AskFirst(p: { title: string; words: string; yes: string; no?: string; onYes(): void; onClose(): void }) {
  return (
    <Dialog
      title={p.title}
      onClose={p.onClose}
      buttons={(close) => (
        <>
          <button type="button" onClick={close}>
            {p.no ?? 'Keep it'}
          </button>
          <button
            type="button"
            class="danger"
            onClick={() => {
              close();
              p.onYes();
            }}
          >
            {p.yes}
          </button>
        </>
      )}
    >
      <p>{p.words}</p>
    </Dialog>
  );
}
