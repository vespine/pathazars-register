import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../character/model';
import { buildLibrary, builtIn } from '../../content';
import { allTools } from '../../content/srd52/shared/tools';
import { derive } from '../../rules/derive';
import type { Feature, Species } from '../../rules/types';
import { newHomebrew, parseHomebrew, withItem } from '../model';
import { howOftenOf } from './howOften';
import { featureOf, ideaOf, IDEAS, ideasFor, isAsMade } from './ideas';
import { TAGS } from './tags';

const idea = (name: string) => IDEAS.find((i) => i.name === name)!;
const withTraits = (names: string[]) => {
  const h = newHomebrew('species');
  return withItem(h, { ...h.item, name: 'Turnipfolk', features: names.map((name) => featureOf(idea(name))) });
};

/** Every trait of the included species, as a card would name it. */
function included(): string[] {
  const owned = (owner: string, thing: string) => `${/^[AEIOU]/.test(owner) ? 'an' : 'a'} ${owner}’s ${thing}`;
  return builtIn.species.flatMap((s) => [
    owned(s.name, `Speed of ${s.speed}`),
    ...s.features.flatMap((f) => [
      owned(s.name, f.name),
      ...(f.choices ?? []).flatMap((c) => c.options).flatMap((o) => [
        // Such as "Frost’s Chill (Frost Giant)".
        owned(s.name, o.name.replace(/ \(.*\)$/, '')),
        // A lineage, by a spell it gives.
        ...builtIn.spells.filter((spell) => o.text?.includes(`the ${spell.name} spell`)).map((spell) => owned(o.name, spell.name)),
      ]),
    ]),
  ]);
}

describe('the ideas', () => {
  test('are 37, each with its own id and name', () => {
    expect(IDEAS).toHaveLength(37);
    expect(new Set(IDEAS.map((i) => i.id)).size).toBe(37);
    expect(new Set(IDEAS.map((i) => i.name)).size).toBe(37);
  });

  test('are like something that is really in an included species', () => {
    const known = included();
    for (const { like } of IDEAS) if (like !== undefined) expect(known).toContain(like);
  });

  test('are at least 5 for every tag, and each has a tag', () => {
    for (const { id } of TAGS) expect(IDEAS.filter((i) => i.tags.includes(id)).length, id).toBeGreaterThanOrEqual(5);
    for (const { name, tags } of IDEAS) expect(tags.length, name).toBeGreaterThan(0);
  });

  test('say their limit in the text exactly when they have one', () => {
    for (const { name, often, text } of IDEAS) {
      expect(/a number of times equal to your Proficiency Bonus/.test(text), name).toBe(often === 'few');
      expect(/Once you use this trait/.test(text), name).toBe(often === 'once');
    }
  });

  test('train only in skills and tools that exist', () => {
    const training = IDEAS.flatMap((i) => i.effects ?? []).flatMap((e) => (e.kind === 'training' ? [e.training] : []));
    expect(training).toHaveLength(6);
    for (const t of training) {
      for (const id of t.skills ?? []) expect(builtIn.skills.map((s) => s.id)).toContain(id);
      for (const name of t.tools ?? []) expect(allTools.map((o) => o.name)).toContain(name);
    }
  });
});

