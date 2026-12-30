import { BOOTH } from './booth';

const percent = (part: number) => `${part * 100}%`;

/** Pathazar's booth, with these pictures, by address, over the posters in the drawing. */
export function Booth({ pictures, onBroken }: { pictures: string[]; onBroken(url: string): void }) {
  return (
    <div class="booth">
      <div class="booth-picture" style={{ '--shape': BOOTH.width / BOOTH.height }}>
        <img src={BOOTH.src} width={BOOTH.width} height={BOOTH.height} alt={BOOTH.alt} decoding="async" />
        {pictures.slice(0, BOOTH.posters.length).map((url, i) => {
          const { x, y, width, height, tilt } = BOOTH.posters[i]!;
          return (
            <span
              key={i}
              class="sheet-pinned"
              aria-hidden="true"
              style={{ left: percent(x), top: percent(y), width: percent(width), height: percent(height), rotate: `${tilt}deg` }}
            >
              <img src={url} alt="" decoding="async" onError={() => onBroken(url)} />
            </span>
          );
        })}
      </div>
      <p class="motto">
        <em>Sign clearly. Mind the damp.</em>
      </p>
    </div>
  );
}
