// Everything that changes with a new drawing of the booth. The README has the steps.

import picture from '../../art/booth.webp';

export const BOOTH: {
  src: string;
  width: number;
  height: number;
  /** Read out in place of the picture. */
  alt: string;
  /**
   * Posters in the picture, in the order that they are filled: the left edge and the width in parts of
   * the picture's width, the top edge and the height in parts of its height, before the tilt, in
   * degrees clockwise. The app pins a sheet over each, so nothing of the poster should stick out.
   */
  posters: { x: number; y: number; width: number; height: number; tilt: number }[];
} = {
  src: picture,
  width: 1200,
  height: 750,
  alt: 'Pathazar, a frog in a red hat, waves from his booth. The sign says: Pathazar’s Registration Post.',
  posters: [
    { x: 0.0184, y: 0.2699, width: 0.1017, height: 0.2001, tilt: -1.5 },
    { x: 0.8828, y: 0.2459, width: 0.0925, height: 0.1763, tilt: 3.75 },
    { x: 0.0322, y: 0.468, width: 0.1015, height: 0.1872, tilt: -2 },
    { x: 0.8793, y: 0.4333, width: 0.1031, height: 0.1764, tilt: -3 },
    { x: 0.0188, y: 0.6604, width: 0.1069, height: 0.2022, tilt: 5 },
    { x: 0.8803, y: 0.6193, width: 0.1058, height: 0.2027, tilt: -0.5 },
  ],
};
