// Ready-made things for a monster to do on its turn. They are ideas, not rules: our own, or reworded from the monsters
// of SRD 5.2.1. The text says "it" for the monster, and follows what page.ts says of the attack. No number that
// depends on the danger is in a text: see `withDc` in page.ts for how a DC gets its own.

import type { Attack, DamageType, Part } from '../model';
import type { MonsterTag } from './tags';

export interface AttackIdea {
  id: string;
  name: string;
  tags: MonsterTag[];
  /** For the card. */
  about: string;
  text: string;
  /** Missing: whenever it likes. */
  often?: Part['often'];
  /** With the kind of hurt that is usual for it. */
  attack?: Attack;
}

const melee = (damageType: DamageType, change: Partial<Attack> = {}): Attack => ({
  kind: 'melee', damageType, share: 'usual', reach: 5, ...change,
});
const ranged = (damageType: DamageType, reach: number): Attack => ({ kind: 'ranged', damageType, share: 'usual', reach });
/** A whole turn's worth, for one that needs a moment. One that it can use whenever it likes is `small`. */
const area = (
  damageType: DamageType, shape: 'cone' | 'line' | 'around', feet: number, save: NonNullable<Attack['save']>,
  share: Attack['share'] = 'usual',
): Attack => ({ kind: 'area', damageType, share, area: { shape, feet }, save });

const NO_BIGGER = 'If the target is a creature no bigger than it is,';

