// What a guide remembers of each species, background and monster until the app is closed. None of it is stored: his own
// words tap their tags again.

import { useState } from 'preact/hooks';
import type { NumberPick, Does } from '../../../homebrew/guide/ownIdea';
import type { HowOften } from '../../../homebrew/guide/howOften';
import type { StoryTag } from '../../../homebrew/guide/background/story';
import type { Tag } from '../../../homebrew/guide/tags';
import type { OwnPartDraft } from '../../../monsters/guide/ownPart';
import type { Monster } from '../../../monsters/model';
import type { MonsterTag } from '../../../monsters/guide/tags';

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
  tags: Partial<Record<Tag | StoryTag | MonsterTag, boolean>>;
  draft?: Draft;
  /** The same for a monster's own ideas. */
  action?: OwnPartDraft;
  trait?: OwnPartDraft;
  /** The ways a monster got about before he took them off, for if he wants them back. */
  speeds?: Partial<Monster['speeds']>;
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
