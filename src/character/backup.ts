// Backup files. Anything read from one is untrusted: every record goes through parseCharacter,
// parseHomebrew, parseMonster or parsePicture.

import { newHomebrewId, parseHomebrew, withSuffix, type Homebrew } from '../homebrew/model';
import { newMonsterId, parseMonster, type Monster } from '../monsters/model';
import { idOf, isDate, isObject, isTakenBack, parseCharacter, record, TAKEN_BACK, type Character } from './model';
import { fromFile, sameImage, toFile, type Picture, type PictureInFile } from './picture';

export interface Contents {
  characters: Character[];
  homebrew: Homebrew[];
  monsters: Monster[];
  /** By the id of their character or monster. */
  pictures: Map<string, Picture>;
}

/**
 * Version 4 only if it has monsters, and 3 only if it has pictures and no monsters, so that an older app still
 * loads one without. The `characterId` of a picture is the id of a monster if it is a monster's.
 */
export interface BackupFile {
  format: 'pathazar-backup';
  version: 2 | 3 | 4;
  exportedAt: string;
  characters: Character[];
  homebrew: Homebrew[];
  monsters?: Monster[];
  pictures?: PictureInFile[];
}

/** Far more than anyone could make, over 300 pictures included, so that every backup made here also loads. */
const LONGEST_FILE = 100_000_000;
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
 * one is the character, the first homebrew item if there is no character, or else the monster. Pictures of
 * characters and monsters that are not in the file are left out.
 */
export function makeBackup(
  { characters, homebrew, monsters, pictures }: Contents,
  now: Date,
  scope: 'all' | 'one',
): { filename: string; text: string } {
  const shown = [...characters, ...monsters].flatMap(({ id }) => {
    const picture = pictures.get(id);
    return picture ? [toFile(id, picture)] : [];
  });
  const file: BackupFile = {
    format: 'pathazar-backup',
    version: monsters.length > 0 ? 4 : shown.length > 0 ? 3 : 2,
    exportedAt: now.toISOString(),
    characters,
    homebrew,
    ...(monsters.length > 0 ? { monsters } : {}),
    ...(shown.length > 0 ? { pictures: shown } : {}),
  };
  const chosen = characters[0]?.name ?? homebrew[0]?.item.name ?? monsters[0]?.name ?? '';
  const nameless = characters[0] ? 'character' : (homebrew[0]?.kind ?? (monsters[0] ? 'monster' : 'character'));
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

  const { format, version, exportedAt, characters, homebrew, monsters, pictures } = raw as Record<string, unknown>;
  if (format !== 'pathazar-backup') return refuse(NOT_A_BACKUP);
  // Checked first: a later version may have changed any other field.
  if (typeof version === 'number' && Number.isInteger(version) && version > 4) return refuse(NEWER);
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4) return refuse(DAMAGED);

  if (!Array.isArray(characters) || !Array.isArray(homebrew)) return refuse(DAMAGED);
  // Version 1 files always have an empty list of homebrew.
  const readCharacters = readEach(characters, parseCharacter);
  const readHomebrew = readEach(homebrew, parseHomebrew);
  // Only version 4 has monsters.
  if (version === 4 && !Array.isArray(monsters)) return refuse(DAMAGED);
  const readMonsters = version === 4 ? readEach(monsters as unknown[], monsterFrom) : [];
  if (readCharacters === 'newer' || readHomebrew === 'newer' || readMonsters === 'newer') return refuse(NEWER);
  if (readCharacters === 'invalid' || readHomebrew === 'invalid' || readMonsters === 'invalid' || !isDate(exportedAt)) {
    return refuse(DAMAGED);
  }
  const ids = new Set(readCharacters.map(({ id }) => id));
  // Nobody could tell whose picture it was.
  if (readMonsters.some(({ id }) => ids.has(id))) return refuse(DAMAGED);
  readMonsters.forEach(({ id }) => ids.add(id));
  // Version 3 always has a list of pictures, and version 4 only if there are any.
  const mayHavePictures = version === 3 || (version === 4 && pictures !== undefined);
  const readPictures = mayHavePictures ? picturesOf(ids, pictures) : new Map<string, Picture>();
  if (!readPictures) return refuse(DAMAGED);
  return { ok: true, characters: readCharacters, homebrew: readHomebrew, monsters: readMonsters, pictures: readPictures };
}

