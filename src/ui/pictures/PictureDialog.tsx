import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { PICTURE_HEIGHT, PICTURE_WIDTH, type Picture } from '../../character/picture';
import { Dialog } from '../Dialog';
import { openImage, paint, shrink } from './shrink';
import { canZoom, fill, move, zoom, type View, type Way } from './view';

interface Open {
  image: ImageBitmap;
  view: View;
}

/** How far an arrow key moves it, in parts of the frame. */
const NUDGE = 0.05;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE],
};

/** Shows the image from the file on a poster, to be put in place and pinned up. Nothing is saved here. */
export function PictureDialog(p: { name: string; file: File; onPin(picture: Picture): void; onClose(): void }) {
  const [file, setFile] = useState(p.file);
  const [open, setOpen] = useState<Open | 'opening' | 'failed'>('opening');
  const picker = useRef<HTMLInputElement>(null);
  /** The file on show, or null once the dialog has gone. */
  const latest = useRef<File | null>(null);
  const pinning = useRef(false);

  useEffect(() => {
    let image: ImageBitmap | undefined;
    latest.current = file;
    setOpen('opening');
    openImage(file).then(
      (opened) => {
        if (latest.current !== file) return opened.close();
        image = opened;
        setOpen({ image, view: fill(image) });
      },
      () => latest.current === file && setOpen('failed'),
    );
    return () => {
      latest.current = null;
      image?.close();
    };
  }, [file]);

  const pin = async (close: () => void) => {
    if (typeof open === 'string' || pinning.current) return;
    pinning.current = true;
    try {
      const picture = await shrink(open.image, open.view);
      if (latest.current !== file) return;
      p.onPin(picture);
      close();
    } catch {
      if (latest.current === file) setOpen('failed');
    } finally {
      pinning.current = false;
    }
  };

  return (
    <Dialog
      title={`A picture for ${p.name}`}
      onClose={p.onClose}
      buttons={(close) => (
        <>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="button" onClick={() => picker.current!.click()}>
            Pick another
          </button>
          {typeof open !== 'string' && (
            <button type="button" class="primary" onClick={() => void pin(close)}>
              Pin it up
            </button>
          )}
        </>
      )}
    >
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        aria-label="Picture"
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0];
          // So that the same file can be picked again.
          e.currentTarget.value = '';
          if (picked) setFile(picked);
        }}
      />
      {open === 'opening' && <p role="status">Opening the picture…</p>}
      {open === 'failed' && (
        <p class="alert" role="alert">
          This picture couldn't be opened. Try a photo or a screenshot of it.
        </p>
      )}
      {typeof open !== 'string' && (
        <Placing
          name={p.name}
          {...open}
          // From the newest, as a second move can come before the first is drawn.
          onChange={(change) => setOpen((now) => (typeof now === 'string' ? now : { ...now, view: change(now.view) }))}
        />
      )}
    </Dialog>
  );
}

/** The image in its frame, and what moves it. */
function Placing({ name, image, view, onChange }: Open & { name: string; onChange(change: (view: View) => View): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hintId = useId();
  /** The finger that moves it, and where that was last. */
  const held = useRef<{ id: number; x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const context = canvas.current!.getContext('2d');
    if (context) paint(context, image, view);
  }, [image, view]);

  /** Moves the image this far, in parts of the frame. */
  const shift = (across: number, down: number) =>
    onChange((now) => move(image, now, -across * now.width, -down * now.height));
  const letGo = (e: PointerEvent) => {
    if (held.current?.id === e.pointerId) held.current = null;
  };
  const zoomButton = (way: Way, words: string) => (
    <button type="button" disabled={!canZoom(image, view, way)} onClick={() => onChange((now) => zoom(image, now, way))}>
      {words}
    </button>
  );

  return (
    <div class="placing">
      <canvas
        ref={canvas}
        width={PICTURE_WIDTH}
        height={PICTURE_HEIGHT}
        role="img"
        aria-label={`${name}'s picture`}
        aria-describedby={hintId}
        tabIndex={0}
        onPointerDown={(e) => {
          if (held.current || e.button !== 0) return;
          held.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = held.current;
          if (from?.id !== e.pointerId) return;
          const { width, height } = e.currentTarget.getBoundingClientRect();
          shift((e.clientX - from.x) / width, (e.clientY - from.y) / height);
          held.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        // Otherwise Chrome takes a quick drag for a flick, and the next tap, on a button, only stops that.
        onTouchMove={(e) => e.preventDefault()}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onKeyDown={(e) => {
          const by = ARROWS[e.key];
          if (!by) return;
          e.preventDefault();
          shift(...by);
        }}
      />
      <p class="note" id={hintId}>
        Drag it into place, or use the arrow keys.
      </p>
      <div class="toolbar">
        {zoomButton('smaller', 'Smaller')}
        {zoomButton('bigger', 'Bigger')}
      </div>
    </div>
  );
}
