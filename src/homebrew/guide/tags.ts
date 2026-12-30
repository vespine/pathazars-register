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

const TAPS = new Map<string, Tag[]>();
for (const { id } of TAGS) {
  for (const word of WORDS[id].split(/\s+/)) TAPS.set(word, [...(TAPS.get(word) ?? []), id]);
}

/** From whole words, in any case, with a plural s. In the order of TAGS. */
export function tagsIn(text: string): Tag[] {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const tapped = new Set(words.flatMap((word) => TAPS.get(word) ?? TAPS.get(word.replace(/s$/, '')) ?? []));
  return TAGS.map((t) => t.id).filter((id) => tapped.has(id));
}
