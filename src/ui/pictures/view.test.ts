import { expect, test } from 'vitest';
import { canZoom, fill, move, zoom, type View } from './view';

const PHOTO = { width: 3000, height: 2000 };
const TALL = { width: 1000, height: 5000 };
const shape = ({ width, height }: View) => width / height;
const middle = (v: View) => [v.x + v.width / 2, v.y + v.height / 2];
const zoomed = (image: typeof PHOTO, view: View, way: 'bigger' | 'smaller', times: number) => {
  for (let i = 0; i < times; i++) view = zoom(image, view, way);
  return view;
};

test('it starts by filling the frame, centred', () => {
  expect(fill(PHOTO)).toEqual({ x: 700, y: 0, width: 1600, height: 2000 });
  expect(fill(TALL)).toEqual({ x: 0, y: 1875, width: 1000, height: 1250 });
});

test('Bigger keeps the middle and the shape, and shows less, up to a point', () => {
  const start = fill(PHOTO);
  const closer = zoom(PHOTO, start, 'bigger');
  expect(closer.width).toBeCloseTo(start.width / 1.25);
  expect(shape(closer)).toBeCloseTo(0.8);
  middle(closer).forEach((at, i) => expect(at).toBeCloseTo(middle(start)[i]!));
  const closest = zoomed(PHOTO, start, 'bigger', 50);
  expect(closest.width).toBeCloseTo(start.width / 8);
  expect([canZoom(PHOTO, closest, 'bigger'), canZoom(PHOTO, closest, 'smaller')]).toEqual([false, true]);
});

test.each([['wide', PHOTO], ['tall', TALL]])('Smaller goes as far as showing all of a %s one', (_, image) => {
  const all = zoomed(image, fill(image), 'smaller', 50);
  expect(shape(all)).toBeCloseTo(0.8);
  expect(Math.max(image.width / all.width, image.height / all.height)).toBeCloseTo(1);
  expect(all.x).toBeLessThanOrEqual(0);
  expect(all.x + all.width).toBeGreaterThanOrEqual(image.width);
  expect([canZoom(image, all, 'bigger'), canZoom(image, all, 'smaller')]).toEqual([true, false]);
});

test('one of the shape of the frame can only be made bigger', () => {
  const same = { width: 600, height: 750 };
  expect(canZoom(same, fill(same), 'smaller')).toBe(false);
});

test('moving stops where the picture would leave a gap', () => {
  const start = fill(PHOTO);
  expect(move(PHOTO, start, 100, 50)).toEqual({ ...start, x: 800 });
  expect(move(PHOTO, start, 9999, 0).x).toBe(1400);
  expect(move(PHOTO, start, -9999, 0).x).toBe(0);
});

test('one smaller than the frame moves about inside it', () => {
  const all = zoomed(PHOTO, fill(PHOTO), 'smaller', 50);
  expect(move(PHOTO, all, 0, 9999).y).toBe(0);
  expect(move(PHOTO, all, 0, -9999).y).toBeCloseTo(2000 - all.height);
});

test('making it bigger at the edge leaves no gap', () => {
  const all = move(PHOTO, zoomed(PHOTO, fill(PHOTO), 'smaller', 50), 0, 9999);
  const filled = zoomed(PHOTO, all, 'bigger', 4);
  expect(filled.y).toBeGreaterThanOrEqual(0);
  expect(filled.y + filled.height).toBeLessThanOrEqual(2000.001);
});
