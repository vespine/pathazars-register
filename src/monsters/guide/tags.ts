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
  furry: `furry fur fluffy fluff hairy hair shaggy woolly wool cat kitten dog puppy puppies wolf wolves fox foxes
    bear lion tiger rabbit bunny mouse mice rat badger squirrel monkey ape horse cow sheep goat pig boar bat yeti
    bunnies hamster gerbil guinea hedgehog otter beaver mole weasel ferret stoat hare donkey pony ponies deer moose
    bull calf calves lamb camel llama alpaca panda koala sloth raccoon skunk gorilla chimp chimpanzee leopard panther
    cheetah hyena mammoth werewolf werewolves bigfoot minotaur owlbear teddy whisker mane`,
  feathered: `feathered feathery feather bird crow raven owl eagle hawk chicken hen parrot pigeon penguin vulture
    ostrich beak griffon duck duckling goose geese gosling swan robin sparrow magpie turkey rooster cockerel
    chick peacock flamingo puffin seagull gull falcon kestrel buzzard emu stork heron pelican dove finch finches
    budgie parakeet cockatoo toucan woodpecker kingfisher wren jackdaw rook pheasant dodo phoenix griffin hippogriff
    cockatrice owlbear plumage`,
  scaly: `scaly scale lizard snake crocodile alligator dragon dinosaur fish shark turtle tortoise serpent reptile
    fang newt gecko iguana chameleon komodo cobra python viper adder rattlesnake wyvern wyrm hydra basilisk
    cockatrice salamander eel piranha tyrannosaurus triceratops velociraptor stegosaurus mermaid scorpion`,
  slimy: `slimy slime ooze oozing goo gooey sticky blob jelly puddle soggy snot swamp muddy mud snail slug worm frog
    toad octopus squid tentacle wet dripping slither slithering jellyfish leech leeches tadpole slobber slobbery
    drool drooling dribble gunk gunky gloop gloopy sludge squelch squelchy squishy mucus bogey swampy kraken custard`,
  made: `made built wooden wood metal iron steel clay stone rock brick glass paper robot machine clockwork golem
    statue puppet doll toy patchwork chest box crate door chair table teapot kettle armour armor furniture mimic
    snowman scarecrow cardboard plastic cloth stuffed straw marble bronze copper gold silver gargoyle book clock lamp
    broom cupboard wardrobe bed sofa bucket barrel sword shield engine wheel teddy`,
  plant: `plant tree flower leaf leaves leafy root vine moss mossy mushroom toadstool fungus seed thorn thorny turnip
    pumpkin carrot potato potatoes cabbage onion vegetable cactus grass bush bushes hedge weed nettle bramble ivy
    twig branch branches log acorn conker tomato tomatoes broccoli sprout lettuce apple strawberry strawberries berry
    berries daisy daisies dandelion seaweed fern willow oak petal stem treant fungi`,
  dead: `dead undead ghost ghostly ghoul skeleton skeletal zombie mummy mummies vampire bone bony skull corpse grave
    graveyard haunted spirit rotten rotting tomb lich wraith spectre specter phantom banshee poltergeist coffin crypt
    revenant wight died`,
  elsewhere: `elsewhere alien space star moon planet demon devil angel fairy fairies magic magical portal eyeball
    strange weird fire flame lava ice lightning storm shadow otherworldly dimension genie ufo spaceship rocket
    astronaut comet meteor galaxy cosmic unicorn pixie imp wizard witch witches spell enchanted elemental frost
    frosty frozen snow burning cloud rainbow`,
  sneaky: `sneaky sneak sneaking stealthy hide hiding hidden quiet quietly silent sly thief thieves ninja spy spies
    invisible disguised disguise pretending pretend shadow shadowy lurking lurks ambush fox foxes mimic spider
    scorpion assassin burglar robber trick tricky trickster creep creeping camouflage camouflaged chameleon tiptoe
    stalk stalking stalker steal stealing vanish vanishing unseen cloak`,
  loud: `loud loudly noisy noise roar roaring scream screaming screech screeching shriek howl howling thunder bang
    boom shout shouting bell drum trumpet clatter clattering rattle rattling burp burping sing singing banshee bark
    barking buzz buzzing croak croaking squawk squawking squeal squealing wail wailing yell yelling bellow bellowing
    rumble rumbling explode exploding explosion siren music song opera snore snoring crash rattlesnake`,
  silly: `silly daft funny joke ridiculous wobbly wobble clumsy goofy cheese sausage custard pudding sock hat bum
    fart burp burping tickle giggle giggling puddle banana pancake clown jester bonkers barmy trousers underpants
    pants pyjamas noodle spaghetti pickle biscuit cake doughnut pie bogey ticklish laugh laughing balloon wig
    moustache rubber`,
  terrifying: `terrifying terrible scary frightening horrible horrifying horror evil deadly monstrous fierce
    ferocious vicious nightmare fang teeth tooth claw demon devil spider creepy spooky ghastly gruesome dreadful
    dread fearsome savage bloodthirsty horrid nasty cruel wicked dangerous demonic werewolf werewolves killer`,
};

export const monsterTagsIn = tagger(MONSTER_TAGS.map((t) => t.id), WORDS);
