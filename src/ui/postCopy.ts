import { makeBackup } from '../character/backup';
import type { Character } from '../character/model';
import { downloadText } from './download';

/** Gives him a backup file of everything, or of one character. */
export function postCopy(characters: Character[], scope: 'all' | 'one'): void {
  const { filename, text } = makeBackup(characters, new Date(), scope);
  downloadText(filename, text);
}
