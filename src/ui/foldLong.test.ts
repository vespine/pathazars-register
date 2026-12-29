// What is in view of an option before he opens the rest: it has to say what the option does.
import { describe, expect, test } from 'vitest';
import { builtIn } from '../content';
import { byId } from '../content/testHelpers';
import type { Choice, Option } from '../rules/types';
import { foldLong } from './foldLong';

const items = [...builtIn.species, ...builtIn.classes, ...builtIn.subclasses, ...builtIn.backgrounds];
const everyChoice: [string, Choice][] = [];
const add = (where: string, choices: Choice[] = []) => {
  for (const c of choices) {
    everyChoice.push([`${where}/${c.id}`, c]);
    for (const o of c.options) add(`${where}/${o.id}`, o.choices);
  }
};
for (const i of items) add(i.id, [...i.choices, ...i.features.flatMap((f) => f.choices ?? [])]);

const optionsOf = (key: string) => everyChoice.find(([k]) => k === key)![1].options;
const inView = (options: Option[]) =>
  Object.fromEntries(foldLong(options).filter((f) => f.rest).map(({ option: { name, text } }) => [name, text!.split('\n')]));

test('no two options in one picker show the same, unless they are the same', () => {
  let folded = 0;
  for (const [key, { options }] of everyChoice) {
    const shown = new Map<string, Option>();
    for (const { option, rest } of foldLong(options)) {
      if (rest) folded++;
      if (!option.text) continue;
      const whole = byId(options, option.id);
      const twin = shown.get(option.text);
      // A Human's three Magic Initiates are word for word the same but for the name.
      if (twin && (option.text !== twin.text || rest)) expect(whole.text, `${key}: ${whole.name}`).toBe(twin.text);
      shown.set(option.text, whole);
    }
  }
  expect(folded).toBeGreaterThan(50);
});

test('nothing of a text is left out', () => {
  const words = (text: string) => text.split(/\s+/).join(' ');
  for (const [key, { options }] of everyChoice) {
    for (const { option, rest } of foldLong(options)) {
      const { text = '' } = byId(options, option.id);
      if (rest === undefined) expect(option.text ?? '', key).toBe(text);
      else if (rest !== text) expect(words(`${option.text} ${rest}`), `${key}: ${option.name}`).toBe(words(text));
      // Every line of what is in view is the SRD's, in its order.
      let from = 0;
      for (const line of (option.text ?? '').split('\n')) {
        const at = text.indexOf(line, from);
        expect(at, `${key}: ${option.name}: ${line}`).toBeGreaterThanOrEqual(from);
        from = at + line.length;
      }
    }
  }
});

test('one that he changed the words of shows what is still as printed', () => {
  const options = optionsOf('fighter/epic-boon').map((o) => ({ ...o, text: o.text!.replace('you can hit instead', 'you hit after all') }));
  expect(inView(options)['Boon of Combat Prowess']).toEqual([
    'Ability Score Increase. Increase one ability score of your choice by 1, to a maximum of 30.',
  ]);
});

