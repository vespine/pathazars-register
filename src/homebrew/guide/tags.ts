// What his species is like, in ten tags, and the common words that tap them for him.

export type Tag = 'spooky' | 'made' | 'plant' | 'animal' | 'sneaky' | 'tough' | 'quick' | 'clever' | 'magical' | 'friendly';

export const TAGS: { id: Tag; name: string }[] = [
  { id: 'spooky', name: 'Spooky' },
  { id: 'made', name: 'Made of something' },
  { id: 'plant', name: 'Like a plant' },
  { id: 'animal', name: 'Like an animal' },
  { id: 'sneaky', name: 'Sneaky' },
  { id: 'tough', name: 'Tough' },
  { id: 'quick', name: 'Quick' },
  { id: 'clever', name: 'Clever' },
  { id: 'magical', name: 'Magical' },
  { id: 'friendly', name: 'Friendly' },
];

/**
 * A word may tap more than one. A plural that only adds an s needs no word of its own. Words that often mean
 * something else, such as "kind" and "light", are left out.
 */
const WORDS: Record<Tag, string> = {
  spooky: `spooky scary creepy haunted haunting ghost ghostly ghoul skeleton zombie vampire undead monster nightmare
    frightening terrifying horror eerie bones graveyard witch witches shadow shadowy demon spirit bat`,
  made: `made built stuffed straw cloth wooden metal iron steel clay stone rock glass paper robot machine clockwork
    golem statue puppet doll toy patchwork mechanical`,
  plant: `plant tree flower leaf leaves leafy root vine moss mossy mushroom fungus seed thorn thorny turnip pumpkin
    carrot potato potatoes vegetable cactus grass bush bushes`,
  animal: `animal beast cat kitten dog puppy puppies wolf wolves fox foxes bear lion tiger rabbit mouse mice rat bat
    bird crow raven owl eagle fish shark frog toad lizard snake turtle spider insect bee horse monkey dragon furry fur
    feather feathery scaly claw paw tail wing`,
  sneaky: 'sneaky sneak sneaking stealthy stealth hide hiding hidden quiet quietly silent sly thief thieves ninja spy spies fox foxes shadow shadowy',
  tough: 'tough strong sturdy brave giant armour armoured armor armored stone rock iron steel shell warrior knight golem',
  quick: 'quick quickly fast speedy speed swift nimble agile zippy runner running',
  clever: 'clever smart wise brainy brilliant genius cunning curious inventor scientist puzzle riddle',
  magical: 'magical magic enchanted wizard witch witches fairy fairies spell wand unicorn dragon demon spirit glowing mystical',
  friendly: 'friendly friend helpful helper cheerful happy caring cuddly gentle loyal',
};

/** Finds the tags that a text taps: from whole words, in any case, with a plural s. In the order given. */
export function tagger<T extends string>(order: T[], words: Record<T, string>): (text: string) => T[] {
  const taps = new Map<string, T[]>();
  for (const id of order) {
    for (const word of words[id].split(/\s+/)) taps.set(word, [...(taps.get(word) ?? []), id]);
  }
  return (text) => {
    const written = text.toLowerCase().match(/\p{L}+/gu) ?? [];
    const tapped = new Set(written.flatMap((word) => taps.get(word) ?? taps.get(word.replace(/s$/, '')) ?? []));
    return order.filter((id) => tapped.has(id));
  };
}

export const tagsIn = tagger(TAGS.map((t) => t.id), WORDS);

/** Those that share the most tags first, otherwise in the order given. */
export function byTags<T extends string, O extends { tags: T[] }>(all: O[], tags: T[]): { fitting: O[]; others: O[] } {
  const shared = (o: O) => o.tags.filter((t) => tags.includes(t)).length;
  return {
    // Sorting keeps the order of those that share as many.
    fitting: all.filter((o) => shared(o) > 0).sort((a, b) => shared(b) - shared(a)),
    others: all.filter((o) => shared(o) === 0),
  };
}
