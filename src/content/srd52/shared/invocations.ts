import type { Choice, Effect, Option, SpellFilter } from '../../../rules/types';
import { originFeats } from './feats';

/** The invocations that others ask for. */
const NEEDED = {
  'pact-of-the-blade': 'Pact of the Blade',
  'pact-of-the-chain': 'Pact of the Chain',
  'pact-of-the-tome': 'Pact of the Tome',
  'thirsting-blade': 'Thirsting Blade',
};

interface Parts {
  /** The Warlock level it asks for. */
  level?: number;
  /** The invocation it asks for. */
  needs?: keyof typeof NEEDED;
  /** The cantrip it asks for, as printed. */
  cantrip?: string;
  effects?: Effect[];
  choices?: Choice[];
  repeat?: number;
}

function invocation(id: string, name: string, { cantrip, ...rest }: Parts, ...text: string[]): Option {
  const { level, needs } = rest;
  const asks = [
    ...(level === undefined ? [] : [`Level ${level}+ Warlock`]),
    ...(needs === undefined ? [] : [`${NEEDED[needs]} Invocation`]),
    ...(cantrip === undefined ? [] : [cantrip]),
  ];
  return { id, name, text: [...(asks.length > 0 ? [`Prerequisite: ${asks.join(', ')}`] : []), ...text].join('\n'), ...rest };
}

/** He can cast it without a slot, at will unless told otherwise, but doesn't have it prepared. */
const casts = (spell: string, note?: string): Effect[] => [{ kind: 'spells', spells: { 1: [spell] }, free: 'atWill', ...(note && { note }) }];

const ON_HIMSELF = 'Only on yourself.';

const DAMAGE = 'a Warlock Cantrip That Deals Damage';

/** The cantrips of every class that deal damage, as Pact of the Tome can make any of them a Warlock's. */
const damageCantrips = [
  'acid-splash', 'chill-touch', 'eldritch-blast', 'fire-bolt', 'poison-spray', 'produce-flame', 'ray-of-frost',
  'sacred-flame', 'shocking-grasp', 'sorcerous-burst', 'starry-wisp', 'true-strike', 'vicious-mockery',
];
/** Those of them with a saving throw instead of an attack roll. */
const WITH_A_SAVE = ['acid-splash', 'sacred-flame', 'vicious-mockery'];
/** Those with a range of Touch or Self. */
const SHORT = ['chill-touch', 'produce-flame', 'shocking-grasp', 'true-strike'];

/** Those on the Warlock's own list. */
const OF_THE_WARLOCK = ['chill-touch', 'eldritch-blast', 'poison-spray', 'true-strike'];

/** One that improves a cantrip he knows, and can be taken again for another. */
const forCantrip = (id: string, name: string, cantrips: string[], cantrip: string, text: string): Option =>
  invocation(
    id, name,
    {
      level: 2,
      cantrip,
      // As many as he can ever have: of the Warlock's own, and the three of Pact of the Tome.
      repeat: OF_THE_WARLOCK.filter((c) => cantrips.includes(c)).length + 3,
      choices: [
        {
          id: 'cantrip',
          label: `${name} cantrip`,
          count: { 1: 1 },
          kind: 'spell',
          options: [],
          spells: { lists: {}, also: cantrips, min: 0, max: 0, among: 'known' },
          note: 'Only cantrips from Pact Magic or Pact of the Tome count, not those of a species or a feat. Each time you take this invocation, it needs a different one.',
        },
      ],
    },
    text,
    'Repeatable. You can gain this invocation more than once. Each time you do so, choose a different eligible cantrip.',
  );

const LESSONS = 'Lessons of the First Ones';

/**
 * One for each Origin feat, so that it can be taken again for another. Each has the id of its feat, so that a
 * feat he has from elsewhere isn't offered again. Skilled has another, as that feat can be taken again.
 */
const lessons: Option[] = originFeats.map(({ id, name, text, effects, choices }) => {
  const lesson = invocation(
    id === 'skilled' ? 'lesson-skilled' : id,
    `${LESSONS}: ${name}`,
    { level: 2, ...(effects && { effects }), ...(choices && { choices }) },
    'You have received knowledge from an elder entity of the multiverse, allowing you to gain one Origin feat of your choice (see “Feats”).',
    'Repeatable. You can gain this invocation more than once. Each time you do so, choose a different Origin feat.',
    `${name}. ${text}`,
  );
  // A Human may be choosing for Skilled already.
  if (id === 'skilled') lesson.choices = lesson.choices!.map((c) => ({ ...c, label: `${c.label} (${LESSONS})` }));
  return lesson;
});