describe('what is in view, checked by hand,', () => {
  const level = (n: number, more = '') => `Prerequisite: Level ${n}+ Warlock${more}`;

  test('of the invocations', () => {
    expect(inView(optionsOf('warlock/eldritch-invocations'))).toEqual({
      'Agonizing Blast': [
        level(2, ', a Warlock Cantrip That Deals Damage'),
        'Choose one of your known Warlock cantrips that deals damage. You can add your Charisma modifier to that spell’s damage rolls.',
      ],
      'Eldritch Spear': [
        level(2, ', a Warlock Cantrip That Deals Damage'),
        'Choose one of your known Warlock cantrips that deals damage and has a range of 10+ feet. When you cast that spell, its range increases by a number of feet equal to 30 times your Warlock level.',
      ],
      'Repelling Blast': [
        level(2, ', a Warlock Cantrip That Deals Damage via an Attack Roll'),
        'Choose one of your known Warlock cantrips that requires an attack roll. When you hit a Large or smaller creature with that cantrip, you can push the creature up to 10 feet straight away from you.',
      ],
      'Fiendish Vigor': [level(2), 'You can cast False Life on yourself without expending a spell slot.'],
      'Gaze of Two Minds': [
        level(5), 'You can use a Bonus Action to touch a willing creature and perceive through its senses until the end of your next turn.',
      ],
      'Gift of the Depths': [
        level(5), 'You can breathe underwater, and you gain a Swim Speed equal to your Speed.',
        'You can also cast Water Breathing once without expending a spell slot.',
      ],
      'Gift of the Protectors': [
        level(9, ', Pact of the Tome Invocation'), 'A new page appears in your Book of Shadows when you conjure it.',
        'When any creature whose name is on the page is reduced to 0 Hit Points but not killed outright, the creature magically drops to 1 Hit Point instead.',
      ],
      'Investment of the Chain Master': [
        level(5, ', Pact of the Chain Invocation'),
        'When you cast Find Familiar, you infuse the summoned familiar with a measure of your eldritch power, granting the creature the following benefits.',
        'Aerial or Aquatic. The familiar gains either a Fly Speed or a Swim Speed (your choice) of 40 feet.',
        'Quick Attack. As a Bonus Action, you can command the familiar to take the Attack action.',
      ],
      'Lessons of the First Ones: Alert': [
        level(2), 'Initiative Proficiency. When you roll Initiative, you can add your Proficiency Bonus to the roll.',
        'Initiative Swap. Immediately after you roll Initiative, you can swap your Initiative with the Initiative of one willing ally in the same combat.',
      ],
      ...Object.fromEntries(['Cleric', 'Druid', 'Wizard'].map((list) => [`Lessons of the First Ones: Magic Initiate (${list})`, [
        level(2), `Magic Initiate (${list}). You gain the following benefits.`,
        'Two Cantrips. You learn two cantrips of your choice from the Cleric, Druid, or Wizard spell list.',
        'Level 1 Spell. Choose a level 1 spell from the same list you selected for this feat’s cantrips.',
      ]])),
      'Lessons of the First Ones: Savage Attacker': [
        level(2), 'Once per turn when you hit a target with a weapon, you can roll the weapon’s damage dice twice and use either roll against the target.',
      ],
      'Lessons of the First Ones: Skilled': [level(2), 'You gain proficiency in any combination of three skills or tools of your choice.'],
      'Pact of the Blade': [
        'As a Bonus Action, you can conjure a pact weapon in your hand—a Simple or Martial Melee weapon of your choice with which you bond—or create a bond with a magic weapon you touch; you can’t bond with a magic weapon if someone else is attuned to it or another Warlock is bonded with it.',
      ],
      'Pact of the Chain': ['You learn the Find Familiar spell and can cast it as a Magic action without expending a spell slot.'],
      'Pact of the Tome': [
        'Stitching together strands of shadow, you conjure forth a book in your hand at the end of a Short or Long Rest.',
        'Cantrips and Rituals. When the book appears, choose three cantrips, and choose two level 1 spells that have the Ritual tag.',
      ],
    });
    // Both of its sentences are needed, which is all of it.
    expect(foldLong(optionsOf('warlock/eldritch-invocations')).find((f) => f.option.id === 'thirsting-blade')!.rest).toBeUndefined();
  });

  test('of a Human’s feats', () => {
    const magic = [
      'Two Cantrips. You learn two cantrips of your choice from the Cleric, Druid, or Wizard spell list.',
      'Level 1 Spell. Choose a level 1 spell from the same list you selected for this feat’s cantrips.',
    ];
    expect(inView(optionsOf('human/versatile'))).toEqual({
      Alert: [
        'Initiative Proficiency. When you roll Initiative, you can add your Proficiency Bonus to the roll.',
        'Initiative Swap. Immediately after you roll Initiative, you can swap your Initiative with the Initiative of one willing ally in the same combat.',
      ],
      'Magic Initiate (Cleric)': magic, 'Magic Initiate (Druid)': magic, 'Magic Initiate (Wizard)': magic,
    });
  });

  test('of the Epic Boons', () => {
    const any = 'Ability Score Increase. Increase one ability score of your choice by 1, to a maximum of 30.';
    expect(inView(optionsOf('bard/epic-boon'))).toEqual({
      'Boon of Combat Prowess': [any, 'Peerless Aim. When you miss with an attack roll, you can hit instead.'],
      'Boon of Dimensional Travel': [
        any, 'Blink Steps. Immediately after you take the Attack action or the Magic action, you can teleport up to 30 feet to an unoccupied space you can see.',
      ],
      'Boon of Fate': [
        any, 'Improve Fate. When you or another creature within 60 feet of you succeeds on or fails a D20 Test, you can roll 2d4 and apply the total rolled as a bonus or penalty to the d20 roll.',
      ],
      'Boon of Irresistible Offense': [
        'Ability Score Increase. Increase your Strength or Dexterity score by 1, to a maximum of 30.',
        'Overcome Defenses. The Bludgeoning, Piercing, and Slashing damage you deal always ignores Resistance.',
        'Overwhelming Strike. When you roll a 20 on the d20 for an attack roll, you can deal extra damage to the target equal to the ability score increased by this feat.',
      ],
      'Boon of Spell Recall': [
        'Ability Score Increase. Increase your Intelligence, Wisdom, or Charisma score by 1, to a maximum of 30.',
        'Free Casting. Whenever you cast a spell with a level 1–4 spell slot, roll 1d4. If the number you roll is the same as the slot’s level, the slot isn’t expended.',
      ],
      'Boon of the Night Spirit': [
        any, 'Merge with Shadows. While within Dim Light or Darkness, you can give yourself the Invisible condition as a Bonus Action.',
        'Shadowy Form. While within Dim Light or Darkness, you have Resistance to all damage except Psychic and Radiant.',
      ],
    });
  });

  test('of the Metamagic options', () => {
    const shown = inView(optionsOf('sorcerer/metamagic'));
    expect(Object.keys(shown)).toEqual([
      'Careful Spell', 'Distant Spell', 'Empowered Spell', 'Extended Spell', 'Quickened Spell', 'Seeking Spell',
    ]);
    for (const [name, [cost, does]] of Object.entries(shown)) {
      expect(cost, name).toMatch(/^Cost: \d Sorcery Points?$/);
      expect(does!.length, name).toBeGreaterThan(100);
    }
  });
});
