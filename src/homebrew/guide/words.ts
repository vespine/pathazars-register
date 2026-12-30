// The rules words that the ideas can't do without, each in one plain sentence that is true to the SRD's glossary.

export interface RulesWord {
  word: string;
  means: string;
}

export const RULES_WORDS: (RulesWord & { found: RegExp })[] = [
  {
    word: 'Bonus Action',
    means: 'One quick extra thing you can do on your turn, as well as your action.',
    found: /\bbonus actions?\b/i,
  },
  {
    word: 'Reaction',
    means: 'Something you do the moment another thing happens, even when it isn’t your turn, and then not again until your next turn starts.',
    found: /\breactions?\b/i,
  },
  { word: 'Advantage', means: 'You roll two d20s and use the higher one.', found: /\badvantage\b/i },
  { word: 'Resistance', means: 'That kind of damage hurts you only half as much.', found: /\bresistance\b/i },
  {
    word: 'Saving throw',
    means: 'A d20 roll to get out of the way of something bad, or to fight it off.',
    found: /\bsaving throws?\b/i,
  },
  {
    word: 'Long Rest',
    means: 'At least 8 hours of rest, most of it asleep, and usually once a day.',
    found: /\blong rests?\b/i,
  },
  {
    word: 'Proficiency',
    means: 'You are good at it, so you add your Proficiency Bonus to the roll, which is 2 at level 1 and grows as you go up levels.',
    found: /\bproficien(?:cy|t)\b/i,
  },
];

/** Those that are in this text. */
export const wordsIn = (text: string): RulesWord[] => RULES_WORDS.filter(({ found }) => found.test(text));