export const ATTACK_IDEAS: AttackIdea[] = [
  {
    id: 'bite',
    name: 'Bite',
    tags: ['furry', 'scaly', 'dead', 'terrifying'],
    about: 'The classic. Teeth first, questions later.',
    text: '',
    attack: melee('Piercing'),
  },
  {
    id: 'claws',
    name: 'Claws',
    tags: ['furry', 'scaly', 'feathered', 'terrifying'],
    about: 'Swipe. Swipe. There goes the good curtain.',
    text: '',
    attack: melee('Slashing'),
  },
  {
    id: 'slam',
    name: 'Slam',
    tags: ['made', 'slimy', 'dead', 'plant'],
    about: 'It hits you with all of itself.',
    text: '',
    attack: melee('Bludgeoning'),
  },
  {
    id: 'peck',
    name: 'Peck',
    tags: ['feathered', 'silly'],
    about: 'Peck, peck, peck. It’s after your buttons.',
    text: '',
    attack: melee('Piercing'),
  },
  {
    id: 'sting',
    name: 'Sting',
    tags: ['sneaky', 'scaly', 'elsewhere'],
    about: 'One jab, and you feel all green.',
    text: 'If the target is a creature, it has the Poisoned condition until the end of its next turn.',
    attack: melee('Poison'),
  },
  {
    id: 'spit',
    name: 'Spit',
    tags: ['slimy', 'scaly', 'silly'],
    about: 'Very rude, and it’s a very good shot.',
    text: '',
    attack: ranged('Acid', 30),
  },
  {
    id: 'breath',
    name: 'Breath',
    tags: ['scaly', 'elsewhere', 'terrifying'],
    about: 'It breathes in. That’s your moment to run.',
    text: '',
    often: 'recharge',
    attack: area('Fire', 'cone', 15, 'dex'),
  },
  {
    id: 'roar',
    name: 'Roar',
    tags: ['loud', 'terrifying', 'furry'],
    about: 'So loud that it hurts. Hats come off. So do knees, nearly.',
    text: 'On a failed save, the target also has the Frightened condition until the end of its next turn.',
    often: 'recharge',
    attack: area('Thunder', 'around', 15, 'con'),
  },
  {
    id: 'grab',
    name: 'Grab',
    tags: ['slimy', 'plant', 'made'],
    about: 'Got you. No, you can’t have you back.',
    text: `${NO_BIGGER} the target has the Grappled condition (escape DC).`,
    attack: melee('Bludgeoning'),
  },
  {
    id: 'swallow',
    name: 'Swallow',
    tags: ['slimy', 'scaly', 'terrifying', 'silly'],
    about: 'Gulp. It’s dark in here, and somebody left a boot.',
    text: 'If the target is a creature smaller than it is, it swallows the target. It can have only one creature swallowed at a time. While swallowed, a creature has the Blinded and Restrained conditions, and has Total Cover against attacks and other effects from outside. The next time the monster takes damage, or when it dies, the creature is spat out and has the Prone condition.',
    often: 'recharge',
    attack: melee('Acid'),
  },
  {
    id: 'swoop',
    name: 'Swoop',
    tags: ['feathered', 'sneaky'],
    about: 'Down it comes. Up it goes. Was that your hat?',
    text: 'It then flies up to half its Fly Speed without provoking Opportunity Attacks.',
    attack: melee('Slashing'),
  },
  {
    id: 'feather-darts',
    name: 'Feather Darts',
    tags: ['feathered', 'sneaky'],
    about: 'It throws its own feathers. They grow back. Mostly.',
    text: '',
    attack: ranged('Piercing', 60),
  },
  {
    id: 'big-flap',
    name: 'Big Flap',
    tags: ['feathered'],
    about: 'One flap, and everybody is sitting down.',
    text: 'On a failed save, a target no bigger than it is also has the Prone condition.',
    attack: area('Bludgeoning', 'around', 10, 'str', 'small'),
  },
  {
    id: 'tail-whip',
    name: 'Tail Whip',
    tags: ['scaly', 'furry', 'sneaky'],
    about: 'You were watching the end with the teeth.',
    text: `${NO_BIGGER} the target has the Prone condition.`,
    attack: melee('Bludgeoning', { reach: 10 }),
  },
  {
    id: 'pounce',
    name: 'Pounce',
    tags: ['furry', 'sneaky'],
    about: 'First it’s over there. Then it’s sitting on you.',
    text: 'If the target is a creature no bigger than it is, and it moved 20+ feet straight toward the target immediately before the hit, the target has the Prone condition.',
    attack: melee('Slashing'),
  },
  {
    id: 'big-lick',
    name: 'Big Lick',
    tags: ['furry', 'slimy', 'silly'],
    about: 'Right up the face. You can’t see a thing.',
    text: 'Dexterity Saving Throw: DC, one creature within 5 feet of it. Failure: The target has the Blinded condition until the end of its next turn.',
  },
  {
    id: 'splash',
    name: 'Splash',
    tags: ['slimy', 'silly'],
    about: 'You’re wet now. That’s it. That’s the whole attack.',
    text: 'The target is wet.',
    attack: melee('Cold', { share: 'small' }),
  },
  {
    id: 'slime-wave',
    name: 'Slime Wave',
    tags: ['slimy', 'terrifying'],
    about: 'A great wave of goo. It gets into your socks and stays there.',
    text: '',
    often: 'recharge',
    attack: area('Acid', 'line', 30, 'dex'),
  },
  {
    id: 'sticky-shot',
    name: 'Sticky Shot',
    tags: ['slimy', 'plant', 'sneaky'],
    about: 'Splat. Now you live here.',
    text: 'Dexterity Saving Throw: DC, one creature it can see within 60 feet. Failure: The target has the Restrained condition until the end of its next turn.',
    often: 'recharge',
  },
  {
    id: 'throw-a-bit',
    name: 'Throw a Bit of Itself',
    tags: ['dead', 'made', 'silly'],
    about: 'Usually the left arm. It’s got another.',
    text: '',
    attack: ranged('Bludgeoning', 60),
  },
  {
    id: 'big-stomp',
    name: 'Big Stomp',
    tags: ['made', 'loud', 'terrifying'],
    about: 'The floor jumps. So do you.',
    text: 'On a failed save, the target also has the Prone condition.',
    often: 'recharge',
    attack: area('Bludgeoning', 'around', 10, 'dex'),
  },
  {
    id: 'ding-dong',
    name: 'Ding Dong',
    tags: ['made', 'loud', 'silly'],
    about: 'It’s hollow, it’s huge, and it has just hit itself on purpose.',
    text: '',
    attack: area('Thunder', 'around', 10, 'con', 'small'),
  },
  {
    id: 'springy-fist',
    name: 'Springy Fist',
    tags: ['made', 'silly', 'sneaky'],
    about: 'Boing. It’s all in the spring.',
    text: `${NO_BIGGER} the target is pushed up to 10 feet straight away from it.`,
    attack: melee('Bludgeoning', { reach: 10 }),
  },
  {
    id: 'vine-whip',
    name: 'Vine Whip',
    tags: ['plant', 'sneaky'],
    about: 'You thought you were too far away. So did the last one.',
    text: `${NO_BIGGER} it pulls the target up to 10 feet straight toward itself.`,
    attack: melee('Slashing', { reach: 15 }),
  },
  {
    id: 'thorn-shower',
    name: 'Thorn Shower',
    tags: ['plant', 'terrifying'],
    about: 'Prickles for everyone. Nobody asked.',
    text: '',
    attack: area('Piercing', 'cone', 15, 'dex', 'small'),
  },
  {
    id: 'sneezy-pollen',
    name: 'Sneezy Pollen',
    tags: ['plant', 'silly'],
    about: 'Atchoo. Bless you. Atchoo. Bless you. Atchoo.',
    text: 'Constitution Saving Throw: DC, each creature in a 15-foot Cone. Failure: The target can’t stop sneezing, and has the Poisoned condition until the end of its next turn.',
    often: 'recharge',
  },
  {
    id: 'cold-fingers',
    name: 'Cold Fingers',
    tags: ['dead', 'sneaky'],
    about: 'Like shaking hands with a cellar.',
    text: '',
    attack: melee('Necrotic'),
  },
  {
    id: 'wail',
    name: 'Wail',
    tags: ['dead', 'loud', 'terrifying'],
    about: 'It isn’t even sad. That’s just how it says hello.',
    text: 'On a failed save, the target also has the Frightened condition until the end of its next turn.',
    often: 'recharge',
    attack: area('Psychic', 'around', 20, 'wis'),
  },
  {
    id: 'the-stare',
    name: 'The Stare',
    tags: ['dead', 'elsewhere', 'terrifying'],
    about: 'It doesn’t blink. You have to. It knows.',
    text: 'Wisdom Saving Throw: DC, one creature within 60 feet that it can see. Failure: The target has the Frightened condition until the end of its next turn.',
  },
  {
    id: 'zap',
    name: 'Zap',
    tags: ['elsewhere', 'made'],
    about: 'It points. You tingle. Then you really tingle.',
    text: '',
    attack: ranged('Lightning', 60),
  },
  {
    id: 'nasty-thought',
    name: 'Nasty Thought',
    tags: ['elsewhere', 'sneaky'],
    about: 'It thinks at you. You wish it hadn’t.',
    text: '',
    attack: ranged('Psychic', 60),
  },
  {
    id: 'pop-out-pop-in',
    name: 'Pop Out, Pop In',
    tags: ['elsewhere', 'sneaky'],
    about: 'Now it’s there. Now it isn’t. Now it’s behind you.',
    text: 'It teleports up to 30 feet to an unoccupied space it can see.',
  },
  {
    id: 'vanish',
    name: 'Vanish',
    tags: ['sneaky', 'dead'],
    about: 'You looked away. That was the mistake.',
    text: 'It takes the Hide action.',
  },
  {
    id: 'pick-a-pocket',
    name: 'Pick a Pocket',
    tags: ['sneaky', 'silly', 'furry'],
    about: 'Was that your lunch? It was.',
    text: 'Dexterity Saving Throw: DC, one creature within 5 feet of it. Failure: It takes one small thing that the target is carrying, but not anything that the target is holding.',
  },
  {
    id: 'dreadful-joke',
    name: 'Dreadful Joke',
    tags: ['silly', 'loud'],
    about: 'You’ll groan. You’ll fall over. It’ll tell you another.',
    text: 'Wisdom Saving Throw: DC, one creature within 30 feet that can hear it. Failure: The target laughs until the end of its next turn. Until then, it has the Prone and Incapacitated conditions.',
    often: 'recharge',
  },
  {
    id: 'huge-raspberry',
    name: 'Huge Raspberry',
    tags: ['silly', 'loud'],
    about: 'Thpppppppt. It’s mostly noise. The rest is spit.',
    text: '',
    attack: area('Thunder', 'cone', 15, 'con', 'small'),
  },
  {
    id: 'screech',
    name: 'Screech',
    tags: ['feathered', 'loud', 'terrifying'],
    about: 'Cover your ears. No, sooner than that.',
    text: 'On a failed save, the target also has the Deafened condition until the end of its next turn.',
    often: 'recharge',
    attack: area('Thunder', 'cone', 30, 'con'),
  },
];
