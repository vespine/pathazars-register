// Ready-made traits for a monster: what is true of it all the time. As for the ideas in attacks.ts, they are our own or
// reworded from SRD 5.2.1, and those that are a trait of the rules have its name there.

import type { MonsterTag } from './tags';

export interface TraitIdea {
  id: string;
  name: string;
  tags: MonsterTag[];
  about: string;
  text: string;
}

export const TRAIT_IDEAS: TraitIdea[] = [
  {
    id: 'pack-tactics',
    name: 'Pack Tactics',
    tags: ['furry', 'feathered', 'scaly'],
    about: 'One is a nuisance. Two are a plan.',
    text: 'It has Advantage on an attack roll against a creature if at least one of its allies is within 5 feet of the creature and the ally doesn’t have the Incapacitated condition.',
  },
  {
    id: 'flyby',
    name: 'Flyby',
    tags: ['feathered', 'elsewhere'],
    about: 'It’s gone before you’ve swung at it.',
    text: 'It doesn’t provoke an Opportunity Attack when it flies out of an enemy’s reach.',
  },
  {
    id: 'amphibious',
    name: 'Amphibious',
    tags: ['scaly', 'slimy'],
    about: 'Breathes air. Breathes water. Shows off about both.',
    text: 'It can breathe air and water.',
  },
  {
    id: 'hold-breath',
    name: 'Hold Breath',
    tags: ['furry', 'scaly'],
    about: 'A whole hour. It’s been practising in the bath.',
    text: 'It can hold its breath for 1 hour.',
  },
  {
    id: 'spider-climb',
    name: 'Spider Climb',
    tags: ['sneaky', 'slimy'],
    about: 'Have you looked at the ceiling? Look at the ceiling.',
    text: 'It can climb difficult surfaces, including along ceilings, without needing to make an ability check.',
  },
  {
    id: 'amorphous',
    name: 'Amorphous',
    tags: ['slimy', 'sneaky'],
    about: 'It comes under the door. All of it.',
    text: 'It can move through a space as narrow as 1 inch without expending extra movement to do so.',
  },
  {
    id: 'sticky-all-over',
    name: 'Sticky All Over',
    tags: ['slimy', 'made'],
    about: 'Don’t touch it. You touched it, didn’t you?',
    text: 'It adheres to anything that touches it. A creature adhered to it that is no bigger than it is has the Grappled condition (escape DC).',
  },
  {
    id: 'slippery',
    name: 'Slippery',
    tags: ['slimy', 'scaly', 'sneaky'],
    about: 'Like holding soap that doesn’t like you.',
    text: 'It has Advantage on any ability check it makes to end the Grappled condition.',
  },
  {
    id: 'goes-pop',
    name: 'Goes Pop',
    tags: ['slimy', 'made', 'silly', 'loud'],
    about: 'You’ve won! Stand back.',
    text: 'It explodes when it dies. Dexterity Saving Throw: DC, each creature in a 10-foot Emanation originating from it. Failure: The target is covered in whatever was inside, and has the Blinded condition until the end of its next turn.',
  },
  {
    id: 'perfectly-still',
    name: 'Perfectly Still',
    tags: ['made', 'plant', 'sneaky'],
    about: 'It’s just a statue. It’s just a bush. It’s just moved.',
    text: 'While it doesn’t move or act, it looks exactly like an ordinary thing that suits it, such as a statue or a bush. A creature can tell what it really is only with a successful DC Intelligence (Investigation) check.',
  },
  {
    id: 'siege-monster',
    name: 'Siege Monster',
    tags: ['made', 'terrifying', 'loud'],
    about: 'It doesn’t do doors. It does where doors used to be.',
    text: 'It deals double damage to objects and structures.',
  },
  {
    id: 'magic-resistance',
    name: 'Magic Resistance',
    tags: ['made', 'elsewhere'],
    about: 'Spells slide off it. Wizards hate that.',
    text: 'It has Advantage on saving throws against spells and other magical effects.',
  },
  {
    id: 'illumination',
    name: 'Illumination',
    tags: ['made', 'elsewhere', 'plant'],
    about: 'It glows. Lovely to read by. Hard to hide.',
    text: 'It sheds Bright Light in a 10-foot radius and Dim Light for an additional 10 feet.',
  },
  {
    id: 'prickly',
    name: 'Prickly',
    tags: ['plant', 'scaly', 'furry'],
    about: 'Go on, thump it. It’ll hurt you more.',
    text: 'A creature within 5 feet that hits it with a melee attack roll takes Piercing damage equal to the monster’s Proficiency Bonus.',
  },
  {
    id: 'regeneration',
    name: 'Regeneration',
    tags: ['plant', 'slimy', 'terrifying'],
    about: 'Chop a bit off. It’ll make another bit.',
    text: 'It regains Hit Points equal to its Proficiency Bonus at the start of each of its turns if it has at least 1 Hit Point.',
  },
  {
    id: 'aversion-to-fire',
    name: 'Aversion to Fire',
    tags: ['plant', 'furry', 'dead'],
    about: 'One spark, and it goes all to pieces. Be kind.',
    text: 'If it takes Fire damage, it has Disadvantage on attack rolls and ability checks until the end of its next turn.',
  },
  {
    id: 'undead-fortitude',
    name: 'Undead Fortitude',
    tags: ['dead', 'terrifying'],
    about: 'Knock it down. It gets up. Knock it down. It gets up.',
    text: 'If damage reduces it to 0 Hit Points, it makes a Constitution saving throw (DC 5 plus the damage taken) unless the damage is Radiant or from a Critical Hit. On a successful save, it drops to 1 Hit Point instead.',
  },
  {
    id: 'stench',
    name: 'Stench',
    tags: ['dead', 'slimy', 'silly'],
    about: 'You smell it on Monday. It arrives on Wednesday.',
    text: 'Constitution Saving Throw: DC, any creature that starts its turn in a 5-foot Emanation originating from it. Failure: The target has the Poisoned condition until the start of its next turn. Success: The target is immune to this Stench for 24 hours.',
  },
  {
    id: 'walks-through-walls',
    name: 'Walks Through Walls',
    tags: ['dead', 'elsewhere', 'sneaky'],
    about: 'It has never once knocked.',
    text: 'It can move through other creatures and objects as if they were Difficult Terrain. It can’t end its turn inside an object.',
  },
  {
    id: 'sunlight-sensitivity',
    name: 'Sunlight Sensitivity',
    tags: ['dead', 'sneaky', 'elsewhere'],
    about: 'Not a morning person. Not an afternoon person either.',
    text: 'While in sunlight, it has Disadvantage on ability checks and attack rolls.',
  },
  {
    id: 'too-many-eyes',
    name: 'Too Many Eyes',
    tags: ['elsewhere', 'terrifying'],
    about: 'You can’t creep up on it. It hasn’t got a behind.',
    text: 'It has Advantage on Wisdom (Perception) checks that rely on sight.',
  },
  {
    id: 'horrible-to-look-at',
    name: 'Horrible to Look At',
    tags: ['terrifying', 'dead', 'elsewhere'],
    about: 'It has a lovely nature. You won’t get that far.',
    text: 'Wisdom Saving Throw: DC, any creature that starts its turn within 10 feet of it and can see it. Failure: The target has the Frightened condition until the start of its next turn. Success: The target is immune to this trait for 24 hours.',
  },
  {
    id: 'bloodied-fury',
    name: 'Bloodied Fury',
    tags: ['furry', 'terrifying'],
    about: 'It was only cross before.',
    text: 'While Bloodied, it has Advantage on attack rolls.',
  },
  {
    id: 'swarm',
    name: 'Swarm',
    tags: ['feathered', 'furry', 'sneaky'],
    about: 'It isn’t one monster. It’s four hundred very small ones.',
    text: 'It can occupy another creature’s space and vice versa, and it can move through any opening large enough for a Tiny creature. It can’t regain Hit Points or gain Temporary Hit Points.',
  },
  {
    id: 'mimicry',
    name: 'Mimicry',
    tags: ['feathered', 'sneaky', 'loud', 'silly'],
    about: 'That isn’t your friend calling. Your friend is behind you.',
    text: 'It can mimic animal sounds and humanoid voices. A creature that hears the sounds can tell they are imitations only with a successful DC Wisdom (Insight) check.',
  },
  {
    id: 'light-as-a-feather',
    name: 'Light as a Feather',
    tags: ['feathered', 'elsewhere'],
    about: 'It fell off a tower once. It enjoyed it.',
    text: 'It takes no damage from a fall, and lands on its feet.',
  },
  {
    id: 'cant-whisper',
    name: 'Can’t Whisper',
    tags: ['loud', 'silly'],
    about: 'IT DOESN’T KNOW HOW.',
    text: 'It has Disadvantage on Dexterity (Stealth) checks, and anyone within 300 feet can hear where it is.',
  },
  {
    id: 'dreadful-singing',
    name: 'Dreadful Singing',
    tags: ['loud', 'feathered', 'silly'],
    about: 'Try to think of a spell. Go on. Try.',
    text: 'A creature within 30 feet that can hear it has Disadvantage on Constitution saving throws made to maintain Concentration.',
  },
  {
    id: 'will-stop-for-snacks',
    name: 'Will Stop for Snacks',
    tags: ['silly', 'furry'],
    about: 'It’s not a bad monster. It’s a hungry one.',
    text: 'The first time in a fight that a creature throws it something to eat, it can’t take actions on its next turn, as its mouth is full.',
  },
  {
    id: 'scared-of-something-small',
    name: 'Scared of Something Small',
    tags: ['silly', 'terrifying'],
    about: 'A mouse, a broom, a bath. You pick. Don’t laugh at it.',
    text: 'There is one small thing that it can’t bear, such as a mouse, a broom, or a bath. While it can see that thing, it has the Frightened condition.',
  },
];
