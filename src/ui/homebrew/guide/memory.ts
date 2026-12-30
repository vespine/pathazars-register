// What the guide remembers of each species and background until the app is closed. None of it is stored: his own words tap
// their tags again.

import { useState } from 'preact/hooks';
import type { NumberPick, Does } from '../../../homebrew/guide/ownIdea';
import type { HowOften } from '../../../homebrew/guide/howOften';
import type { StoryTag } from '../../../homebrew/guide/background/story';
import type { Tag } from '../../../homebrew/guide/tags';

/** His answers so far to the four questions about an idea of his own. */
export interface Draft {
  question: 1 | 2 | 3 | 4;
  does?: Does;
  name: string;
  text: string;
  /** Missing while he keeps to the one that suits what it does. */
  often?: HowOften;
  number: NumberPick;
  skill: string;
}

export interface GuideMemory {
  /** Those he has tapped himself: true to have it, and false not to, whatever his words say. */
  tags: Partial<Record<Tag | StoryTag, boolean>>;
  draft?: Draft;
}

const memories = new Map<string, GuideMemory>();

/** Kept outside the screens, so that a look at the whole form doesn't lose it. */
export function useGuideMemory(id: string): [memory: GuideMemory, remember: (change: Partial<GuideMemory>) => void] {
  const [memory, setMemory] = useState<GuideMemory>(() => memories.get(id) ?? { tags: {} });
  return [
    memory,
    (change) => {
      const next = { ...memory, ...change };
      memories.set(id, next);
      setMemory(next);
    },
  ];
}

/** For tests, which share this module. */
export const forgetGuides = (): void => memories.clear();