/** null unless every one is good, and the only one of a character or monster in the file, whose ids these are. */
function picturesOf(ids: ReadonlySet<string>, raw: unknown): Map<string, Picture> | null {
  if (!Array.isArray(raw)) return null;
  const pictures = new Map<string, Picture>();
  for (const entry of raw) {
    const read = fromFile(entry);
    if (!read || !ids.has(read.characterId) || pictures.has(read.characterId)) return null;
    pictures.set(read.characterId, read.picture);
  }
  return pictures;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; reason: 'invalid' | 'newer' };

function monsterFrom(raw: unknown): Parsed<Monster> {
  const value = parseMonster(raw);
  return typeof value === 'string' ? { ok: false, reason: value } : { ok: true, value };
}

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

type AnyRecord = Character | Homebrew | Monster;

/** Everything but the dates, with each object's keys in one order. */
const essence = (record: AnyRecord): string =>
  JSON.stringify({ ...record, createdAt: '', updatedAt: '' }, (_, value: unknown) =>
    isObject(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value,
  );

/** Whether two records differ at most in their dates. */
export const sameRecord = <T extends AnyRecord>(a: T, b: T): boolean => essence(a) === essence(b);

/**
 * What to do with what is here in another version. 'addMissing' leaves it as it is, and what comes in
 * uses it.
 */
export type OnClash = 'addMissing' | 'replace' | 'keepBoth';

/** A record here, and the one in the file that would write over it. */
export interface Clash<T> {
  here: T;
  inFile: T;
}

function clashesOf<T extends AnyRecord>(existing: T[], incoming: T[], same = sameRecord<T>): Clash<T>[] {
  const byId = new Map(existing.map((record) => [record.id, record]));
  return incoming.flatMap((inFile) => {
    const here = byId.get(inFile.id);
    return here && !same(here, inFile) ? [{ here, inFile }] : [];
  });
}

type Pictures = Contents['pictures'];

/** The characters, or the monsters, on one side, with all the pictures of that side. */
interface Pictured<T> {
  records: T[];
  pictures: Pictures;
}

/** Two different pictures make a character or monster differ. A picture on one side only does not. */
function picturedClashes<T extends Character | Monster>(existing: Pictured<T>, incoming: Pictured<T>): Clash<T>[] {
  return clashesOf(existing.records, incoming.records, (here, inFile) => {
    const [a, b] = [existing.pictures.get(here.id), incoming.pictures.get(inFile.id)];
    return sameRecord(here, inFile) && (!a || !b || sameImage(a, b));
  });
}

const charactersOf = ({ characters, pictures }: Contents): Pictured<Character> => ({ records: characters, pictures });
const monstersOf = ({ monsters, pictures }: Contents): Pictured<Monster> => ({ records: monsters, pictures });

/** What he must be asked about: whatever is here but differs by more than its dates. */
export const findClashes = (existing: Contents, incoming: Contents) => ({
  characters: picturedClashes(charactersOf(existing), charactersOf(incoming)),
  monsters: picturedClashes(monstersOf(existing), monstersOf(incoming)),
  homebrew: clashesOf(existing.homebrew, incoming.homebrew),
});

/** What becomes of each incoming record: not saved, saved under its own id, or saved under a new one. */
function fates<T extends AnyRecord>(
  existing: T[], incoming: T[], clashes: Clash<T>[], onClash: OnClash, reserved: Set<string>,
): ('leave' | 'keepId' | 'newId')[] {
  const here = new Set(existing.map(({ id }) => id));
  const clashing = new Set(clashes.map((c) => c.inFile));
  const seen = new Set<string>();
  /** Ids here that the file writes over. */
  const replaced = new Set<string>();
  return incoming.map((r) => {
    const { id } = r;
    const repeated = seen.has(id);
    seen.add(id);
    if (reserved.has(id)) return 'newId';
    const stays = here.has(id) && (onClash === 'addMissing' || !clashing.has(r));
    if (stays && !replaced.has(id)) return 'leave';
    if (repeated || (clashing.has(r) && onClash === 'keepBoth')) return 'newId';
    if (clashing.has(r)) replaced.add(id);
    return 'keepId';
  });
}

/** Puts new ids in place of old ones. */
type Moved = ReadonlyMap<string, string>;

const at = (id: string, moved: Moved): string => moved.get(id) ?? id;

/** A key such as `${contentId}:${choiceId}`, with the content's id moved. */
function keyAt(key: string, moved: Moved): string {
  const end = key.indexOf(':');
  return end < 0 ? key : at(key.slice(0, end), moved) + key.slice(end);
}

/** A stored pick, or the mark of one taken back, with its id moved. */
const pickAt = (entry: string, moved: Moved): string => (isTakenBack(entry) ? TAKEN_BACK : '') + at(idOf(entry), moved);

/** The character, using the homebrew under its new ids. */
function repoint(c: Character, moved: Moved): Character {
  const idAt = (id: string | null) => id && at(id, moved);
  return {
    ...c,
    speciesId: idAt(c.speciesId),
    classId: idAt(c.classId),
    backgroundId: idAt(c.backgroundId),
    choices: record(
      Object.entries(c.choices).map(([key, picks]) => [keyAt(key, moved), picks.map((p) => pickAt(p, moved))]),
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

/**
 * Gives each item that was moved to a new id a number after its name, if something else of its kind has the
 * name already. The number is the first that is free.
 */
function numbered(existing: Homebrew[], merged: Homebrew[], isMoved: (h: Homebrew) => boolean): Homebrew[] {
  const tag = ({ kind, item }: Homebrew, name = item.name) => `${kind}:${name.trim()}`;
  const replaced = new Set(merged.map((h) => h.id));
  const others = [...existing.filter((h) => !replaced.has(h.id)), ...merged.filter((h) => !isMoved(h))];
  const taken = new Set(others.map((h) => tag(h)));
  /** Where to go on from a number that is known to be taken, so that thousands of one name stay quick. */
  const after = new Map<string, number>();
  const firstFree = (from: number, tagOf: (n: number) => string): number => {
    const passed: string[] = [];
    let n = from;
    for (let key = tagOf(n); taken.has(key); key = tagOf(n)) {
      passed.push(key);
      n = after.get(key) ?? n + 1;
    }
    for (const key of passed) after.set(key, n);
    return n;
  };
  return merged.map((h) => {
    if (!isMoved(h)) return h;
    let { name } = h.item;
    const [, base, had] = /^(.+?)(?: \((\d{1,4})\))?$/s.exec(name.trim()) ?? [];
    if (base && taken.has(tag(h))) {
      const numberedName = (n: number) => withSuffix(base, ` (${n})`);
      name = numberedName(firstFree(Number(had ?? 1) + 1, (n) => tag(h, numberedName(n))));
    }
    taken.add(tag(h, name));
    return { ...h, item: { ...h.item, name } } as Homebrew;
  });
}

/** The homebrew to save, and where to find what has a new id. */
function mergeHomebrew(
  existing: Homebrew[],
  incoming: Homebrew[],
  onClash: OnClash,
  reserved: Set<string>,
  freshId: () => string,
): { homebrew: Homebrew[]; moved: Moved } {
  const here = new Set(existing.map((h) => h.id));
  const moved = new Map<string, string>();
  const firsts = new Map<string, Homebrew>();
  const fate = fates(existing, incoming, clashesOf(existing, incoming), onClash, reserved);
  const entries = incoming.map((h, i) => {
    if (!firsts.has(h.id)) firsts.set(h.id, h);
    return { h, id: h.id, fate: fate[i]! };
  });
  type Entry = (typeof entries)[number];
  const move = (entry: Entry) => {
    entry.id = freshId();
    // If an id is repeated in the file, whatever refers to it means the first.
    if (firsts.get(entry.h.id) === entry.h) moved.set(entry.h.id, entry.id);
  };
  for (const entry of entries) if (entry.fate === 'newId') move(entry);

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

  const merged = entries.filter(({ h, id, fate }) => fate !== 'leave' || id !== h.id).map(({ h, id }) => moveItem(h, id, moved));
  const newIds = new Set(entries.filter(({ h, id }) => id !== h.id).map(({ id }) => id));
  return { homebrew: numbered(existing, merged, (h) => newIds.has(h.id)), moved };
}

/**
 * The characters, or the monsters, to save for an import. A picture goes with its record, under the id that is
 * saved. One may come alone, for a record that is the same here but has none.
 */
function mergePictured<T extends Character | Monster>(
  existing: Pictured<T>, incoming: Pictured<T>, onClash: OnClash, reserved: Set<string>, freshId: () => string,
): Pictured<T> {
  const clashes = picturedClashes(existing, incoming);
  const differs = new Set(clashes.map((c) => c.inFile));
  const fate = fates(existing.records, incoming.records, clashes, onClash, reserved);
  const records: T[] = [];
  const pictures: Pictures = new Map();
  incoming.records.forEach((r, i) => {
    const picture = incoming.pictures.get(r.id);
    if (fate[i] === 'leave') {
      if (picture && !differs.has(r) && !existing.pictures.has(r.id)) pictures.set(r.id, picture);
      return;
    }
    const id = fate[i] === 'newId' ? freshId() : r.id;
    records.push({ ...r, id });
    if (picture) pictures.set(id, picture);
  });
  return { records, pictures };
}

/**
 * The records to save for an import. Neither input is changed. What is already here, dates aside, is
 * left out. What gets a new id is still used by the incoming characters and homebrew that used it, and by
 * nothing else.
 * `reservedIds` belong to stored records the app cannot open, so they are never written over.
 */
export function mergeImport(
  existing: Contents,
  incoming: Contents,
  onClash: OnClash,
  reservedIds: string[],
): Contents {
  const reserved = new Set(reservedIds);
  const everything = [existing, incoming].flatMap(({ characters, homebrew, monsters }) => [characters, homebrew, monsters]);
  const taken = new Set([...reserved, ...existing.pictures.keys(), ...everything.flatMap((records) => records.map(({ id }) => id))]);

  const fresh = (make: () => string): string => {
    let id = make();
    while (taken.has(id)) id = make();
    taken.add(id);
    return id;
  };

  const { homebrew, moved } = mergeHomebrew(
    existing.homebrew, incoming.homebrew, onClash, reserved, () => fresh(newHomebrewId),
  );
  // A picture is found by its id alone, so a character and a monster never share one.
  const reservedWith = (records: { id: string }[]) => new Set([...reserved, ...records.map(({ id }) => id)]);
  const characters = mergePictured(
    charactersOf(existing), charactersOf(incoming), onClash, reservedWith(existing.monsters),
    () => fresh(() => crypto.randomUUID()),
  );
  const monsters = mergePictured(
    monstersOf(existing), monstersOf(incoming), onClash, reservedWith(existing.characters), () => fresh(newMonsterId),
  );
  return {
    characters: characters.records.map((c) => repoint(c, moved)),
    homebrew,
    monsters: monsters.records,
    pictures: new Map([...characters.pictures, ...monsters.pictures]),
  };
}
