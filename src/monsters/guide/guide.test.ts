// What the monster guide knows: its ideas, tags, pitches, cards and closing remarks.
import { describe, expect, test } from 'vitest';
import { clatterjaw, misterLid, soggyBottom } from '../../test/monsters';
import { atDanger } from '../byDanger';
import { CREATURE_TYPES, DAMAGE_TYPES, DANGERS, newMonster, parseMonster, SIZES, type Attack, type Monster, type Part } from '../model';
import { numbersOf } from '../numbers';
import { forTheDungeonMaster, statPart } from '../page';
import { ATTACK_IDEAS } from './attacks';
import { DAMAGE_CARDS, DANGER_CARDS, SIZE_CARDS, typeCardsFor } from './cards';
import { lookOverMonster } from './lookOver';
import { beginningsFor, beginWith, goodOften, NEW_OWN_PART, partFromDraft, questionsFor } from './ownPart';
import { asKind, attackFor, ideaCalled, isAsMade, ownPart, partFromAttack, partFromTrait, withOften } from './parts';
import { isOwnPitch, PITCHES, pitchesFor } from './pitches';
import { MONSTER_TAGS, monsterTagsIn, type MonsterTag } from './tags';
import { TRAIT_IDEAS } from './traits';
import { MONSTER_WORDS, monsterWordsIn } from './words';

const attackIdea = (name: string) => ATTACK_IDEAS.find((i) => i.name === name)!;
const traitIdea = (name: string) => TRAIT_IDEAS.find((i) => i.name === name)!;
const blank = (change: Partial<Monster> = {}): Monster => ({ ...newMonster(), name: 'Clatterjaw', ...change });
const ALL_IDEAS = [...ATTACK_IDEAS, ...TRAIT_IDEAS];

describe('the words to tap', () => {
  test.each<[string, MonsterTag[]]>([
    ['Soggy Bottom, a harmless puddle', ['slimy', 'silly']],
    ['Clatterjaw, a skeleton crocodile', ['scaly', 'dead']],
    ['Mister Lid, a chest', ['made']],
    ['SCREAMING cabbages', ['plant', 'loud']],
    ['a chestnut and a catalogue', []],
    ['', []],
  ])('%j taps %j', (words, tags) => expect(monsterTagsIn(words)).toEqual(tags));

  test('tap Feathered for any plain bird, one or many', () => {
    const birds = 'duck goose geese hen swan owl crow robin sparrow turkey rooster cockerel peacock flamingo puffin seagull falcon emu stork heron pelican chick magpie dove';
    for (const bird of birds.split(' ')) {
      expect(monsterTagsIn(`a ${bird} in a hat`), bird).toContain('feathered');
      expect(monsterTagsIn(`Two ${bird}s`), bird).toContain('feathered');
    }
  });

  test.each<[MonsterTag, string]>([
    ['furry', 'hamster hedgehog pony ponies deer gorilla werewolf mammoth'], ['scaly', 'cobra gecko wyvern hydra tyrannosaurus'],
    ['slimy', 'jellyfish leech sludge gloop squelchy'], ['made', 'cupboard book bucket gargoyle cardboard sword'],
    ['plant', 'nettle ivy branch tomato seaweed berries'], ['dead', 'wraith phantom lich coffin'],
    ['elsewhere', 'ufo comet unicorn wizard frost'], ['sneaky', 'spider burglar assassin camouflage creeping'],
    ['loud', 'banshee bark buzzing explosion snoring'], ['silly', 'clown trousers noodle pants'],
    ['terrifying', 'spider werewolf creepy ghastly spooky'],
  ])('tap %s for %s', (tag, words) => {
    for (const word of words.split(' ')) expect(monsterTagsIn(word), word).toContain(tag);
  });

  test('come from the name of each, but for the one that is a phrase', () => {
    for (const { id, name } of MONSTER_TAGS) if (id !== 'elsewhere') expect(monsterTagsIn(name)).toContain(id);
    expect(MONSTER_TAGS).toHaveLength(12);
  });
});

