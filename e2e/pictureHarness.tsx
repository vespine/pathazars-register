// Puts the picture dialog on the page for pictures.spec.ts. It is no part of the app.
import { render } from 'preact';
import type { Picture } from '../src/character/picture';
import { PictureDialog } from '../src/ui/pictures/PictureDialog';

declare global {
  interface Window {
    /** Whose picture it is, if not Thora's. */
    named?: string;
    pinned: Picture[];
    closings: number;
  }
}
window.pinned = [];
window.closings = 0;

const [picker, place] = [document.createElement('input'), document.createElement('div')];
picker.type = 'file';
picker.id = 'harness';
document.body.append(picker, place);
picker.onchange = () =>
  render(
    <PictureDialog
      name={window.named ?? 'Thora'}
      file={picker.files![0]!}
      onPin={(picture) => window.pinned.push(picture)}
      onClose={() => {
        window.closings++;
        render(null, place);
      }}
    />,
    place,
  );
