// Backup files. Anything read from one is untrusted: every record goes through parseCharacter or
// parseHomebrew.

import { newHomebrewId, parseHomebrew, type Homebrew } from '../homebrew/model';
import { isDate, isObject, parseCharacter, record, type Character } from './model';

export interface Contents {
  characters: Character[];
  homebrew: Homebrew[];
}

export interface BackupFile extends Contents {
  format: 'pathazar-backup';
  version: 2;
  exportedAt: string;
}

/** Far more than anyone could write, so that every backup made here also loads. */
const LONGEST_FILE = 50_000_000;
const LONGEST_SLUG = 40;

const NOT_A_BACKUP = "This isn't a Pathazar backup file. Nothing was changed.";
const NEWER =
  'This backup came from a newer version of the app. Update the app, then try again. Nothing was changed.';
const DAMAGED = "This backup is damaged and can't be read. Nothing was changed.";
const TOO_BIG = 'This file is too big to be a Pathazar backup. Nothing was changed.';

/** A name made safe for a filename. Accented letters lose their accents. */
function slug(name: string): string | undefined {
  const safe = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, LONGEST_SLUG)
    .replace(/-$/, '');
  return safe || undefined;
}

/** YYYY-MM-DD in the device's own time zone. */
function localDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/**
 * `scope` says whether this is everything or one chosen thing, which changes the filename. The chosen
 * one is the character, or the first homebrew item if there is no character.
 */
export function makeBackup(
  { characters, homebrew }: Contents,
  now: Date,
  scope: 'all' | 'one',
): { filename: string; text: string } {
  const file: BackupFile = {
    format: 'pathazar-backup',
    version: 2,
    exportedAt: now.toISOString(),
    characters,
    homebrew,
  };
  const chosen = characters[0]?.name ?? homebrew[0]?.item.name ?? '';
  const nameless = characters.length === 0 && homebrew[0] ? homebrew[0].kind : 'character';
  const stem = scope === 'one' ? (slug(chosen) ?? nameless) : 'pathazar-backup';
  return {
    filename: `${stem}-${localDate(now)}.pathazar.json`,
    text: JSON.stringify(file, null, 2),
  };
}

type Read = ({ ok: true } & Contents) | { ok: false; message: string };

const refuse = (message: string): Read => ({ ok: false, message });

/** All or nothing: one bad record refuses the whole file. */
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
  if (typeof version === 'number' && Number.isInteger(version) && version > 2) return refuse(NEWER);
  if (version !== 1 && version !== 2) return refuse(DAMAGED);

  if (!Array.isArray(characters) || !Array.isArray(homebrew)) return refuse(DAMAGED);
  // Version 1 files always have an empty list of homebrew.
  const readCharacters = readEach(characters, parseCharacter);
  const readHomebrew = readEach(homebrew, parseHomebrew);
  if (readCharacters === 'newer' || readHomebrew === 'newer') return refuse(NEWER);
  if (readCharacters === 'invalid' || readHomebrew === 'invalid' || !isDate(exportedAt)) return refuse(DAMAGED);
  return { ok: true, characters: readCharacters, homebrew: readHomebrew };
}

type Parsed<T> = { ok: true; value: T } | { ok: false; reason: 'invalid' | 'newer' };

/** Every record, or why not. A later version may be why one looks damaged, so 'newer' comes first. */
function readEach<T>(raw: unknown[], parse: (raw: unknown) => Parsed<T>): T[] | 'invalid' | 'newer' {
  const values: T[] = [];
  let problem: 'invalid' | 'newer' | undefined;
  for (const entry of raw) {
    const parsed = parse(entry);
    if (parsed.ok) values.push(parsed.value);
    else if (problem !== 'newer') problem = parsed.reason;
  }
  return problem ?? values;
}

