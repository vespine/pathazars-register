import { useEffect, useRef, useState } from 'preact/hooks';
import { sameImage, type Picture } from '../../character/picture';

type Shown = Map<string, { picture: Picture; url: string }>;

/**
 * Gives each picture an address for as long as it is shown. One that is read again unchanged keeps its
 * address. `urlOf` takes a character's id, and gives null if there is no picture, or undefined while
 * that or its address isn't known. `onBroken` is told of one that turns out not to be an image, which
 * then counts as none.
 */
export function usePictureUrls(pictures: ReadonlyMap<string, Picture> | undefined) {
  const [shown, setShown] = useState<Shown>(new Map());
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const held = useRef(shown);

  useEffect(() => {
    if (!pictures) return;
    const next: Shown = new Map();
    for (const [id, picture] of pictures) {
      const had = held.current.get(id);
      const url = had && sameImage(had.picture, picture)
        ? had.url
        : URL.createObjectURL(new Blob([picture.jpeg], { type: 'image/jpeg' }));
      next.set(id, { picture, url });
    }
    const kept = new Set([...next.values()].map(({ url }) => url));
    for (const { url } of held.current.values()) if (!kept.has(url)) URL.revokeObjectURL(url);
    held.current = next;
    setShown(next);
  }, [pictures]);
  useEffect(() => () => held.current.forEach(({ url }) => URL.revokeObjectURL(url)), []);

  const urlOf = (id: string): string | null | undefined => {
    if (!pictures) return undefined;
    if (!pictures.has(id)) return null;
    const url = shown.get(id)?.url;
    return url !== undefined && broken.has(url) ? null : url;
  };
  return { urlOf, onBroken: (url: string) => setBroken((all) => new Set(all).add(url)) };
}
