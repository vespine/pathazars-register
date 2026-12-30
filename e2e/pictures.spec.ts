// Choosing a picture for a character, by touch. The images are made here.
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'vite';

type Colour = 'red' | 'green' | 'blue' | 'yellow' | 'white' | 'parchment';
const COLOURS: Record<Colour, [number, number, number]> = {
  red: [220, 30, 30], green: [30, 160, 30], blue: [30, 30, 220], yellow: [240, 220, 40],
  white: [255, 255, 255], parchment: [245, 239, 227],
};
const FAILED = "This picture couldn't be opened. Try a photo or a screenshot of it.";

let harness: string;
test.beforeAll(async () => {
  const built = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [preact()],
    build: {
      write: false,
      lib: { entry: fileURLToPath(new URL('pictureHarness.tsx', import.meta.url)), name: 'harness', formats: ['iife'] },
    },
  });
  harness = (built as { output: { code: string }[] }[])[0]!.output[0]!.code;
});

/** Red and green above blue and yellow, or red alone on a see-through ground. */
async function drawn(page: Page, width: number, height: number, type = 'image/jpeg', seeThrough = false): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, type, seeThrough, colours }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d')!;
      const [w, h] = [width / 2, height / 2];
      const quarters = [[0, 0, colours.red], [w, 0, colours.green], [0, h, colours.blue], [w, h, colours.yellow]] as const;
      for (const [x, y, colour] of seeThrough ? quarters.slice(0, 1) : quarters) {
        context.fillStyle = `rgb(${colour.join()})`;
        context.fillRect(x, y, w, h);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(blob!);
      });
      return url.slice(url.indexOf(',') + 1);
    },
    { width, height, type, seeThrough, colours: COLOURS },
  );
  return Buffer.from(base64, 'base64');
}

/** As a phone writes one: held sideways (a quarter turn clockwise puts it right), and with where it was taken. */
function heldSideways(jpeg: Buffer): Buffer {
  const place = 'GPS 51.5007 N 0.1246 W';
  const tiff = Buffer.alloc(26);
  tiff.write('MM\0*\0\0\0\b', 0, 'latin1');
  tiff.writeUInt16BE(1, 8); // one entry: orientation, a short, one of them, 6
  [0x0112, 3, 0, 1, 6, 0].forEach((n, i) => tiff.writeUInt16BE(n, 10 + 2 * i));
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, Buffer.from(place)]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}

const frame = (page: Page) => page.getByRole('img', { name: "Thora's picture" });
const button = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true });

async function choose(page: Page, buffer: Buffer, name = 'photo.jpg') {
  await page.locator('#harness').setInputFiles({ name, mimeType: 'image/jpeg', buffer });
}

/** The colours at these places, in parts of the width and height, of what the frame shows now. */
const shown = (page: Page, ...places: [number, number][]) =>
  frame(page).evaluate((canvas: HTMLCanvasElement, places) => {
    const context = canvas.getContext('2d')!;
    return places.map(([x, y]) => [...context.getImageData(x * canvas.width, y * canvas.height, 1, 1).data].slice(0, 3));
  }, places);

/** Pins it up, checks these colours of what is kept, and gives back its bytes as text. Places are in parts of its size. */
async function pinUp(page: Page, ...expected: [x: number, y: number, Colour][]): Promise<string> {
  const count = await page.evaluate(() => window.pinned.length);
  await button(page, 'Pin it up').tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const kept = await page.evaluate(async ({ count, expected }) => {
    const { jpeg, updatedAt } = window.pinned[count]!;
    const image = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }));
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const colours = expected.map(([x, y]) => [...context.getImageData(x * image.width, y * image.height, 1, 1).data]);
    const text = Array.from(jpeg, (byte) => String.fromCharCode(byte)).join('');
    return { text, updatedAt, width: image.width, height: image.height, colours };
  }, { count, expected });
  expect([kept.width, kept.height]).toEqual([600, 750]);
  expect(kept.text.length).toBeLessThanOrEqual(200_000);
  expect(kept.updatedAt).toBe(new Date(kept.updatedAt).toISOString());
  expected.forEach(([, , colour], i) => expectColour(kept.colours[i]!, colour));
  return kept.text;
}

function expectColour(actual: number[], colour: Colour) {
  const off = Math.max(...COLOURS[colour].map((c, i) => Math.abs(c - actual[i]!)));
  expect(off, `${actual} should be ${colour}`).toBeLessThan(16);
}

