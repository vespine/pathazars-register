import { STORY_TAGS, storyTagsIn, type StoryTag } from '../../../../homebrew/guide/background/story';
import type { Background } from '../../../../rules/types';
import { TextField } from '../../fields';
import type { GuideMemory } from '../memory';
import { TagsField, tappedOf } from '../TagsField';

const fromWords = ({ name, description = '' }: Background): StoryTag[] => storyTagsIn(`${name} ${description}`);

export const storyTagsOf = (b: Background, tapped: GuideMemory['tags']): StoryTag[] => tappedOf(STORY_TAGS, fromWords(b), tapped);

export function StoryStep(p: {
  background: Background;
  tapped: GuideMemory['tags'];
  onChange(change: Partial<Background>): void;
  onTap(tapped: GuideMemory['tags']): void;
}) {
  return (
    <>
      <p>You make up the old life, and this helps you turn it into a background. Skip anything you like. It is saved as you go.</p>
      <TextField
        label="What were they, before they went adventuring?"
        note="Such as a baker, a lighthouse keeper or a dragon’s dentist."
        value={p.background.name}
        onChange={(name) => p.onChange({ name })}
      />
      <TextField
        label="What was that like? Say it in your own words"
        long
        note="A few words are enough."
        value={p.background.description ?? ''}
        onChange={(description) => p.onChange({ description })}
      />
      <TagsField tags={STORY_TAGS} fromWords={fromWords(p.background)} tapped={p.tapped} onTap={p.onTap} />
    </>
  );
}
