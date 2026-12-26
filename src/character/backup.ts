// Backup files. Anything read from one is untrusted: every character goes through parseCharacter.

import { parseCharacter, type Character } from './model';

export interface BackupFile {
  format: 'pathazar-backup';
  version: 1;
  exportedAt: string;
  characters: Character[];
  homebrew: [];
}

const LONGEST_FILE = 5_000_000;
const LONGEST_SLUG = 40;

const NOT_A_BACKUP = "This isn't a Pathazar backup file. Nothing was changed.";
const NEWER =
  'This backup came from a newer version of the app. Update the app, then try again. Nothing was changed.';
const DAMAGED = "This backup is damaged and can't be read. Nothing was changed.";
const TOO_BIG = 'This file is too big to be a Pathazar backup. Nothing was changed.';

/** A name made safe for a filename. Accented letters lose their accents. */
function slug(name: string): string {
  const safe = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, LONGEST_SLUG)
    .replace(/-$/, '');
  return safe || 'character';
}

/** YYYY-MM-DD in the device's own time zone. */
function localDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** `scope` says whether this is everything or one chosen character, which changes the filename. */
export function makeBackup(
  cs: Character[],
  now: Date,
  scope: 'all' | 'one',
): { filename: string; text: string } {
  const file: BackupFile = {
    format: 'pathazar-backup',
    version: 1,
    exportedAt: now.toISOString(),
    characters: cs,
    homebrew: [],
  };
  const stem = scope === 'one' ? slug(cs[0]?.name ?? '') : 'pathazar-backup';
  return {
    filename: `${stem}-${localDate(now)}.pathazar.json`,
    text: JSON.stringify(file, null, 2),
  };
}

type Read = { ok: true; characters: Character[] } | { ok: false; message: string };

const refuse = (message: string): Read => ({ ok: false, message });

/** Exactly as toISOString writes it. */
function isDate(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  const date = new Date(v);
  return !Number.isNaN(date.getTime()) && date.toISOString() === v;
}

/** All or nothing: one bad character refuses the whole file. */
export function readBackup(text: string): Read {
  if (text.length > LONGEST_FILE) return refuse(TOO_BIG);

  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return refuse(NOT_A_BACKUP);
  }
  if (typeof raw !== 'object' || raw === null || !('format' in raw)) return refuse(NOT_A_BACKUP);

  const { format, version, exportedAt, characters, homebrew } = raw as Record<string, unknown>;
  if (format !== 'pathazar-backup') return refuse(NOT_A_BACKUP);
  // Checked first: a later version may have changed any other field.
  if (typeof version === 'number' && Number.isInteger(version) && version > 1) return refuse(NEWER);
  if (version !== 1) return refuse(DAMAGED);

  const parsed = Array.isArray(characters) ? characters.map(parseCharacter) : null;
  // Homebrew is not read yet, so accepting the file would silently drop it.
  const hasHomebrew = Array.isArray(homebrew) && homebrew.length > 0;
  if (hasHomebrew || parsed?.some((p) => !p.ok && p.reason === 'newer')) return refuse(NEWER);

  if (!parsed || !Array.isArray(homebrew) || !isDate(exportedAt)) return refuse(DAMAGED);
  const read: Character[] = [];
  for (const p of parsed) {
    if (!p.ok) return refuse(DAMAGED);
    read.push(p.value);
  }
  return { ok: true, characters: read };
}

/**
 * The records to save for an import. Neither input is changed.
 * `reservedIds` belong to stored records the app cannot open, so they are never written over.
 */
export function mergeImport(
  existing: Character[],
  incoming: Character[],
  onClash: 'replace' | 'keepBoth',
  reservedIds: string[] = [],
): Character[] {
  const stored = new Set(existing.map((c) => c.id));
  const reserved = new Set(reservedIds);
  const taken = new Set([...stored, ...reserved, ...incoming.map((c) => c.id)]);
  const seen = new Set<string>();

  const freshId = (): string => {
    let id: string = crypto.randomUUID();
    while (taken.has(id)) id = crypto.randomUUID();
    taken.add(id);
    return id;
  };

  return incoming.map((c) => {
    const needsNewId =
      reserved.has(c.id) || seen.has(c.id) || (onClash === 'keepBoth' && stored.has(c.id));
    seen.add(c.id);
    return needsNewId ? { ...c, id: freshId() } : c;
  });
}
