import { describe, expect, it } from 'vitest';
import { frameOf, jpegOf, pictureOf } from '../test/pictures';
import { BIGGEST_PICTURE, fromFile, parsePicture, toFile } from './picture';

const text = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...jpegOf(1)]);
const cutShort = jpegOf(1).slice(0, 50);

const SCAN = [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0];

/** Neither a JPEG nor anything else that may be kept as one. */
const BAD_BYTES: [string, Uint8Array<ArrayBuffer>][] = [
  ['a PNG', PNG],
  ['HTML', text('<html><script>alert(1)</script></html>')],
  ['201 KB', jpegOf(1, 201_000)],
  ['one byte too many', jpegOf(1, BIGGEST_PICTURE + 1)],
  ['a JPEG cut short', cutShort],
  ['nothing', new Uint8Array()],
  ['only the ends of a JPEG, sharing a byte', new Uint8Array([0xff, 0xd8, 0xff, 0xd9])],
  ['a JPEG that would unpack to something huge', jpegOf(1, 100, [...frameOf(65535, 65535), ...SCAN])],
  ['a JPEG lying on its side', jpegOf(1, 100, [...frameOf(750, 600), ...SCAN])],
  ['a JPEG with a second, huge, frame', jpegOf(1, 100, [...frameOf(600, 750), ...frameOf(65535, 65535), ...SCAN])],
  ['a JPEG with no frame header', jpegOf(1, 100, SCAN)],
  ['a JPEG with nothing after its frame header', jpegOf(1, 17, frameOf(600, 750))],
  ['a JPEG cut off inside its frame header', jpegOf(1, 10, frameOf(600, 750).slice(0, 6))],
  ['a JPEG whose first part runs past its end', jpegOf(1, 100, [0xff, 0xe0, 0xff, 0xff])],
  ['a JPEG whose first part has no length', jpegOf(1, 100, [0xff, 0xe0, 0, 0, ...frameOf(600, 750), ...SCAN])],
  ['a JPEG whose right size is only in a comment', jpegOf(1, 100, [0xff, 0xfe, 0, 15, ...frameOf(600, 750), ...frameOf(9000, 9000), ...SCAN])],
];

describe('parsePicture', () => {
  it('accepts a JPEG of any size up to the biggest, and drops what it does not know', () => {
    expect(parsePicture({ ...pictureOf(1), extra: 1 })).toEqual(pictureOf(1));
    expect(parsePicture({ ...pictureOf(1), jpeg: jpegOf(1, BIGGEST_PICTURE) })).not.toBeNull();
  });

  it('accepts one whose frame comes after other parts, or is progressive', () => {
    const app = [0xff, 0xe0, 0, 4, 1, 2];
    const tables = [0xff, 0xc4, 0, 3, 0];
    const jpeg = jpegOf(1, 100, [...app, ...tables, 0xff, ...frameOf(600, 750, 0xc2), ...SCAN]);
    expect(parsePicture({ ...pictureOf(1), jpeg })).not.toBeNull();
  });

  it.each(BAD_BYTES)('refuses %s', (_, jpeg) => {
    expect(parsePicture({ ...pictureOf(1), jpeg })).toBeNull();
  });

  it.each([null, undefined, 'x', [], {}, { ...pictureOf(1), jpeg: 'x' }, { ...pictureOf(1), jpeg: [...jpegOf(1)] },
    { ...pictureOf(1), updatedAt: 'yesterday' }, { jpeg: jpegOf(1) }])('refuses %j', (raw) => {
    expect(parsePicture(raw)).toBeNull();
  });
});

describe('a picture in a file', () => {
  it('comes back with every byte as it was', () => {
    const jpeg = jpegOf(0, BIGGEST_PICTURE);
    for (let i = 40; i < jpeg.length - 2; i++) jpeg[i] = (i * 7) % 256;
    const picture = { ...pictureOf(1), jpeg };
    const written = toFile('a', picture);
    expect(written).toMatchObject({ characterId: 'a', updatedAt: picture.updatedAt });
    expect(fromFile(JSON.parse(JSON.stringify(written)))).toEqual({ characterId: 'a', picture });
  });

  it.each(BAD_BYTES)('is refused if it is %s', (_, jpeg) => {
    expect(fromFile(toFile('a', { ...pictureOf(1), jpeg }))).toBeNull();
  });

  const good = toFile('a', pictureOf(1));
  it.each([null, 'x', {}, { ...good, jpeg: '<html>' }, { ...good, jpeg: 7 }, { ...good, jpeg: undefined },
    { ...good, jpeg: `data:image/jpeg;base64,${good.jpeg}` }, { ...good, characterId: 7 }, { ...good, updatedAt: 'x' }])(
    'is refused if it is %j', (raw) => {
      expect(fromFile(raw)).toBeNull();
    });
});
