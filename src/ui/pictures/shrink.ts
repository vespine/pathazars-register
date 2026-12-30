// From a file he picks to the small new picture that is kept, with nothing in it of what a camera adds.

import { BIGGEST_PICTURE, parsePicture, PICTURE_HEIGHT, PICTURE_WIDTH, type Picture } from '../../character/picture';
import type { View } from './view';

/** --page in app.css. */
const PARCHMENT = '#f5efe3';
/** The longest side worth holding in memory: a part of it still fills the frame well. */
const LONGEST_SIDE = 3000;
const QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];

/**
 * The image in the file, turned the way the camera held it, and made smaller if it is huge. Through an
 * <img>, as the browser can then read a huge photo at a smaller size. Rejects if it can't be opened.
 */
export async function openImage(file: Blob): Promise<ImageBitmap> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Not an image.'));
      img.src = url;
    });
    const { naturalWidth, naturalHeight } = img;
    if (!naturalWidth || !naturalHeight) throw new Error('An image with no size.');
    const scale = Math.min(1, LONGEST_SIDE / Math.max(naturalWidth, naturalHeight));
    const { canvas, context } = newCanvas(Math.max(1, Math.round(naturalWidth * scale)), Math.max(1, Math.round(naturalHeight * scale)));
    context.imageSmoothingQuality = 'high';
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await createImageBitmap(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No room to draw.');
  return { canvas, context };
}

/** Draws just what is kept, so that he sees it before he pins it up. */
export function paint(context: CanvasRenderingContext2D, image: ImageBitmap, view: View): void {
  const [across, down] = [PICTURE_WIDTH / view.width, PICTURE_HEIGHT / view.height];
  const place = [-view.x * across, -view.y * down, image.width * across, image.height * down] as const;
  context.fillStyle = PARCHMENT;
  context.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  context.fillStyle = '#ffffff';
  context.fillRect(...place);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, ...place);
}

/** `view` is the part to keep, in the image's own pixels. White goes behind see-through parts. */
export async function shrink(image: ImageBitmap, view: View): Promise<Picture> {
  const { canvas, context } = newCanvas(PICTURE_WIDTH, PICTURE_HEIGHT);
  paint(context, image, view);
  for (const quality of QUALITIES) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size > BIGGEST_PICTURE) continue;
    const picture = parsePicture({ updatedAt: new Date().toISOString(), jpeg: new Uint8Array(await blob.arrayBuffer()) });
    if (picture) return picture;
  }
  throw new Error('The picture could not be made small enough.');
}