describe('the ideas', () => {
  test('are enough for every tag, each with its own id and name', () => {
    expect(ATTACK_IDEAS.length).toBeGreaterThanOrEqual(35);
    expect(TRAIT_IDEAS.length).toBeGreaterThanOrEqual(30);
    for (const { id } of MONSTER_TAGS) {
      expect(ATTACK_IDEAS.filter((i) => i.tags.includes(id)).length, `attacks: ${id}`).toBeGreaterThanOrEqual(4);
      expect(TRAIT_IDEAS.filter((i) => i.tags.includes(id)).length, `traits: ${id}`).toBeGreaterThanOrEqual(4);
      expect(PITCHES.filter((p) => p.tags.includes(id)).length, `pitches: ${id}`).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(ALL_IDEAS.map((i) => i.id)).size).toBe(ALL_IDEAS.length);
    expect(new Set(ALL_IDEAS.map((i) => i.name)).size).toBe(ALL_IDEAS.length);
  });

  test('that fill an area do a whole turn’s damage only if they need a moment', () => {
    const areas = ATTACK_IDEAS.filter((i) => i.attack?.kind === 'area');
    expect(areas.length).toBeGreaterThan(5);
    for (const { name, often, attack } of areas) expect(attack!.share, name).toBe(often ? 'usual' : 'small');
  });

  test('leave nothing of an attack to be assumed', () => {
    for (const { name, attack } of ATTACK_IDEAS) {
      if (!attack) continue;
      if (attack.kind === 'area') expect([attack.area, attack.save], name).not.toContain(undefined);
      else expect(attack.reach, name).toBeGreaterThan(0);
    }
  });

  test('have no number in them that should come from the danger', () => {
    for (const { name, text } of ALL_IDEAS) {
      // Undead Fortitude's is the rules' own, and the same at every danger.
      const rest = text.replace('DC 5 plus the damage taken', '');
      expect(rest, name).not.toMatch(/\bDC \d|\d+ ?\(|\d*d\d|\+\d(?!\d)|\d+ (?:\w+ )?damage/);
      // Every DC is one that the page can fill in.
      const dcs = rest.match(/\bDC\b/g)?.length ?? 0;
      expect(rest.match(/\b(?:escape|Saving Throw:|successful) DC\b/g)?.length ?? 0, name).toBe(dcs);
    }
  });

  test('that hurt nobody by themselves say what happens', () => {
    for (const { name, text, attack } of ATTACK_IDEAS) if (!attack) expect(text, name).not.toBe('');
    for (const { name, about } of ALL_IDEAS) expect(about.length, name).toBeLessThan(90);
  });

  test('name the terms of the rules as the SRD does', () => {
    // Each was looked up in SRD 5.2.1. Anything else with a capital in mid-sentence is a mistake.
    const TERMS = [
      'Advantage', 'Disadvantage', 'Opportunity Attacks?', 'Speed', 'Fly Speed', 'Total Cover', 'Difficult Terrain', 'Bright Light', 'Dim Light',
      'Hit Points?', 'Temporary Hit Points', 'Proficiency Bonus', 'Critical Hit', 'Bloodied', 'Emanation', 'Cone', 'Line', 'Tiny', 'Hide',
      'Concentration', 'Failure', 'Success', 'DC', 'Radiant', 'Piercing', 'Fire', 'Perception', 'Insight', 'Investigation', 'Stealth',
      '(?:Dexterity|Constitution|Wisdom|Strength|Intelligence|Charisma)(?: Saving Throw)?', 'Stench',
      'Grappled', 'Blinded', 'Restrained', 'Prone', 'Frightened', 'Poisoned', 'Deafened', 'Incapacitated',
    ];
    const known = new RegExp(`^(?:${TERMS.join('|')})$`);
    for (const { name, text } of ALL_IDEAS) {
      const inside = text.replace(/(^|[.:] )[A-Z][a-z’]*(?= (?!Saving))/g, '$1');
      for (const [term] of inside.matchAll(/[A-Z][A-Za-z]*(?: [A-Z][A-Za-z]*)*/g)) {
        expect(known.test(term) || term.split(' ').every((w) => known.test(w)), `${name}: ${term}`).toBe(true);
      }
      expect(text, name).not.toMatch(/armour|colour|\byou\b|\byour\b/i);
    }
  });

  test('keep clear of the words that are private', () => {
    const words = JSON.stringify([ALL_IDEAS, PITCHES, DANGER_CARDS, SIZE_CARDS, typeCardsFor([]), DAMAGE_CARDS]);
    expect(words).not.toMatch(/\bduck|\bgoose|\bgeese|quack|honk/i);
  });
});

describe.each(DANGERS)('at danger %s', (danger) => {
  test('every idea makes a part that saves, and a page with nothing missing', () => {
    const actions = ATTACK_IDEAS.flatMap((i) => (i.attack ? DAMAGE_TYPES : [undefined]).map((t) => partFromAttack(i, t)));
    for (let from = 0; from < actions.length; from += 40) {
      const m = blank({ danger, actions: actions.slice(from, from + 40), traits: TRAIT_IDEAS.map(partFromTrait) });
      expect(parseMonster(m)).toEqual(m);
      const { sections } = forTheDungeonMaster(m);
      const words = JSON.stringify(sections);
      expect(words).not.toMatch(/undefined|null|NaN/);
      // Every DC has its number.
      expect(words).not.toMatch(/\bDC(?! \d)/);
      expect(words).toContain(`escape DC ${atDanger(danger).dc[1]})`);
    }
  });
});

describe('a DC in the words', () => {
  const says = (text: string, change: Partial<Monster> = {}) =>
    forTheDungeonMaster(blank({ actions: [{ id: 'a', name: 'A', text }], ...change })).sections[0]!.parts.at(-1)!.text;
  test('follows the danger, where it is left off', () => {
    const roots = 'Strength Saving Throw: DC, one creature. It is held (escape DC).';
    expect(says(roots, { danger: '1/4' })).toBe('Strength Saving Throw: DC 10, one creature. It is held (escape DC 10).');
    expect(says(roots, { danger: '13' })).toBe('Strength Saving Throw: DC 18, one creature. It is held (escape DC 18).');
  });
  test('stays as he wrote it, where he wrote one', () => {
    for (const his of ['Saving Throw: DC 25, all.', '(escape DC 3)', 'It hates DC.', 'A DC motor.']) {
      expect(says(his, { danger: '30' })).toBe(his);
    }
  });
});

describe('parts', () => {
  test('from an idea have ids of their own and share nothing with it', () => {
    const [a, b] = [partFromAttack(attackIdea('Breath'), 'Cold'), partFromAttack(attackIdea('Breath'), 'Cold')];
    expect(a.id).not.toBe(b.id);
    expect(a.attack).toMatchObject({ damageType: 'Cold', share: 'usual', area: { shape: 'cone', feet: 15 }, save: 'dex' });
    a.attack!.area!.feet = 90;
    expect(b.attack!.area!.feet).toBe(15);
    expect(attackIdea('Breath').attack!.area!.feet).toBe(15);
    expect(attackIdea('Breath').attack!.damageType).toBe('Fire');
  });

  test('are known by their name, and are as made until he changes more than the hurt and how often', () => {
    for (const i of ATTACK_IDEAS) {
      const made = partFromAttack(i);
      expect(ideaCalled(ATTACK_IDEAS, made.name)).toBe(i);
      expect(isAsMade(made, partFromAttack(i)), i.name).toBe(true);
    }
    const breath = attackIdea('Breath');
    const made = partFromAttack(breath, 'Acid');
    expect(isAsMade(withOften(made, undefined), partFromAttack(breath))).toBe(true);
    for (const changed of [
      { ...made, text: 'Mine.' },
      { ...made, attack: { ...made.attack!, own: { dice: '1d4' } } },
      { ...made, attack: { ...made.attack!, share: 'big' as const } },
      { ...made, attack: { ...made.attack!, area: { shape: 'cone' as const, feet: 30 } } },
      { ...made, attack: undefined },
    ]) expect(isAsMade(changed as Part, partFromAttack(breath))).toBe(false);
  });

  test('a new "how often" takes what an area does with it, but not what he has set himself', () => {
    const breath = partFromAttack(attackIdea('Breath'));
    const always = withOften(breath, undefined);
    expect(always.often).toBeUndefined();
    expect('often' in always).toBe(false);
    expect(always.attack!.share).toBe('small');
    expect(withOften(always, 'once').attack!.share).toBe('usual');
    const his = { ...breath, attack: { ...breath.attack!, share: 'big' as const } };
    expect(withOften(his, undefined).attack!.share).toBe('big');
    // One target at a time is the same whenever it is done.
    const bite = partFromAttack(attackIdea('Bite'));
    expect(withOften(bite, 'once').attack!.share).toBe('usual');
    expect(withOften(bite, 'once').often).toBe('once');
  });

  test('of his own have every detail of an attack', () => {
    for (const way of ['close', 'far', 'around'] as const) {
      const part = ownPart({ name: 'Mine', text: 'It is mine.', way, damageType: 'Thunder', often: undefined });
      const m = blank({ actions: [part] });
      expect(parseMonster(m)).toEqual(m);
      expect(part.attack).toEqual(attackFor(way, 'Thunder', undefined));
    }
    expect(attackFor('close', 'Fire', undefined)).toEqual({ kind: 'melee', damageType: 'Fire', share: 'usual', reach: 5 });
    expect(attackFor('far', 'Fire', undefined)).toEqual({ kind: 'ranged', damageType: 'Fire', share: 'usual', reach: 60 });
    expect(attackFor('around', 'Fire', undefined)).toEqual({ kind: 'area', damageType: 'Fire', share: 'small', area: { shape: 'around', feet: 10 }, save: 'dex' });
    expect(attackFor('around', 'Fire', 'recharge').share).toBe('usual');
    const quiet = ownPart({ name: '', text: 'It hums.', often: 'once' });
    expect(quiet).toEqual({ id: quiet.id, name: '', text: 'It hums.', often: 'once' });
  });
});

describe('an attack for others', () => {
  const his: Attack = { kind: 'melee', damageType: 'Fire', share: 'big', reach: 15, own: { toHit: 9, dice: '1d4' } };
  test('gets what it lacks, and keeps what he set, there and back', () => {
    const area = asKind(his, 'area');
    expect(area).toEqual({ ...his, kind: 'area', area: { shape: 'around', feet: 10 }, save: 'dex' });
    expect(asKind({ ...area, save: 'wis' }, 'melee')).toEqual({ ...area, kind: 'melee', save: 'wis' });
    expect(asKind(his, 'ranged').reach).toBe(15);
  });
  test('trades the usual reach for the usual range, and back', () => {
    const near = attackFor('close', 'Fire', undefined);
    expect(asKind(near, 'ranged')).toEqual(attackFor('far', 'Fire', undefined));
    expect(asKind(asKind(near, 'ranged'), 'melee')).toEqual(near);
  });
});

describe('an idea of his own', () => {
  test('asks about hurt only where there is some', () => {
    expect(questionsFor('action', { ...NEW_OWN_PART, does: 'hurt' })).toEqual(['does', 'words', 'way', 'hurt', 'often']);
    expect(questionsFor('action', { ...NEW_OWN_PART, does: 'move' })).toEqual(['does', 'words', 'often']);
    expect(questionsFor('trait', NEW_OWN_PART)).toEqual(['words', 'often']);
    // Nor is there any if he changed his mind about what it is for.
    expect(partFromDraft('action', { ...NEW_OWN_PART, does: 'move', way: 'around', damageType: 'Fire' })).not.toHaveProperty('attack');
    expect(goodOften('action', { ...NEW_OWN_PART, does: 'hurt', way: 'around' })).toBe('recharge');
  });
  test('begins as he taps, and what he wrote after that stays', () => {
    for (const does of ['hurt', 'stop', 'move', 'other'] as const) {
      for (const b of beginningsFor('action', { ...NEW_OWN_PART, does })) {
        expect(beginWith('It can fall over.', b)).toBe(b === 'It ' ? 'It fall over.' : `${b}fall over.`);
        expect(beginWith('My own.', b)).toBe(`${b}My own.`);
        const words = says(`${b}falls over.`);
        expect(words).not.toMatch(/\bDC(?! \d)/);
      }
    }
  });
  const says = (text: string) => forTheDungeonMaster(blank({ actions: [{ id: 'a', name: 'A', text }] })).sections[0]!.parts.at(-1)!.text;
});

describe('the danger changes after he has set and written things (Review Focus 2)', () => {
  const his: Part = { id: 'his', name: 'Lid Snap', text: 'DC 12, or lose a sleeve.', attack: { kind: 'melee', damageType: 'Piercing', share: 'usual', reach: 5, own: { toHit: 9, dice: '3d4 + 1' } } };
  const made = partFromAttack(attackIdea('Bite'), 'Cold');
  const before = misterLid({ danger: '1', own: { armorClass: 17, scores: { cha: 3 } }, actions: [his, made] });
  const block = (m: Monster) => forTheDungeonMaster(m);
  const says = (m: Monster, name: string) => JSON.stringify(block(m).sections.at(-1)!.parts.find((p) => p.name === name));

  test.each(DANGERS)('to %s: what he set stays, and what the app filled in follows', (danger) => {
    const after = { ...before, danger };
    expect(block(after).armorClass).toBe('17');
    expect(block(after).scores[5]).toMatchObject({ name: 'Cha', score: 3 });
    expect(says(after, 'Lid Snap')).toBe(says(before, 'Lid Snap'));
    expect(says(after, 'Lid Snap')).toContain('8 (3d4 + 1) Piercing damage');
    const bite = says(after, 'Bite');
    expect(bite).toContain(`Hit`);
    expect(bite).toContain(`+${atDanger(danger).toHit[1]},`);
    expect(bite).toMatch(new RegExp(`"${atDanger(danger).damage[1]}\\b[^"]* Cold damage`));
    expect(after.actions).toBe(before.actions);
  });
});

describe('the cards', () => {
  test('have every size, danger, type and kind of hurt once, each with a word about it', () => {
    expect(SIZE_CARDS.map((c) => c.value)).toEqual([...SIZES]);
    expect(DAMAGE_CARDS.map((c) => c.value)).toEqual([...DAMAGE_TYPES]);
    expect(DANGER_CARDS.flatMap((c) => c.dangers)).toEqual([...DANGERS]);
    for (const tags of [[], ['dead'], ['scaly', 'elsewhere']] as MonsterTag[][]) {
      const { first, more } = typeCardsFor(tags);
      expect([...first, ...more].map((c) => c.value).sort()).toEqual([...CREATURE_TYPES].sort());
    }
    for (const c of [...SIZE_CARDS, ...DAMAGE_CARDS, ...DANGER_CARDS, ...typeCardsFor([]).first]) expect(c.about).not.toBe('');
    expect(DAMAGE_CARDS.find((c) => c.value === 'Thunder')!.about).toBe('A noise so loud that it hurts.');
  });

  test('give each danger in words, with the rules’ number', () => {
    expect(DANGER_CARDS.map((c) => `${c.name} (${c.badge})`)).toEqual([
      'Harmless, probably (CR 0)', 'A nuisance (CR 1/8 to 1/2)', 'Trouble for beginners (CR 1 to 2)', 'Trouble for anybody (CR 3 to 4)',
      'Bring everyone you know (CR 5 to 10)', 'They will write songs about it (CR 11 to 16)', 'Run (CR 17 or more)',
    ]);
  });

  test('put the types that suit his words first', () => {
    expect(typeCardsFor(['dead']).first[0]!.value).toBe('Undead');
    expect(typeCardsFor(['slimy']).first[0]!.value).toBe('Ooze');
    expect(typeCardsFor(['made']).first[0]!.value).toBe('Construct');
    expect(typeCardsFor(['plant']).first[0]!.value).toBe('Plant');
  });
});

describe('the pitches', () => {
  test('are about 40, each once, and those that fit come first', () => {
    expect(PITCHES.length).toBeGreaterThanOrEqual(38);
    expect(new Set(PITCHES.map((p) => p.text)).size).toBe(PITCHES.length);
    const forLid = pitchesFor(['made']);
    expect(forLid).toHaveLength(PITCHES.length);
    expect(forLid.slice(0, 3).every((p) => p.tags.includes('made'))).toBe(true);
    expect(pitchesFor([]).slice(0, 6).every((p) => p.tags.length === 0)).toBe(true);
  });
  test('are told from his own words', () => {
    expect([isOwnPitch(''), isOwnPitch('  '), isOwnPitch(PITCHES[0]!.text), isOwnPitch(`${PITCHES[0]!.text} Mine.`)]).toEqual([false, false, false, true]);
  });
});

test('every rules word of the ideas that has a meaning here is found, and each is in some idea', () => {
  const numbers = numbersOf(blank());
  const pageOf = (idea: Part) => JSON.stringify(statPart(idea, 'action', numbers).rule.map((r) => `${r.label}: ${r.text}`)) + idea.text;
  for (const { word, means } of MONSTER_WORDS) {
    expect(means, word).toMatch(/^[^!?]+\.$/);
    expect(ALL_IDEAS.some((i) => monsterWordsIn(pageOf(i)).some((w) => w.word === word)), word).toBe(true);
  }
  const conditions = ['Grappled', 'Blinded', 'Restrained', 'Prone', 'Frightened', 'Poisoned', 'Deafened', 'Incapacitated'];
  for (const word of conditions) expect(monsterWordsIn(`the ${word} condition`).map((w) => w.word)).toEqual([word]);
  expect(monsterWordsIn('It hides.')).toEqual([]);
});

describe('the closing remarks', () => {
  const about = (m: Monster, id: string) => lookOverMonster(m).filter((r) => r.id === id);
  const attack = (change: Partial<Attack> = {}): Attack => ({ kind: 'melee', damageType: 'Fire', share: 'usual', reach: 5, ...change });
  const acts = (n: number): Part[] => Array.from({ length: n }, (_, i) => ({ id: `a${i}`, name: `Act ${i}`, text: 'It does it.' }));

  test('say how much it does', () => {
    expect(about(blank(), 'actions')).toMatchObject([{ step: 3, fine: false }]);
    for (const n of [1, 2, 4]) expect(about(blank({ actions: acts(n) }), 'actions')).toMatchObject([{ step: 3, fine: true }]);
    expect(about(blank({ actions: acts(5) }), 'actions')).toMatchObject([{ step: 3, fine: false }]);
    expect(about(blank({ bonusActions: acts(1) }), 'actions')).toMatchObject([{ fine: true }]);
  });

  test('compare each hit with the table, at every danger', () => {
    for (const danger of DANGERS) {
      const hits = (a: Attack, change: Partial<Monster> = {}, often?: Part['often']) =>
        about(blank({ danger, actions: [{ id: 'b', name: 'Bite', text: '', attack: a, ...(often && { often }) }], ...change }), 'hit');
      expect(hits(attack())).toMatchObject([{ step: 3, fine: true, text: expect.stringMatching(/about as hard as most/) }]);
      expect(hits(attack({ own: { dice: '20d20' } }))).toMatchObject([
        { fine: false, text: 'Its Bite hits harder than most at this danger. I’d charge extra.' },
      ]);
      expect(hits(attack({ kind: 'area', share: 'usual' }), {}, 'recharge')).toMatchObject([{ fine: true }]);
      expect(hits(attack({ kind: 'area', share: 'small' }))).toMatchObject([{ fine: true }]);
    }
    const five = (a: Attack) => about(blank({ danger: '5', actions: [{ id: 'b', name: 'Bite', text: '', attack: a }] }), 'hit')[0]!.text;
    expect(five(attack({ share: 'big' }))).toMatch(/harder than most/);
    expect(five(attack({ share: 'small' }))).toMatch(/softer than most/);
    // A whole turn's worth, every turn, to everybody.
    expect(five(attack({ kind: 'area' }))).toMatch(/harder than most/);
  });

  test('compare Armor Class and Hit Points with the table', () => {
    for (const danger of DANGERS) {
      expect(about(blank({ danger }), 'armor')).toMatchObject([{ step: 2, fine: true }]);
      expect(about(blank({ danger }), 'hitPoints')).toMatchObject([{ step: 2, fine: true }]);
      const more = blank({ danger, nudges: { tough: 1, hits: 0, armor: 1 } });
      expect(about(more, 'armor')[0]!.text, danger).toMatch(/more than most/);
      expect(about(more, 'hitPoints')[0]!.text, danger).toMatch(/more than most/);
      const less = blank({ danger, own: { armorClass: 1, hitPoints: '0' } });
      expect(about(less, 'armor')[0]!.text).toMatch(/less than most/);
      expect(about(less, 'hitPoints')[0]!.text).toMatch(/less than most/);
    }
  });

  test('ask what it can’t stand, and for one big thing when it is dangerous', () => {
    expect(about(blank(), 'hates')).toMatchObject([{ step: 4, fine: false, text: expect.stringContaining('Everybody has something') }]);
    expect(about(clatterjaw(), 'hates')).toMatchObject([{ step: 4, fine: true }]);
    expect(about(blank({ danger: '4' }), 'moment')).toEqual([]);
    expect(about(blank({ danger: '5' }), 'moment')).toMatchObject([{ step: 3, fine: false }]);
    expect(about(clatterjaw(), 'moment')).toEqual([]);
  });

  test('ask for names, and have a step each and no two ids the same that say the same', () => {
    expect(about(blank({ name: ' ' }), 'nameless')).toMatchObject([{ step: 1, fine: false }]);
    expect(about(blank({ actions: [{ id: 'x', name: '', text: '' }], traits: [{ id: 'y', name: ' ', text: '' }] }), 'namelessPart')).toMatchObject([{ step: 3 }, { step: 4 }]);
    for (const m of [soggyBottom(), clatterjaw(), misterLid()]) {
      const remarks = lookOverMonster(m);
      expect(new Set(remarks.map((r) => r.text)).size).toBe(remarks.length);
      for (const r of remarks) expect(r.step).toBeGreaterThan(0);
      // A comparison, and never a rule.
      expect(remarks.map((r) => r.text).join(' ')).not.toMatch(/\bmust\b|\bshould\b|too (?:strong|weak|much)|not allowed/);
    }
  });
});
