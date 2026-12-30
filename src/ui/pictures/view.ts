// Which part of an image is in the frame. All of it is in the image's own pixels.

import { PICTURE_HEIGHT, PICTURE_WIDTH } from '../../character/picture';

export interface Size {
  width: number;
  height: number;
}

/** Always the shape of the frame. It may reach past the edges of the image. */
export interface View extends Size {
  x: number;
  y: number;
}

const SHAPE = PICTURE_WIDTH / PICTURE_HEIGHT;
const STEP = 1.25;
/** How many times bigger than filling the frame it can be. */
const BIGGEST = 8;

const within = (n: number, least: number, most: number) => Math.min(Math.max(n, least), most);

const fillWidth = ({ width, height }: Size) => Math.min(width, height * SHAPE);
const showAllWidth = ({ width, height }: Size) => Math.max(width, height * SHAPE);

/** Leaves no gap that it needn't: an image smaller than the frame stays wholly inside. */
export function move(image: Size, view: View, dx: number, dy: number): View {
  const along = (at: number, shown: number, size: number) => within(at, Math.min(0, size - shown), Math.max(0, size - shown));
  return {
    ...view,
    x: along(view.x + dx, view.width, image.width),
    y: along(view.y + dy, view.height, image.height),
  };
}

/** This much of its width, about the same middle. */
function show(image: Size, view: View, width: number): View {
  const height = width / SHAPE;
  const [x, y] = [view.x + (view.width - width) / 2, view.y + (view.height - height) / 2];
  return move(image, { x, y, width, height }, 0, 0);
}

/** As much as fills the frame, from the middle. */
export const fill = (image: Size): View =>
  show(image, { x: 0, y: 0, width: image.width, height: image.height }, fillWidth(image));

export type Way = 'bigger' | 'smaller';

/** One step, from showing all of the image to a small part of it. */
export function zoom(image: Size, view: View, way: Way): View {
  const width = way === 'bigger' ? view.width / STEP : view.width * STEP;
  return show(image, view, within(width, fillWidth(image) / BIGGEST, showAllWidth(image)));
}

export const canZoom = (image: Size, view: View, way: Way): boolean => zoom(image, view, way).width !== view.width;
