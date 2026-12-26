// Gives him backup files. Each function returns what he must be told is not in the file, or null.
// Homebrew is as this window last knew it, so call `loadLatest` first where another may have changed it.

import { makeBackup, type Contents } from '../character/backup';
import type { Character } from '../character/model';
import type { Homebrew } from '../homebrew/model';
import { missingFrom, neededBy, withClasses } from '../homebrew/uses';
import { downloadText } from './download';
import { displayName } from './format';
import { heldHomebrew } from './heldHomebrew';

function post(contents: Contents, scope: 'all' | 'one'): void {
  const { filename, text } = makeBackup(contents, new Date(), scope);
  downloadText(filename, text);
}

/** These characters and all of the homebrew, used or not. */
export function postEverything(characters: Character[]): string | null {
  const { items, failed } = heldHomebrew();
  post({ characters, homebrew: items }, 'all');
  if (!failed) return null;
  return items.length === 0
    ? "Your homebrew couldn't be read, so it is not in the file you just posted."
    : "Your homebrew couldn't be read just now. The file you just posted has only what was read before, so some may be missing or out of date.";
}

/** One character, with the homebrew it uses. */
export function postCharacter(c: Character): string | null {
  const homebrew = neededBy([c], heldHomebrew().items);
  post({ characters: [c], homebrew }, 'one');
  return missingFrom(homebrew, c)
    ? `${displayName(c)} uses homebrew that is not in the file you just posted, because it couldn't be read or has been deleted.`
    : null;
}

/** One homebrew item. A subclass brings its class, if that is homebrew, as it is no use without it. */
export function postHomebrew(h: Homebrew): void {
  post({ characters: [], homebrew: withClasses([h], heldHomebrew().items) }, 'one');
}
