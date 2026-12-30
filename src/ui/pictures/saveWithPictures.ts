import type { Contents } from '../../character/backup';
import { saveAll } from '../../storage/db';

/**
 * Saves all of them, or all but the pictures if those are what stands in the way, as when storage is
 * full. False if the pictures were left out.
 */
export async function saveWithPictures(records: Contents): Promise<boolean> {
  try {
    await saveAll(records);
    return true;
  } catch (error) {
    if (records.pictures.size === 0) throw error;
    await saveAll({ ...records, pictures: new Map() });
    return false;
  }
}