/** Everything but the dates, with each object's keys in one order. */
const essence = ({ kind, item }: Homebrew): string =>
  JSON.stringify([kind, item], (_, value: unknown) =>
    isObject(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value,
  );

/** Whether two homebrew items differ at most in their dates. */
export const sameHomebrew = (a: Homebrew, b: Homebrew): boolean => essence(a) === essence(b);

/** A record here, and the one in the file that would write over it. */
export interface Clash<T> {
  here: T;
  inFile: T;
}

function clashesOf<T extends { id: string }>(existing: T[], incoming: T[], same: (a: T, b: T) => boolean): Clash<T>[] {
  const byId = new Map(existing.map((record) => [record.id, record]));
  return incoming.flatMap((inFile) => {
    const here = byId.get(inFile.id);
    return here && !same(here, inFile) ? [{ here, inFile }] : [];
  });
}

/** What he must be asked about: any character already here, and homebrew that is here but differs. */
export const findClashes = (existing: Contents, incoming: Contents) => ({
  characters: clashesOf(existing.characters, incoming.characters, () => false),
  homebrew: clashesOf(existing.homebrew, incoming.homebrew, sameHomebrew),
});

/** Puts new ids in place of old ones. */
type Moved = ReadonlyMap<string, string>;

const at = (id: string, moved: Moved): string => moved.get(id) ?? id;

/** A key such as `${contentId}:${choiceId}`, with the content's id moved. */
function keyAt(key: string, moved: Moved): string {
  const end = key.indexOf(':');
  return end < 0 ? key : at(key.slice(0, end), moved) + key.slice(end);
}

/** The character, using the homebrew under its new ids. */
function repoint(c: Character, moved: Moved): Character {
  const idAt = (id: string | null) => id && at(id, moved);
  return {
    ...c,
    speciesId: idAt(c.speciesId),
    classId: idAt(c.classId),
    backgroundId: idAt(c.backgroundId),
    choices: record(
      Object.entries(c.choices).map(([key, picks]) => [keyAt(key, moved), picks.map((p) => at(p, moved))]),
    ),
    trackersUsed: record(Object.entries(c.trackersUsed).map(([key, used]) => [keyAt(key, moved), used])),
  };
}

/** The class that this item refers to, if it does. */
const classOf = (h: Homebrew): string | undefined =>
  h.kind === 'subclass' ? h.item.classId : h.kind === 'class' ? h.item.subclassesFrom : undefined;

/** The item under this id, referring to its class by its new id. */
function moveItem(h: Homebrew, id: string, moved: Moved): Homebrew {
  const classId = classOf(h);
  const change = classId === undefined ? {} : { [h.kind === 'subclass' ? 'classId' : 'subclassesFrom']: at(classId, moved) };
  return { ...h, id, item: { ...h.item, ...change, id } } as Homebrew;
}

/** The homebrew to save, and where to find what has a new id. */
function mergeHomebrew(
  existing: Homebrew[],
  incoming: Homebrew[],
  clashing: Set<Homebrew>,
  onClash: 'replace' | 'keepBoth',
  reserved: Set<string>,
  freshId: () => string,
): { homebrew: Homebrew[]; moved: Moved } {
  const here = new Set(existing.map((h) => h.id));
  const moved = new Map<string, string>();
  const firsts = new Map<string, Homebrew>();
  const entries = incoming.map((h) => {
    if (!firsts.has(h.id)) firsts.set(h.id, h);
    return { h, id: h.id, same: here.has(h.id) && !clashing.has(h) };
  });
  type Entry = (typeof entries)[number];
  const move = (entry: Entry) => {
    entry.id = freshId();
    // If an id is repeated in the file, whatever refers to it means the first.
    if (firsts.get(entry.h.id) === entry.h) moved.set(entry.h.id, entry.id);
  };

  /** Ids here that the file writes over. */
  const replaced = new Set<string>();
  for (const entry of entries) {
    const { h, same } = entry;
    const repeated = firsts.get(h.id) !== h;
    if (reserved.has(h.id)) move(entry);
    else if (same && !replaced.has(h.id)) continue;
    else if (repeated || (clashing.has(h) && onClash === 'keepBoth')) move(entry);
    else if (clashing.has(h)) replaced.add(h.id);
  }

  // An item whose class has moved must follow it, but the one here belongs to the class here, so this
  // is another item. Moving a class can in turn move what refers to that.
  for (let again = true; again; ) {
    again = false;
    for (const entry of entries) {
      const classId = classOf(entry.h);
      if (entry.id !== entry.h.id || !here.has(entry.id) || classId === undefined || !moved.has(classId)) continue;
      move(entry);
      again = true;
    }
  }

  return {
    homebrew: entries.filter(({ h, id, same }) => !same || id !== h.id).map(({ h, id }) => moveItem(h, id, moved)),
    moved,
  };
}

/**
 * The records to save for an import. Neither input is changed. Homebrew that is already here, dates
 * aside, is left out. What gets a new id is still used by the incoming characters and homebrew that
 * used it, and by nothing else.
 * `reservedIds` belong to stored records the app cannot open, so they are never written over.
 */
export function mergeImport(
  existing: Contents,
  incoming: Contents,
  onClash: 'replace' | 'keepBoth',
  reservedIds: string[],
): Contents {
  const clashes = findClashes(existing, incoming);
  const clashingCharacters = new Set(clashes.characters.map((c) => c.inFile));
  const clashingHomebrew = new Set(clashes.homebrew.map((c) => c.inFile));
  const reserved = new Set(reservedIds);
  const everything = [existing.characters, existing.homebrew, incoming.characters, incoming.homebrew];
  const taken = new Set([...reserved, ...everything.flatMap((records) => records.map(({ id }) => id))]);
  const seen = new Set<string>();

  const fresh = (make: () => string): string => {
    let id = make();
    while (taken.has(id)) id = make();
    taken.add(id);
    return id;
  };

  const { homebrew, moved } = mergeHomebrew(
    existing.homebrew, incoming.homebrew, clashingHomebrew, onClash, reserved, () => fresh(newHomebrewId),
  );
  const characters = incoming.characters.map((c) => {
    const needsNewId =
      reserved.has(c.id) || seen.has(c.id) || (onClash === 'keepBoth' && clashingCharacters.has(c));
    seen.add(c.id);
    return { ...repoint(c, moved), id: needsNewId ? fresh(() => crypto.randomUUID()) : c.id };
  });
  return { characters, homebrew };
}
