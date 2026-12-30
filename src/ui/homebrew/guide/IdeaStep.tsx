import { TAGS, tagsIn, type Tag } from '../../../homebrew/guide/tags';
import type { Species } from '../../../rules/types';
import { TextField } from '../fields';
import type { GuideMemory } from './memory';
import { TagsField, tappedOf } from './TagsField';

const wordsOf = ({ name, description = '' }: Species): string => `${name} ${description}`;

/** Those his words tap, with the ones he tapped himself and without the ones he untapped. */
export const tagsOf = (species: Species, tapped: GuideMemory['tags']): Tag[] => tappedOf(TAGS, tagsIn(wordsOf(species)), tapped);

export function IdeaStep(p: {
  species: Species;
  tapped: GuideMemory['tags'];
  onChange(change: Partial<Species>): void;
  onTap(tapped: GuideMemory['tags']): void;
}) {
  return (
    <>
      <p>You make it up, and this helps you turn it into a species. Skip anything you like. It is saved as you go.</p>
      <TextField label="What is it called?" value={p.species.name} onChange={(name) => p.onChange({ name })} />
      <TextField
        label="What is it like? Say it in your own words"
        long
        note="A few words are enough."
        value={p.species.description ?? ''}
        onChange={(description) => p.onChange({ description })}
      />
      <TagsField tags={TAGS} fromWords={tagsIn(wordsOf(p.species))} tapped={p.tapped} onTap={p.onTap} />
    </>
  );
}
