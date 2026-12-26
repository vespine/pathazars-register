// Gives him backup files. Each function gives back what he must be told is missing or may be out of date, or null.
// Homebrew is as this window last knew it, so call `loadLatest` first where another may have changed it.

import { makeBackup, type Contents } from '../character/backup';
import type { Character } from '../character/model';
import type { Homebrew } from '../homebrew/model';
import { lacksClass, missingFrom, neededBy, withClasses } from '../homebrew/uses';
import { downloadText } from './download';
import { displayName, homebrewName } from './format';
import { heldHomebrew } from './heldHomebrew';

function post(contents: Contents, scope: 'all' | 'one'): void {
  const { filename, text } = makeBackup(contents, new Date(), scope);
  downloadText(filename, text);
}

/**
 * These characters and all of the homebrew, used or not. `charactersRead` is false if they could not
 * be read just now. `complete` is false if anything may be missing or out of date for want of a read.
 * Records that can't be opened don't count: the roll already says that no copy includes them.
 */
export function postEverything(
  characters: Character[],
  charactersRead: boolean,
): { complete: boolean; warning: string | null } {
  const { items, failed } = heldHomebrew();
  post({ characters, homebrew: items }, 'all');
  if (charactersRead && !failed) return { complete: true, warning: null };
  if (charactersRead && items.length === 0) {
    return { complete: false, warning: "Your homebrew couldn't be read, so it is not in the file you just posted." };
  }
  const what = charactersRead ? 'homebrew' : 'characters and homebrew';
  return {
    complete: false,
    warning: `Your ${what} couldn't be read just now. The file you just posted has only what was last read, so some may be missing or out of date.`,
  };
}

const lastRead = (what: string, has: string) =>
  `Your ${what} couldn't be read just now. The file you just posted has ${has} as last read, so it may be out of date.`;

const LOST = "is not in the file you just posted, because it couldn't be read or has been deleted.";

/** One character, with the homebrew it uses. `isLatest` is false if it could not be read just now. */
export function postCharacter(c: Character, isLatest = true): string | null {
  const { items, failed } = heldHomebrew();
  const homebrew = neededBy([c], items);
  post({ characters: [c], homebrew }, 'one');
  const warnings: string[] = [];
  if (!isLatest) warnings.push(lastRead('characters', displayName(c)));
  else if (failed && homebrew.length > 0) warnings.push(lastRead('homebrew', 'it'));
  if (missingFrom(homebrew, c)) warnings.push(`${displayName(c)} uses homebrew that ${LOST}`);
  return warnings.join(' ') || null;
}

/** One homebrew item. A subclass brings its class, if that is homebrew, as it is no use without it. */
export function postHomebrew(h: Homebrew): string | null {
  const { items, failed } = heldHomebrew();
  const homebrew = withClasses([h], items);
  post({ characters: [], homebrew }, 'one');
  const warnings: string[] = [];
  if (failed) warnings.push(lastRead('homebrew', 'it'));
  if (lacksClass(homebrew, h)) warnings.push(`${homebrewName(h)} belongs to a homebrew class that ${LOST}`);
  return warnings.join(' ') || null;
}
