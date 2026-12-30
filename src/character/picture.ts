// A character's picture: a small JPEG. It is stored and posted beside the character, never in it.
// parsePicture is the one gate for any that is read from storage or a file.

import { isDate, isObject } from './model';

export interface Picture {
  updatedAt: string;
  jpeg: Uint8Array<ArrayBuffer>;
}

/** What every picture made here measures, in pixels. */
export const PICTURE_WIDTH = 600;
export const PICTURE_HEIGHT = 750;
/** In bytes. */
export const BIGGEST_PICTURE = 200_000;

/** A picture as a backup has it, with `jpeg` in base64. */
export type PictureInFile = { characterId: string; updatedAt: string; jpeg: string };

/** Every JPEG starts with a start mark and the first byte of another, and ends with an end mark. */
const isJpeg = (b: Uint8Array): boolean =>
  b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b.at(-2) === 0xff && b.at(-1) === 0xd9;

/** Whether this byte says that a frame header follows. The other three of these kinds are tables. */
const isFrame = (kind: number): boolean => kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind);

/**
 * Whether it says, before the image itself starts, that it has just our size, and says it once. A few
 * bytes can otherwise unpack to something huge. Each part has a mark, 0xff and its kind, and its length.
 */
function isOurSize(b: Uint8Array): boolean {
  const pair = (at: number) => b[at]! * 256 + b[at + 1]!;
  let frames = 0;
  for (let at = 2; at + 4 <= b.length && b[at] === 0xff; ) {
    const kind = b[at + 1]!;
    if (kind === 0xff) {
      at++; // any number of these may come before a mark
      continue;
    }
    if (kind === 0xda) return frames === 1; // the image starts
    const length = pair(at + 2);
    if (length < 2) return false;
    if (isFrame(kind)) {
      if (length < 8 || pair(at + 5) !== PICTURE_HEIGHT || pair(at + 7) !== PICTURE_WIDTH) return false;
      frames++;
    }
    at += 2 + length;
  }
  return false;
}

/** Checks untrusted data. null if it is not a small JPEG of our size with a date. */
export function parsePicture(raw: unknown): Picture | null {
  if (!isObject(raw)) return null;
  const { updatedAt, jpeg } = raw;
  if (!isDate(updatedAt) || !ArrayBuffer.isView(jpeg)) return null;
  // Not `instanceof`, which refuses what another window or a test's database made.
  const bytes = new Uint8Array(jpeg.buffer as ArrayBuffer, jpeg.byteOffset, jpeg.byteLength);
  return bytes.length <= BIGGEST_PICTURE && isJpeg(bytes) && isOurSize(bytes) ? { updatedAt, jpeg: bytes } : null;
}

/** As many bytes as a call can safely take as arguments. */
const AT_ONCE = 8192;

export function toFile(characterId: string, { updatedAt, jpeg }: Picture): PictureInFile {
  let bytes = '';
  for (let i = 0; i < jpeg.length; i += AT_ONCE) bytes += String.fromCharCode(...jpeg.subarray(i, i + AT_ONCE));
  return { characterId, updatedAt, jpeg: btoa(bytes) };
}

/** Checks one from a file. null if anything about it is wrong. */
export function fromFile(raw: unknown): { characterId: string; picture: Picture } | null {
  if (!isObject(raw)) return null;
  const { characterId, updatedAt, jpeg } = raw;
  if (typeof characterId !== 'string' || typeof jpeg !== 'string') return null;
  let bytes: string;
  try {
    bytes = atob(jpeg);
  } catch {
    return null; // not base64
  }
  const picture = parsePicture({ updatedAt, jpeg: Uint8Array.from(bytes, (c) => c.charCodeAt(0)) });
  return picture && { characterId, picture };
}

export const sameImage = (a: Picture, b: Picture): boolean =>
  a.jpeg.length === b.jpeg.length && a.jpeg.every((byte, i) => byte === b.jpeg[i]);
