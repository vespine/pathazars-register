// What someone did before adventuring, in ten tags, and the common words that tap them for him.

import { tagger } from '../tags';

export type StoryTag = 'fighting' | 'sneaking' | 'books' | 'making' | 'wild' | 'travel' | 'people' | 'show' | 'magic' | 'care';

export const STORY_TAGS: { id: StoryTag; name: string }[] = [
  { id: 'fighting', name: 'Fighting' },
  { id: 'sneaking', name: 'Sneaking about' },
  { id: 'books', name: 'Books and secrets' },
  { id: 'making', name: 'Making things' },
  { id: 'wild', name: 'Out in the wild' },
  { id: 'travel', name: 'Travelling' },
  { id: 'people', name: 'Dealing with people' },
  { id: 'show', name: 'Putting on a show' },
  { id: 'magic', name: 'Magic or a temple' },
  { id: 'care', name: 'Looking after others' },
];

/**
 * A word may tap more than one. A plural that only adds an s needs no word of its own. Words that often mean
 * something else, such as "made" and "play", are left out.
 */
const WORDS: Record<StoryTag, string> = {
  fighting: `fighting fight fighter fought soldier army armies guard guarded bodyguard knight warrior gladiator sword battle
    war archer boxer wrestler mercenary mercenaries bandit pirate duel`,
  sneaking: `sneaking sneak sneaky sneaked thief thieves steal stealing stole stolen robber burglar smuggler smuggling spy
    spies spying pickpocket pirate bandit crime criminal hide hiding secret`,
  books: `book secret library libraries librarian reading school scholar student teacher taught study studied studying
    scribe scroll museum detective scientist professor wizard history`,
  making: `making maker baker bakery bakeries baking baked cook cooking chef kitchen smith blacksmith carpenter builder
    building built tailor cobbler shoemaker potter weaver inventor invented inventing tinker brewer painter mason
    jeweller jeweler toymaker workshop craft`,
  wild: `wild forest wood jungle mountain swamp cave farm farmer hunter hunting trapper shepherd sheep goat animal zoo
    zookeeper beast wolf wolves bear gardener woodcutter ranger hermit druid fisherman`,
  travel: `travelling traveling travel travelled traveled traveller traveler sailor sailing sailed ship pirate boat sea
    captain explorer exploring explored wander wandered wanderer caravan nomad messenger navigator voyage circus
    lighthouse`,
  people: `people king queen prince princess princesses noble lord lady ladies shop shopkeeper selling sold seller
    innkeeper inn tavern market lawyer judge mayor diplomat butler servant leader`,
  show: `show actor actress actresses acting dancer dancing danced singer singing sang song music musician bard circus
    clown juggler juggling acrobat theatre theater stage puppet magician performer jester poet`,
  magic: `magic magical temple priest priestess priestesses monk nun god goddess goddesses church churches cleric witch
    witches wizard spell sorcerer sorceress fairy fairies ghost curse cursed potion alchemist acolyte angel altar shrine`,
  care: `caring care cared carer doctor nurse nanny nannies healer healing healed hospital medicine dentist vet midwife
    midwives baby babies children orphan orphanage help helped helper helping keeper zoo zookeeper shepherd gardener
    innkeeper teacher`,
};

const tagsIn = tagger(STORY_TAGS.map((t) => t.id), WORDS);
/** The one thing said in two words. */
const LOOKED_AFTER = /\blook(?:s|ed|ing)?\s+after\b/gi;

/** From whole words, in any case, with a plural s. In the order of STORY_TAGS. */
export const storyTagsIn = (text: string): StoryTag[] => tagsIn(text.replace(LOOKED_AFTER, 'caring'));
