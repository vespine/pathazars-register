// What a subclass says about its class, which may have been deleted.

import { useEffect, useState } from 'preact/hooks';
import { isHomebrewId } from '../../homebrew/model';
import { deletedClassName } from '../../storage/db';
import { couldNotOpen } from '../heldHomebrew';
import { useLibrary } from '../LibraryContext';

/** What a missing class was called, if it was deleted on this device. */
function useDeletedName(classId: string, missing: boolean): string | null {
  const [found, setFound] = useState<{ classId: string; name: string | null } | null>(null);
  useEffect(() => {
    if (!missing) return;
    let wanted = true;
    // Without the name, the plainer words do.
    deletedClassName(classId).then((name) => wanted && setFound({ classId, name }), () => {});
    return () => void (wanted = false);
  }, [classId, missing]);
  return found?.classId === classId ? found.name : null;
}

/** What is missing and why, such as "Toll Keeper, which couldn't be opened". null if the class is here, or none is chosen. */
export function useMissingClass(classId: string): string | null {
  const { classes } = useLibrary();
  const missing = classId !== '' && !classes.some((c) => c.id === classId);
  const name = useDeletedName(classId, missing);
  if (!missing) return null;
  const why = !isHomebrewId(classId)
    ? "isn't in this version of the app"
    : couldNotOpen(classId)
      ? "couldn't be opened"
      : "isn't in the register any more";
  return name === null ? `a class that ${why}` : `${name}, which ${why}`;
}

/** A line for the list of homebrew. */
export function BelongsTo({ classId }: { classId: string }) {
  const { classes } = useLibrary();
  const missing = useMissingClass(classId);
  const name = classes.find((c) => c.id === classId)?.name;
  return <p class="note">Belongs to: {missing ? `${missing}.` : (name ?? 'no class yet')}</p>;
}
