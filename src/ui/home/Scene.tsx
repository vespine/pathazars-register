import type { ComponentChildren } from 'preact';

export interface SceneDrawing {
  src: string;
  width: number;
  height: number;
  /** Read out in place of the picture. */
  alt: string;
}

/** The drawing across the top of a page. Its place is kept while it loads. `children` go over it. */
export function Scene({ drawing, children }: { drawing: SceneDrawing; children?: ComponentChildren }) {
  return (
    <div class="booth-picture" style={{ '--shape': drawing.width / drawing.height }}>
      <img src={drawing.src} width={drawing.width} height={drawing.height} alt={drawing.alt} decoding="async" />
      {children}
    </div>
  );
}