describe('as traits', () => {
  test('each is ordinary homebrew that saves as version 1', () => {
    const h = withTraits(IDEAS.map((i) => i.name));
    expect(h.schemaVersion).toBe(1);
    expect(parseHomebrew(h)).toEqual({ ok: true, value: h });
  });

  test('each has the idea’s words, level and limit', () => {
    for (const i of IDEAS) {
      const f = featureOf(i);
      expect(f).toMatchObject({ name: i.name, text: i.text, level: i.level ?? 1 });
      expect(howOftenOf(f.tracker)).toBe(i.often);
    }
    expect(featureOf(idea('Take Wing')).level).toBe(5);
  });

  test('two of the same share nothing', () => {
    const [a, b] = [featureOf(idea('Hard Shell')), featureOf(idea('Hard Shell'))];
    expect(a.id).not.toBe(b.id);
    expect(a.effects![0]).not.toBe(b.effects![0]);
    expect(a.effects![0]).not.toBe(idea('Hard Shell').effects![0]);
  });

  test('is known by its name, whatever else he changes', () => {
    for (const i of IDEAS) expect(ideaOf(featureOf(i))).toBe(i);
    expect(ideaOf({ id: 'x', name: 'Claws', level: 3, text: 'Mine.' })).toBe(idea('Claws'));
    expect(ideaOf({ ...featureOf(idea('Claws')), name: 'Turnip Claws' })).toBeUndefined();
    expect(ideaOf({ id: 'x', name: '', level: 1, text: '' })).toBeUndefined();
  });

  test('what Mighty Breath does is Fire damage, or what he picks, and nothing is left for him to write', () => {
    const breath = idea('Mighty Breath');
    expect(featureOf(breath).text).toContain('takes 1d10 Fire damage.');
    expect(featureOf(breath, 'Cold').text).toBe(breath.text.replace('Fire damage', 'Cold damage'));
    expect(breath.text).not.toContain('Write what kind');
    expect(IDEAS.filter((i) => i.pick).map((i) => i.name)).toEqual(['Mighty Breath']);
    expect(breath.pick!.map((k) => k.name)[0]).toBe('Fire');
    // The rest of the text says nothing of fire.
    expect(featureOf(breath, 'Cold').text).not.toContain('Fire');
  });

  test('is known to be as it was made, whatever was picked, until he changes anything', () => {
    for (const i of IDEAS) expect(isAsMade(featureOf(i), i), i.name).toBe(true);
    const breath = idea('Mighty Breath');
    expect(isAsMade(featureOf(breath, 'Acid'), breath)).toBe(true);
    const shell = featureOf(idea('Hard Shell'));
    const face = featureOf(idea('Fearsome Face'));
    const changed = [
      [{ ...shell, text: 'Mine.' }, idea('Hard Shell')],
      [{ ...shell, level: 3 }, idea('Hard Shell')],
      [{ ...shell, effects: [] }, idea('Hard Shell')],
      [{ ...shell, effects: [{ kind: 'unarmoredAc', base: 14, abilities: ['dex'], shield: true }] }, idea('Hard Shell')],
      [{ ...face, tracker: { ...face.tracker!, max: 3 } }, idea('Fearsome Face')],
      [{ ...face, tracker: undefined }, idea('Fearsome Face')],
      [{ ...face, choices: [] }, idea('Fearsome Face')],
    ] as const;
    for (const [f, i] of changed) expect(isAsMade(f as Feature, i), JSON.stringify(f)).toBe(false);
  });

  test('count on the sheet', () => {
    const h = withTraits(['Hard Shell', 'Tough as Old Boots', 'Long Legs', 'Creepy', 'Fearsome Face', 'Mighty Breath']);
    const blank = newCharacter();
    const character = { ...blank, speciesId: h.id, level: 5, baseScores: { ...blank.baseScores, dex: 14 } };
    const sheet = derive(character, buildLibrary([h]));
    expect(sheet).toMatchObject({ speed: (h.item as Species).speed + 5, ac: 15 });
    const limits = sheet.features.flatMap((f) => (f.tracker ? [[f.feature.tracker!.name, f.tracker.max]] : []));
    expect(limits).toEqual([['Fearsome Face', 3], ['Mighty Breath', 3]]);
  });
});

describe('ideasFor', () => {
  test('puts those that share the most tags first, otherwise in their usual order', () => {
    const { fitting, others } = ideasFor(['spooky', 'sneaky']);
    expect(fitting.map((i) => i.name)).toEqual([
      'Night Eyes', 'Vanish',
      'Fearsome Face', 'Creepy', 'Perfectly Still', 'No Need to Breathe', 'Never Say Die', 'Climber', 'Claws',
      'Slip Through', 'Light Feet', 'Mighty Breath',
    ]);
    expect(others).toEqual(IDEAS.filter((i) => !fitting.includes(i)));
  });

  test('without tags, has none that fit and all the others', () => {
    expect(ideasFor([])).toEqual({ fitting: [], others: IDEAS });
  });
});
