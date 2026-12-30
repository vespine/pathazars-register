// What Phineas says to sell a monster. Everyone reads these, so none says anything that could be somebody's secret.

import { byTags } from '../../homebrew/guide/tags';
import type { MonsterTag } from './tags';

export interface Pitch {
  /** None: it suits any monster. */
  tags: MonsterTag[];
  text: string;
}

export const PITCHES: Pitch[] = [
  { tags: ['furry'], text: 'Lovely soft coat. Brush it every day, from as far away as you can.' },
  { tags: ['furry'], text: 'It sheds a bit. By the summer you could knit another one.' },
  { tags: ['furry', 'terrifying'], text: 'It only wants a cuddle. Wear something thick.' },
  { tags: ['feathered'], text: 'Every feather is its own, except the blue one. We don’t talk about the blue one.' },
  { tags: ['feathered'], text: 'It will wake you at dawn. It doesn’t mean to. It just lands on you.' },
  { tags: ['feathered'], text: 'Comes with its own perch. The perch is a tree. You’ll need the tree.' },
  { tags: ['scaly'], text: 'I polish the scales myself, every week, with a very long brush.' },
  { tags: ['scaly'], text: 'Speaking as a lizard, I’d call that a handsome animal.' },
  { tags: ['scaly'], text: 'Cold blood, warm heart. Or the other way round. I forget.' },
  { tags: ['slimy'], text: 'It wipes clean. You won’t, but it does.' },
  { tags: ['slimy'], text: 'Keep it in a bucket. Keep the bucket at somebody else’s house.' },
  { tags: ['slimy'], text: 'It will never go out of shape. It never had one.' },
  { tags: ['made'], text: 'Some assembly needed. Some of it assembles itself.' },
  { tags: ['made'], text: 'If it squeaks, oil it. If it growls, oil it from further away.' },
  { tags: ['made'], text: 'Guaranteed for a whole year, or until it finds the guarantee.' },
  { tags: ['plant'], text: 'Just add water. Not that much. Stop. Stop.' },
  { tags: ['plant'], text: 'It brightens up a room. Then it eats the curtains.' },
  { tags: ['plant'], text: 'It grows on you. Do check behind your ears.' },
  { tags: ['dead'], text: 'No food, no sleep, no fuss. Open a window, and it’s the perfect guest.' },
  { tags: ['dead'], text: 'It’s only dead if you’re being fussy.' },
  { tags: ['dead'], text: 'It was very well looked after, for the first ninety years.' },
  { tags: ['elsewhere'], text: 'Imported. I can’t tell you where from. I tried to say it once, and my tongue got stuck.' },
  { tags: ['elsewhere'], text: 'It fell out of the sky, so nobody can say I pinched it.' },
  { tags: ['elsewhere'], text: 'Don’t worry about how many legs it has. It doesn’t.' },
  { tags: ['sneaky'], text: 'It’s in the cage. I’m almost sure that it’s in the cage.' },
  { tags: ['sneaky'], text: 'I had two of these. I’ve still got two. I just can’t find either of them.' },
  { tags: ['sneaky'], text: 'You won’t even know you’ve got one. Check your pockets now and then.' },
  { tags: ['loud'], text: 'You’ll hear it before you see it. So will next door.' },
  { tags: ['loud'], text: 'Free corks for your ears. I’m wearing mine now. What did you say?' },
  { tags: ['loud', 'terrifying'], text: 'I asked it to keep the noise down. That’s how I lost the shed.' },
  { tags: ['silly'], text: 'What does it do? Nobody knows. But it’s ever so good at it.' },
  { tags: ['silly'], text: 'Small, daft and no trouble at all. Everybody needs one.' },
  { tags: ['silly'], text: 'I laughed, I paid, and now I can’t get rid of it. Your turn.' },
  { tags: ['terrifying'], text: 'I don’t look at it either. That’s why the blanket comes free.' },
  { tags: ['terrifying'], text: 'If you can read this, you’re standing too close.' },
  { tags: ['terrifying'], text: 'Perfect for keeping people out. Or in. I don’t ask.' },
  { tags: [], text: 'Nearly new. It has only escaped twice.' },
  { tags: [], text: 'You won’t find another one like it. I’ve looked. I was under the bed at the time.' },
  { tags: [], text: 'It eats anything. That isn’t a boast. That’s a warning.' },
  { tags: [], text: 'Buyer collects. Bring a big sack, and somebody who runs slower than you.' },
  { tags: [], text: 'One careful owner. Well, he’s careful now.' },
  { tags: [], text: 'It answers to its name. It also answers to “dinner”.' },
];

/** Those that suit it first, then those that suit any monster, then the rest. */
export function pitchesFor(tags: MonsterTag[]): Pitch[] {
  const { fitting, others } = byTags(PITCHES, tags);
  const isForAny = (p: Pitch) => p.tags.length === 0;
  return [...fitting, ...others.filter(isForAny), ...others.filter((p) => !isForAny(p))];
}

/** Whether these are his own words. Such words are never replaced without asking. */
export const isOwnPitch = (text: string): boolean => text.trim() !== '' && !PITCHES.some((p) => p.text === text.trim());
