import type { Picture } from '../character/picture';

/** A frame header, as every JPEG has one: how it is packed, 8 bits, the height and width, and one colour. */
export const frameOf = (width: number, height: number, kind = 0xc0): number[] => [
  0xff, kind, 0, 11, 8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1, 1, 0x11, 0,
];
const SCAN = [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0];

/** Bytes that pass for one of our JPEGs, filled with `fill` so that no two need be the same. */
export function jpegOf(fill: number, length = 100, head = [...frameOf(600, 750), ...SCAN]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length).fill(fill);
  bytes.set([0xff, 0xd8, ...head]);
  bytes.set([0xff, 0xd9], length - 2);
  return bytes;
}

/** The `fill` it was made with. */
export const fillOf = ({ jpeg }: Picture): number => jpeg.at(-3)!;

export const pictureOf = (fill: number, updatedAt = '2026-01-01T00:00:00.000Z'): Picture => ({ updatedAt, jpeg: jpegOf(fill) });
