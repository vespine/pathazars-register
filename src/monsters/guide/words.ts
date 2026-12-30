// The rules words in the ideas for monsters, each in plain words that are true to the SRD's glossary.

import type { RulesWord } from '../../homebrew/guide/words';

const condition = (word: string, means: string) => ({ word, means, found: new RegExp(`\\b${word}\\b`) });

export const MONSTER_WORDS: (RulesWord & { found: RegExp })[] = [
  { word: 'Attack Roll', means: 'Roll a d20 and add this number. If that comes to the Armor Class or more, it hits.', found: /\bAttack Roll:/ },
  { word: 'DC', means: 'The number to reach on the d20, which goes with how dangerous the monster is.', found: /\bDC\b/ },
  { word: 'Saving Throw', means: 'A d20 roll to get out of the way of something bad, or to fight it off.', found: /\bSaving Throw\b/i },
  { word: 'Advantage', means: 'Roll two d20s and use the higher one.', found: /\bAdvantage\b/ },
  { word: 'Disadvantage', means: 'Roll two d20s and use the lower one.', found: /\bDisadvantage\b/ },
  condition('Blinded', 'Can’t see. That makes it hard to hit anybody, and easy to be hit.'),
  condition('Deafened', 'Can’t hear.'),
  condition('Frightened', 'Can’t go any closer to the scary thing, and is worse at everything while that is in sight.'),
  condition('Grappled', 'Held tight, and can’t go anywhere until free.'),
  condition('Incapacitated', 'Can’t take actions of any kind.'),
  condition('Poisoned', 'Feels so ill that attack rolls and ability checks have Disadvantage.'),
  condition('Prone', 'Lying on the ground. Getting up takes half a turn’s Speed.'),
  condition('Restrained', 'Stuck. That makes it hard to hit anybody, and easy to be hit.'),
  { word: 'Bloodied', means: 'It has half its Hit Points left, or fewer.', found: /\bBloodied\b/ },
  { word: 'Total Cover', means: 'There is something solid in the way, so it can’t be aimed at.', found: /\bTotal Cover\b/ },
  { word: 'Emanation', means: 'The space all round something, as far out as it says.', found: /\bEmanation\b/ },
  { word: 'Cone', means: 'It starts narrow at the monster, and gets wider as it goes.', found: /\bCone\b/ },
  { word: 'Difficult Terrain', means: 'Every foot of it takes two feet of movement.', found: /\bDifficult Terrain\b/ },
  { word: 'Opportunity Attack', means: 'A free swing at somebody who walks away from you in a fight.', found: /\bOpportunity Attacks?\b/ },
  { word: 'Hide', means: 'It rolls to hide, and if that works, it can’t be seen until somebody finds it or it gives itself away.', found: /\bHide action\b/ },
  { word: 'Proficiency Bonus', means: 'A number that grows with the danger, and is beside CR on the page, after PB.', found: /\bProficiency Bonus\b/ },
  { word: 'Concentration', means: 'Keeping a spell going by thinking hard about it.', found: /\bConcentration\b/ },
];

/** Those that are in this text. */
export const monsterWordsIn = (text: string): RulesWord[] => MONSTER_WORDS.filter(({ found }) => found.test(text));