const EVERY_LIST = { 1: ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'] };

const fromTheTome = (id: string, label: string, count: number, filter: Omit<SpellFilter, 'lists'>, note: string): Choice => ({
  id, label: `Pact of the Tome ${label}`, count: { 1: count }, kind: 'spell', options: [], spells: { lists: EVERY_LIST, ...filter }, note,
});

/** The Eldritch Invocation options, in alphabetical order. */
export const invocations: Option[] = [
  forCantrip(
    'agonizing-blast', 'Agonizing Blast', damageCantrips, DAMAGE,
    'Choose one of your known Warlock cantrips that deals damage. You can add your Charisma modifier to that spell’s damage rolls.',
  ),
  invocation(
    'armor-of-shadows', 'Armor of Shadows', { effects: casts('mage-armor', ON_HIMSELF) },
    'You can cast Mage Armor on yourself without expending a spell slot.',
  ),
  invocation(
    'ascendant-step', 'Ascendant Step', { level: 5, effects: casts('levitate', ON_HIMSELF) },
    'You can cast Levitate on yourself without expending a spell slot.',
  ),
  invocation(
    'devils-sight', 'Devil’s Sight', { level: 2 },
    'You can see normally in Dim Light and Darkness—both magical and nonmagical—within 120 feet of yourself.',
  ),
  invocation(
    'devouring-blade', 'Devouring Blade', { level: 12, needs: 'thirsting-blade' },
    'The Extra Attack of your Thirsting Blade invocation confers two extra attacks rather than one.',
  ),
  invocation(
    'eldritch-mind', 'Eldritch Mind', {},
    'You have Advantage on Constitution saving throws that you make to maintain Concentration.',
  ),
  invocation(
    'eldritch-smite', 'Eldritch Smite', { level: 5, needs: 'pact-of-the-blade' },
    'Once per turn when you hit a creature with your pact weapon, you can expend a Pact Magic spell slot to deal an extra 1d8 Force damage to the target, plus another 1d8 per level of the spell slot, and you can give the target the Prone condition if it is Huge or smaller.',
  ),
  forCantrip(
    'eldritch-spear', 'Eldritch Spear', damageCantrips.filter((c) => !SHORT.includes(c)), DAMAGE,
    'Choose one of your known Warlock cantrips that deals damage and has a range of 10+ feet. When you cast that spell, its range increases by a number of feet equal to 30 times your Warlock level.',
  ),
  invocation(
    'fiendish-vigor', 'Fiendish Vigor', { level: 2, effects: casts('false-life', ON_HIMSELF) },
    'You can cast False Life on yourself without expending a spell slot. When you cast the spell with this feature, you don’t roll the die for the Temporary Hit Points; you automatically get the highest number on the die.',
  ),
  invocation(
    'gaze-of-two-minds', 'Gaze of Two Minds', { level: 5 },
    'You can use a Bonus Action to touch a willing creature and perceive through its senses until the end of your next turn. As long as the creature is on the same plane of existence as you, you can take a Bonus Action on subsequent turns to maintain this connection, extending the duration until the end of your next turn. The connection ends if you don’t maintain it in this way.',
    'While perceiving through the other creature’s senses, you benefit from any special senses possessed by that creature, and you can cast spells as if you were in your space or the other creature’s space if the two of you are within 60 feet of each other.',
  ),
  invocation(
    'gift-of-the-depths', 'Gift of the Depths',
    {
      level: 5,
      effects: [{ kind: 'spells', spells: { 1: ['water-breathing'] }, free: { uses: 1, shortRest: 0, longRest: 'all' }, onlyFree: true }],
    },
    'You can breathe underwater, and you gain a Swim Speed equal to your Speed.',
    'You can also cast Water Breathing once without expending a spell slot. You regain the ability to cast it in this way again when you finish a Long Rest.',
  ),
  invocation(
    'gift-of-the-protectors', 'Gift of the Protectors', { level: 9, needs: 'pact-of-the-tome' },
    'A new page appears in your Book of Shadows when you conjure it. With your permission, a creature can take an action to write its name on that page, which can contain a number of names equal to your Charisma modifier (minimum of one name).',
    'When any creature whose name is on the page is reduced to 0 Hit Points but not killed outright, the creature magically drops to 1 Hit Point instead. Once this magic is triggered, no creature can benefit from it until you finish a Long Rest.',
    'As a Magic action, you can erase a name on the page by touching it.',
  ),
  invocation(
    'investment-of-the-chain-master', 'Investment of the Chain Master', { level: 5, needs: 'pact-of-the-chain' },
    'When you cast Find Familiar, you infuse the summoned familiar with a measure of your eldritch power, granting the creature the following benefits.',
    'Aerial or Aquatic. The familiar gains either a Fly Speed or a Swim Speed (your choice) of 40 feet.',
    'Quick Attack. As a Bonus Action, you can command the familiar to take the Attack action.',
    'Necrotic or Radiant Damage. Whenever the familiar deals Bludgeoning, Piercing, or Slashing damage, you can make it deal Necrotic or Radiant damage instead.',
    'Your Save DC. If the familiar forces a creature to make a saving throw, it uses your spell save DC.',
    'Resistance. When the familiar takes damage, you can take a Reaction to grant it Resistance against that damage.',
  ),
  ...lessons,
  invocation(
    'lifedrinker', 'Lifedrinker', { level: 9, needs: 'pact-of-the-blade' },
    'Once per turn when you hit a creature with your pact weapon, you can deal an extra 1d6 Necrotic, Psychic, or Radiant damage (your choice) to the creature, and you can expend one of your Hit Point Dice to roll it and regain a number of Hit Points equal to the roll plus your Constitution modifier (minimum of 1 Hit Point).',
  ),
  invocation(
    'mask-of-many-faces', 'Mask of Many Faces', { level: 2, effects: casts('disguise-self') },
    'You can cast Disguise Self without expending a spell slot.',
  ),
  invocation(
    'master-of-myriad-forms', 'Master of Myriad Forms', { level: 5, effects: casts('alter-self') },
    'You can cast Alter Self without expending a spell slot.',
  ),
  invocation(
    'misty-visions', 'Misty Visions', { level: 2, effects: casts('silent-image') },
    'You can cast Silent Image without expending a spell slot.',
  ),
  invocation(
    'one-with-shadows', 'One with Shadows', { level: 5, effects: casts('invisibility', 'Only on yourself, in Dim Light or Darkness.') },
    'While you’re in an area of Dim Light or Darkness, you can cast Invisibility on yourself without expending a spell slot.',
  ),
  invocation(
    'otherworldly-leap', 'Otherworldly Leap', { level: 2, effects: casts('jump', ON_HIMSELF) },
    'You can cast Jump on yourself without expending a spell slot.',
  ),
  invocation(
    'pact-of-the-blade', 'Pact of the Blade', {},
    'As a Bonus Action, you can conjure a pact weapon in your hand—a Simple or Martial Melee weapon of your choice with which you bond—or create a bond with a magic weapon you touch; you can’t bond with a magic weapon if someone else is attuned to it or another Warlock is bonded with it. Until the bond ends, you have proficiency with the weapon, and you can use it as a Spellcasting Focus.',
    'Whenever you attack with the bonded weapon, you can use your Charisma modifier for the attack and damage rolls instead of using Strength or Dexterity; and you can cause the weapon to deal Necrotic, Psychic, or Radiant damage or its normal damage type.',
    'Your bond with the weapon ends if you use this feature’s Bonus Action again, if the weapon is more than 5 feet away from you for 1 minute or more, or if you die. A conjured weapon disappears when the bond ends.',
  ),
  invocation(
    'pact-of-the-chain', 'Pact of the Chain',
    // He learns it, and can then cast it at will.
    { effects: [{ kind: 'spells', spells: { 1: ['find-familiar'] } }, ...casts('find-familiar')] },
    'You learn the Find Familiar spell and can cast it as a Magic action without expending a spell slot.',
    'When you cast the spell, you choose one of the normal forms for your familiar or one of the following special forms: Imp, Pseudodragon, Quasit, Skeleton, Sphinx of Wonder, Sprite, or Venomous Snake (see “Monsters” for the familiar’s stat block).',
    'Additionally, when you take the Attack action, you can forgo one of your own attacks to allow your familiar to make one attack of its own with its Reaction.',
  ),
  invocation(
    'pact-of-the-tome', 'Pact of the Tome',
    {
      choices: [
        fromTheTome('cantrips', 'cantrips', 3, { min: 0, max: 0 }, 'You can choose again after each Short or Long Rest, when you conjure the book.'),
        fromTheTome(
          'rituals', 'rituals', 2, { min: 1, max: 1, ritual: true },
          'A Ritual needs no spell slot if you take 10 minutes longer to cast it. You can choose again after each Short or Long Rest, when you conjure the book.',
        ),
      ],
    },
    'Stitching together strands of shadow, you conjure forth a book in your hand at the end of a Short or Long Rest. This Book of Shadows (you determine its appearance) contains eldritch magic that only you can access, granting you the benefits below. The book disappears if you conjure another book with this feature or if you die.',
    'Cantrips and Rituals. When the book appears, choose three cantrips, and choose two level 1 spells that have the Ritual tag. The spells can be from any class’s spell list, and they must be spells you don’t already have prepared. While the book is on your person, you have the chosen spells prepared, and they function as Warlock spells for you.',
    'Spellcasting Focus. You can use the book as a Spellcasting Focus.',
  ),
  forCantrip(
    'repelling-blast', 'Repelling Blast', damageCantrips.filter((c) => !WITH_A_SAVE.includes(c)), `${DAMAGE} via an Attack Roll`,
    'Choose one of your known Warlock cantrips that requires an attack roll. When you hit a Large or smaller creature with that cantrip, you can push the creature up to 10 feet straight away from you.',
  ),
  invocation(
    'thirsting-blade', 'Thirsting Blade', { level: 5, needs: 'pact-of-the-blade' },
    'You gain the Extra Attack feature for your pact weapon only. With that feature, you can attack twice with the weapon instead of once when you take the Attack action on your turn.',
  ),
  invocation(
    'visions-of-distant-realms', 'Visions of Distant Realms', { level: 9, effects: casts('arcane-eye') },
    'You can cast Arcane Eye without expending a spell slot.',
  ),
  invocation(
    'whispers-of-the-grave', 'Whispers of the Grave', { level: 7, effects: casts('speak-with-dead') },
    'You can cast Speak with Dead without expending a spell slot.',
  ),
  invocation(
    'witch-sight', 'Witch Sight', { level: 15 },
    'You have Truesight with a range of 30 feet.',
  ),
];
