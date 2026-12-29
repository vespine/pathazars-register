// What the content tests share for looking things up in an item.
import { expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { derive, type Sheet } from '../rules/derive';
import type { Choice, ClassDef, ContentItem, Subclass } from '../rules/types';
import { builtIn } from './index';

export const feature = (item: ContentItem, id: string) => item.features.find((f) => f.id === id)!;
export const choicesOf = (item: ContentItem): Choice[] => [
  ...item.choices,
  ...item.features.flatMap((f) => f.choices ?? []),
];
export const choice = (item: ContentItem, id: string) => choicesOf(item).find((c) => c.id === id)!;
export const names = (c: Choice) => c.options.map((o) => o.name);

/** A value at each level, from 1 to 20, that changes it, as [level, value]. */
export const steps = <T>(at: (level: number) => T) =>
  Array.from({ length: 20 }, (_, i) => [i + 1, at(i + 1)] as const).filter(([l, v]) => l === 1 || v !== at(l - 1));

/** Finds by id, so that a test does not depend on where an item is listed. */
export const byId = <T extends { id: string }>(items: T[], id: string): T => items.find((i) => i.id === id)!;

/**
 * A row of a caster's features table, as printed: its features, what its own column says, its Cantrips (null
 * for a class without them), its Prepared Spells, and its slots of spell levels 1, 2 and up.
 */
export type CasterRow<T> = [features: string[], own: T, cantrips: number | null, prepared: number, slots: number[]];

/** Tests each of the 20 rows. `own` reads the class's own column off the sheet. */
export function testCasterTable<T>(cls: ClassDef, own: (sheet: Sheet) => T, table: CasterRow<T>[]) {
  test('has a features table of 20 rows', () => expect(table).toHaveLength(20));

  test.each(table.map((row, i) => [i + 1, ...row] as const))(
    'has row %i of the features table', (level, features, ownValue, cantrips, prepared, slots) => {
      const sheet = derive({ ...newCharacter(), level, classId: cls.id, baseScores: cls.suggestedScores! }, builtIn);
      const count = (id: string) => sheet.choices.find((a) => a.key === `${cls.id}:${id}`)?.count ?? null;
      expect(cls.features.filter((f) => f.level === level).map((f) => f.name)).toEqual(features);
      expect(own(sheet)).toEqual(ownValue);
      expect([count('cantrips'), count('prepared')]).toEqual([cantrips, prepared]);
      expect(sheet.castings.map((c) => c.slots.map((s) => [s.level, s.max]))).toEqual([slots.map((max, i) => [i + 1, max]).filter(([, max]) => max! > 0)]);
    },
  );
}

/**
 * Tests that a subclass gives exactly the spells of its table, always prepared, at each of the 20 levels.
 * Every subclass with such a table needs this. `picks` are any that the spells depend on.
 */
export function testGivenSpells(subclass: Subclass, table: Record<number, string[]>, picks: Character['choices'] = {}) {
  test('always has exactly the spells of its table', () => {
    const cls = byId(builtIn.classes, subclass.classId);
    const choices = { [`${cls.id}:subclass`]: [subclass.id], ...picks };
    for (let level = 1; level <= 20; level++) {
      const { spells } = derive({ ...newCharacter(), level, classId: cls.id, choices }, builtIn);
      const given = spells.filter((s) => s.key.startsWith(`${subclass.id}:`));
      const expected = Object.entries(table).flatMap(([from, ids]) => (Number(from) <= level ? ids : []));
      expect(given.map((s) => s.spell.id).sort(), `level ${level}`).toEqual(expected.sort());
      expect(given.filter((s) => !s.always), `level ${level}: not always prepared`).toEqual([]);
    }
  });
}
