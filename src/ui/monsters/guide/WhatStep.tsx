import { MONSTER_TAGS, monsterTagsIn, type MonsterTag } from '../../../monsters/guide/tags';
import type { Monster } from '../../../monsters/model';
import { TextField } from '../../homebrew/fields';
import type { GuideMemory } from '../../homebrew/guide/memory';
import { TagsField, tappedOf } from '../../homebrew/guide/TagsField';
import { PictureField } from '../PictureField';

const wordsOf = ({ name, look }: Monster): string => `${name} ${look}`;

/** Those his words tap, with the ones he tapped himself and without the ones he untapped. */
export const monsterTagsOf = (m: Monster, tapped: GuideMemory['tags']): MonsterTag[] =>
  tappedOf(MONSTER_TAGS, monsterTagsIn(wordsOf(m)), tapped);

export function WhatStep(p: {
  monster: Monster;
  tapped: GuideMemory['tags'];
  onChange(change: Partial<Monster>): void;
  onTap(tapped: GuideMemory['tags']): void;
}) {
  const { monster: m } = p;
  return (
    <>
      <p>Skip anything you like. It is saved as you go, and you can change all of it later.</p>
      <TextField label="What is it called?" value={m.name} onChange={(name) => p.onChange({ name })} />
      <TextField
        label="Describe it to a customer"
        long
        note="A few words are enough. Everybody gets to read this, so if it has a secret, keep that for step 5."
        value={m.look}
        onChange={(look) => p.onChange({ look })}
      />
      <TagsField tags={MONSTER_TAGS} fromWords={monsterTagsIn(wordsOf(m))} tapped={p.tapped} onTap={p.onTap} />
      <PictureField
        monster={m}
        note={(has) => has === false && 'Have you drawn it? Take a photo of your drawing, and put that here.'}
      />
    </>
  );
}
