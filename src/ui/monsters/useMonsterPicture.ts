import { useEffect, useState } from 'preact/hooks';
import type { Picture } from '../../character/picture';
import type { Monster } from '../../monsters/model';
import { readPictures } from '../../storage/db';
import type { Figure } from '../home/Shadow';
import { usePictureUrls } from '../home/usePictureUrls';
import { useOnReturn } from '../useOnReturn';
import { shadowOf } from './shadows';

/** What is in a monster's frame: see `PictureOr`. */
export interface MonsterPicture {
  picture: string | null | undefined;
  onBroken(url: string): void;
  figure: Figure;
}

/** Just this one's, once it has been read. If it can't be, that is as good as none. `readAgain` is for after a change. */
export function useMonsterPicture(monster: Monster): MonsterPicture & { readAgain(): void } {
  const { id } = monster;
  const [pictures, setPictures] = useState<Map<string, Picture>>();
  const { urlOf, onBroken } = usePictureUrls(pictures);
  const readAgain = () =>
    void readPictures().then(
      (all) => setPictures(new Map([...all].filter(([of]) => of === id))),
      () => setPictures((known) => known ?? new Map()),
    );
  useEffect(readAgain, [id]);
  useOnReturn(readAgain);
  return { picture: urlOf(id), onBroken, figure: shadowOf(monster), readAgain };
}
