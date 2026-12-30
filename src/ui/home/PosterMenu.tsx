import { Dialog } from '../Dialog';
import { lastChanged } from '../format';

export interface PosterActions {
  onPicture(): void;
  onTakeOff(): void;
  onDuplicate(): void;
  onPost(): void;
  onDelete(): void;
}

export interface MenuWords {
  delete: string;
  /** What he should know before he posts a copy. */
  beforePosting?: string;
}

/** Everything that can be done with a character or a monster besides opening it. */
export function PosterMenu(p: {
  name: string;
  record: { updatedAt: string };
  words: MenuWords;
  hasPicture: boolean;
  actions: PosterActions;
  onClose(): void;
}) {
  const { actions, words } = p;
  return (
    <Dialog
      title={p.name}
      onClose={p.onClose}
      buttons={(close) => {
        // Closed first, which puts the focus back on ⋯ before the action moves it or opens another box.
        const action = (label: string, act: () => void, more: { class?: 'danger'; 'aria-describedby'?: string } = {}) => (
          <button
            type="button"
            {...more}
            onClick={() => {
              close();
              act();
            }}
          >
            {label}
          </button>
        );
        return (
          <div class="poster-menu">
            {action(p.hasPicture ? 'Change the picture' : 'Add a picture', actions.onPicture)}
            {p.hasPicture && action('Take the picture off', actions.onTakeOff)}
            {action('Duplicate', actions.onDuplicate)}
            {action('Post a copy (backup)', actions.onPost, words.beforePosting ? { 'aria-describedby': 'before-posting' } : {})}
            {words.beforePosting && (
              <p class="note" id="before-posting">
                {words.beforePosting}
              </p>
            )}
            {action(words.delete, actions.onDelete, { class: 'danger' })}
            <button type="button" onClick={close}>
              Close
            </button>
          </div>
        );
      }}
    >
      <p class="note">Last changed {lastChanged(p.record)}</p>
    </Dialog>
  );
}