/** One finger, as the browser sees it. */
async function drag(page: Page, on: Locator, dx: number, dy: number) {
  const box = (await on.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: [number, number]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  await send('touchStart', [x, y]);
  for (let i = 1; i <= 8; i++) await send('touchMove', [x + (dx * i) / 8, y + (dy * i) / 8]);
  await send('touchEnd');
}

for (const [width, height] of [[360, 740], [800, 1280]] as const) {
  test.describe(`by touch at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test.beforeEach(async ({ page }) => {
      await page.goto('');
      await page.addScriptTag({ content: harness });
    });

    test('a big photo fills the frame, and moving it or making it bigger changes what is kept', async ({ page }) => {
      const photo = await drawn(page, 6000, 4000);
      await choose(page, photo);
      await expect(frame(page)).toBeVisible();
      // All of the dialog is in view at once, and nothing is off the side or too small to touch.
      const box = (await frame(page).boundingBox())!;
      expect(box.width / box.height).toBeCloseTo(0.8, 1);
      for (const name of ['Bigger', 'Smaller', 'Pin it up', 'Pick another', 'Cancel']) {
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
        const { width: w, height: h } = (await button(page, name).boundingBox())!;
        expect(Math.min(w, h), name).toBeGreaterThanOrEqual(44);
      }
      expect(await page.locator('.dialog-content').evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);

      await pinUp(page, [0.1, 0.1, 'red'], [0.9, 0.1, 'green'], [0.1, 0.9, 'blue'], [0.9, 0.9, 'yellow']);

      // To the right as far as it goes, which shows only its left half. Then up, once there is room.
      await choose(page, photo);
      await expect(frame(page)).toBeVisible();
      await drag(page, frame(page), box.width * 0.8, 0);
      await expect.poll(async () => (await shown(page, [0.9, 0.1]))[0]![0]).toBeGreaterThan(200);
      for (let i = 0; i < 4; i++) await button(page, 'Bigger').tap();
      await drag(page, frame(page), 0, -box.height * 0.45);
      await drag(page, frame(page), 0, -box.height * 0.45);
      await pinUp(page, [0.1, 0.1, 'blue'], [0.9, 0.1, 'blue'], [0.1, 0.9, 'blue'], [0.9, 0.9, 'blue']);
    });

    test('Smaller goes as far as showing all of it, on parchment', async ({ page }) => {
      await choose(page, await drawn(page, 6000, 4000));
      while (await button(page, 'Smaller').isEnabled()) await button(page, 'Smaller').tap();
      await pinUp(page, [0.5, 0.02, 'parchment'], [0.5, 0.98, 'parchment'], [0.02, 0.4, 'red'], [0.98, 0.6, 'yellow']);
    });

    test('a photo from a phone held sideways is kept upright, without where it was taken', async ({ page }) => {
      const photo = heldSideways(await drawn(page, 1600, 1200));
      expect(photo.toString('latin1')).toContain('GPS 51.5007');
      await choose(page, photo);
      // A quarter turn clockwise.
      const kept = await pinUp(page, [0.1, 0.1, 'blue'], [0.9, 0.1, 'red'], [0.1, 0.9, 'yellow'], [0.9, 0.9, 'green']);
      expect(kept).not.toMatch(/Exif|GPS|51\.5007/);
    });

    test('white goes behind see-through parts', async ({ page }) => {
      await choose(page, await drawn(page, 800, 1000, 'image/png', true), 'drawing.png');
      await pinUp(page, [0.25, 0.25, 'red'], [0.75, 0.75, 'white']);
    });

    test('a file that is no picture gets a plain message, and another can be picked', async ({ page }) => {
      await choose(page, Buffer.from('This is not a picture.'));
      await expect(page.getByRole('alert')).toHaveText(FAILED);
      await expect(button(page, 'Pin it up')).toHaveCount(0);
      const chooser = page.waitForEvent('filechooser');
      await button(page, 'Pick another').tap();
      await (await chooser).setFiles({ name: 'a.png', mimeType: 'image/png', buffer: await drawn(page, 60, 40, 'image/png') });
      await expect(frame(page)).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await pinUp(page, [0.1, 0.1, 'red']);
    });

    test('a name of 200 letters leaves every button in reach', async ({ page }) => {
      await page.evaluate(() => (window.named = 'Thora'.repeat(40)));
      await choose(page, await drawn(page, 60, 40));
      for (const name of ['Bigger', 'Smaller', 'Pin it up', 'Pick another', 'Cancel']) {
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
      }
    });

    test('Cancel keeps nothing', async ({ page }) => {
      await choose(page, await drawn(page, 60, 40));
      await expect(frame(page)).toBeVisible();
      await button(page, 'Cancel').tap();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => [window.pinned.length, window.closings])).toEqual([0, 1]);
    });
  });
}

test.describe('with a keyboard and a mouse', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('');
    await page.addScriptTag({ content: harness });
  });

  test('the arrow keys move it', async ({ page }) => {
    await choose(page, await drawn(page, 1200, 800));
    await frame(page).focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
    const [corner] = await shown(page, [0.9, 0.1]);
    expectColour(corner!, 'red');
    for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowLeft');
    expectColour((await shown(page, [0.1, 0.1]))[0]!, 'green');
  });

  test('a drag that ends outside the box does not close it', async ({ page }) => {
    await choose(page, await drawn(page, 1200, 800));
    const box = (await frame(page).boundingBox())!;
    await page.mouse.move(box.x + 50, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(2, 200, { steps: 5 });
    await page.mouse.up();
    await expect(frame(page)).toBeVisible();
    expectColour((await shown(page, [0.1, 0.1]))[0]!, 'green');
  });
});

test('a picture too busy to be small at good quality is still small enough', async ({ page }) => {
  await page.goto('');
  await page.addScriptTag({ content: harness });
  const noise = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 750 });
    const context = canvas.getContext('2d')!;
    const data = context.createImageData(600, 750);
    for (let i = 0; i < data.data.length; i++) data.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context.putImageData(data, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await choose(page, Buffer.from(noise, 'base64'), 'noise.png');
  await button(page, 'Pin it up').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const [size] = await page.evaluate(() => window.pinned.map((p) => p.jpeg.length));
  expect(size).toBeGreaterThan(50_000);
  expect(size).toBeLessThanOrEqual(200_000);
});
