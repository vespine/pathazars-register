// What his monster is like, in twelve words to tap, and the common words that tap them for him.

import { tagger } from '../../homebrew/guide/tags';

export type MonsterTag =
  | 'furry' | 'feathered' | 'scaly' | 'slimy' | 'made' | 'plant' | 'dead' | 'elsewhere' | 'sneaky' | 'loud' | 'silly' | 'terrifying';

export const MONSTER_TAGS: { id: MonsterTag; name: string }[] = [
  { id: 'furry', name: 'Furry' },
  { id: 'feathered', name: 'Feathered' },
  { id: 'scaly', name: 'Scaly' },
  { id: 'slimy', name: 'Slimy' },
  { id: 'made', name: 'Made of something' },
  { id: 'plant', name: 'Like a plant' },
  { id: 'dead', name: 'Dead' },
  { id: 'elsewhere', name: 'From somewhere else' },
  { id: 'sneaky', name: 'Sneaky' },
  { id: 'loud', name: 'Loud' },
  { id: 'silly', name: 'Silly' },
  { id: 'terrifying', name: 'Terrifying' },
];

/** As in the species guide: a word may tap more than one, and a plural s needs no word of its own. */
const WORDS: Record<MonsterTag, string> = {
  furry: `furry fur fluffy fluff hairy hair shaggy woolly wool cat kitten dog puppy puppies wolf wolves fox foxes bear lion
    tiger rabbit bunny mouse mice rat badger squirrel monkey ape horse cow sheep goat pig boar bat yeti`,
  feathered: `feathered feathery feather bird crow raven owl eagle hawk chicken hen parrot pigeon penguin vulture ostrich beak
    griffon`,
  scaly: `scaly scale lizard snake crocodile alligator dragon dinosaur fish shark turtle tortoise serpent reptile fang newt`,
  slimy: `slimy slime ooze oozing goo gooey sticky blob jelly puddle soggy snot swamp muddy mud snail slug worm frog toad
    octopus squid tentacle wet dripping`,
  made: `made built wooden wood metal iron steel clay stone rock brick glass paper robot machine clockwork golem statue
    puppet doll toy patchwork chest box crate door chair table teapot kettle armour armor furniture mimic snowman scarecrow`,
  plant: `plant tree flower leaf leaves leafy root vine moss mossy mushroom toadstool fungus seed thorn thorny turnip pumpkin
    carrot potato potatoes cabbage onion vegetable cactus grass bush bushes hedge weed`,
  dead: `dead undead ghost ghostly ghoul skeleton skeletal zombie mummy mummies vampire bone bony skull corpse grave graveyard
    haunted spirit rotten rotting tomb`,
  elsewhere: `elsewhere alien space star moon planet demon devil angel fairy fairies magic magical portal eyeball strange weird
    fire flame lava ice lightning storm shadow otherworldly dimension genie`,
  sneaky: `sneaky sneak sneaking stealthy hide hiding hidden quiet quietly silent sly thief thieves ninja spy spies invisible
    disguised disguise pretending pretend shadow shadowy lurking lurks ambush fox foxes mimic`,
  loud: `loud loudly noisy noise roar roaring scream screaming screech screeching shriek howl howling thunder bang boom shout
    shouting bell drum trumpet clatter clattering rattle rattling burp burping sing singing`,
  silly: `silly daft funny joke ridiculous wobbly wobble clumsy goofy cheese sausage custard pudding sock hat bum fart burp
    burping tickle giggle giggling puddle banana pancake`,
  terrifying: `terrifying terrible scary frightening horrible horrifying horror evil deadly monstrous fierce ferocious vicious
    nightmare fang teeth tooth claw demon devil`,
};

export const monsterTagsIn = tagger(MONSTER_TAGS.map((t) => t.id), WORDS);
