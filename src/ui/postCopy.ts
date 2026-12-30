// Gives him backup files. Each function gives back what he must be told is missing or may be out of date, or null.
// Homebrew is as this window last knew it, so call `loadLatest` first where another may have changed it.

import { makeBackup, type Contents } from '../character/backup';
import type { Character } from '../character/model';
import type { Picture } from '../character/picture';
import type { Homebrew } from '../homebrew/model';
import { monsterName, type Monster } from '../monsters/model';
import { lacksClass, missingFrom, neededBy, withClasses } from '../homebrew/uses';
import { readPictures } from '../storage/db';
import { downloadText } from './download';
import { displayName, homebrewName } from './format';
import { heldHomebrew } from './heldHomebrew';

function post(contents: Contents, scope: 'all' | 'one'): void {
  const { filename, text } = makeBackup(contents, new Date(), scope);
  downloadText(filename, text);
}

const PICTURES_UNREAD = "Your pictures couldn't be read just now, so they are not in the file you just posted.";

/** null if they can't be read, which never stops the file from being made. */
const picturesNow = (): Promise<Map<string, Picture> | null> => readPictures().catch(() => null);

const inOne = (warnings: string[]): string | null => warnings.join(' ') || null;

/**
 * These characters and monsters with their pictures, and all of the homebrew, used or not. `charactersRead` is
 * false if nothing could be read just now, and `monstersRead` if the monsters could not. `complete` is false if
 * anything may be missing or out of date for want of a read.
 * Records that can't be opened don't count: the roll already says that no copy includes them.
 */
export async function postEverything(
  characters: Character[],
  charactersRead: boolean,
  monsters: Monster[],
  monstersRead: boolean,
): Promise<{ complete: boolean; warning: string | null }> {
  const pictures = await picturesNow();
  const { items, failed } = heldHomebrew();
  post({ characters, homebrew: items, monsters, pictures: pictures ?? new Map() }, 'all');
  const warnings: string[] = [];
  /** Those of which it has only what was known before. */
  const old: string[] = charactersRead ? [] : ['characters', 'homebrew'];
  if (charactersRead && failed) {
    if (items.length > 0) old.push('homebrew');
    else warnings.push("Your homebrew couldn't be read, so it is not in the file you just posted.");
  }
  // If nothing could be read, monsters are only worth a word to someone who has some.
  if (monsters.length > 0 && !(charactersRead && monstersRead)) old.push('monsters');
  else if (!monstersRead) warnings.push("Your monsters couldn't be read, so they are not in the file you just posted.");
  if (old.length > 0) {
    const what = old.length > 1 ? `${old.slice(0, -1).join(', ')} and ${old.at(-1)}` : old[0];
    warnings.push(
      `Your ${what} couldn't be read just now. The file you just posted has only what was last read, so some may be missing or out of date.`,
    );
  }
  if (!pictures && characters.length + monsters.length > 0) warnings.push(PICTURES_UNREAD);
  return { complete: warnings.length === 0, warning: inOne(warnings) };
}

const lastRead = (what: string, has: string) =>
  `Your ${what} couldn't be read just now. The file you just posted has ${has} as last read, so it may be out of date.`;

const LOST = "is not in the file you just posted, because it couldn't be read or has been deleted.";

/** One character, with its picture and the homebrew it uses. `isLatest` is false if it could not be read just now. */
export async function postCharacter(c: Character, isLatest = true): Promise<string | null> {
  const pictures = await picturesNow();
  const { items, failed } = heldHomebrew();
  const homebrew = neededBy([c], items);
  post({ characters: [c], homebrew, monsters: [], pictures: pictures ?? new Map() }, 'one');
  const warnings: string[] = [];
  if (!isLatest) warnings.push(lastRead('characters', displayName(c)));
  else if (failed && homebrew.length > 0) warnings.push(lastRead('homebrew', 'it'));
  if (missingFrom(homebrew, c)) warnings.push(`${displayName(c)} uses homebrew that ${LOST}`);
  if (!pictures) warnings.push(PICTURES_UNREAD);
  return inOne(warnings);
}

/** One homebrew item. A subclass brings its class, if that is homebrew, as it is no use without it. */
export function postHomebrew(h: Homebrew): string | null {
  const { items, failed } = heldHomebrew();
  const homebrew = withClasses([h], items);
  post({ characters: [], homebrew, monsters: [], pictures: new Map() }, 'one');
  const warnings: string[] = [];
  if (failed) warnings.push(lastRead('homebrew', 'it'));
  if (lacksClass(homebrew, h)) warnings.push(`${homebrewName(h)} belongs to a homebrew class that ${LOST}`);
  return inOne(warnings);
}

/** To be said wherever one monster is posted alone. It mustn't tell a player that there is a secret. */
export const SECRET_INSIDE = 'The copy has both sides in it, so it is for a Dungeon Master.';

/** One monster, with its picture and its secret. `isLatest` is false if it could not be read just now. */
export async function postMonster(m: Monster, isLatest = true): Promise<string | null> {
  const pictures = await picturesNow();
  post({ characters: [], homebrew: [], monsters: [m], pictures: pictures ?? new Map() }, 'one');
  const warnings: string[] = [];
  if (!isLatest) warnings.push(lastRead('monsters', monsterName(m)));
  if (!pictures) warnings.push(PICTURES_UNREAD);
  return inOne(warnings);
}
