import type { Character } from '../../character/model';
import { Dialog } from '../Dialog';
import { displayName, lastChanged } from '../format';

export interface PosterActions {
  onPicture(): void;
  onTakeOff(): void;
  onDuplicate(): void;
  onPost(): void;
  onDelete(): void;
}

/** Everything that can be done with a character besides opening it. */
export function PosterMenu(p: { character: Character; hasPicture: boolean; actions: PosterActions; onClose(): void }) {
  const { actions } = p;
  return (
    <Dialog
      title={displayName(p.character)}
      onClose={p.onClose}
      buttons={(close) => {
        // Closed first, which puts the focus back on ⋯ before the action moves it or opens another box.
        const action = (words: string, act: () => void, kind?: 'danger') => (
          <button
            type="button"
            class={kind}
            onClick={() => {
              close();
              act();
            }}
          >
            {words}
          </button>
        );
        return (
          <div class="poster-menu">
            {action(p.hasPicture ? 'Change the picture' : 'Add a picture', actions.onPicture)}
            {p.hasPicture && action('Take the picture off', actions.onTakeOff)}
            {action('Duplicate', actions.onDuplicate)}
            {action('Post a copy (backup)', actions.onPost)}
            {action('Strike from the register (delete)', actions.onDelete, 'danger')}
            <button type="button" onClick={close}>
              Close
            </button>
          </div>
        );
      }}
    >
      <p class="note">Last changed {lastChanged(p.character)}</p>
    </Dialog>
  );
}
