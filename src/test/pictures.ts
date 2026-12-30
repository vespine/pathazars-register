import type { Picture } from '../character/picture';

/** Bytes that pass for a JPEG, filled with `fill` so that no two need be the same. */
export function jpegOf(fill: number, length = 100): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length).fill(fill);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  bytes.set([0xff, 0xd9], length - 2);
  return bytes;
}

export const pictureOf = (fill: number, updatedAt = '2026-01-01T00:00:00.000Z'): Picture => ({ updatedAt, jpeg: jpegOf(fill) });
