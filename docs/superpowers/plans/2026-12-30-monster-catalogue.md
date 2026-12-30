# Phineas's Monster Catalogue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone with only an idea for a creature makes a monster that a Dungeon Master can use tonight, and has a catalogue page to show for it.

**Architecture:** A monster is its own kind of record, kept in the `meta` store under `monster:<id>`, as pictures are, so the database stays at version 2. Its screens open through `RecordRoute`. The danger gives the numbers from a table made once from the SRD; everything shown is worked out from the record by pure functions, with one for each side of the page, so that the side for everyone never holds the secret.

**Tech Stack:** As before: TypeScript, Preact, Vite, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-30-monster-catalogue-design.md`

## Global Constraints

- Everything in the spec's "Constraints".
- The database stays at version 2, and `Character`, `Homebrew` and `Picture` stay as they are.
- A backup with monsters in it has `version: 4`, which an older app refuses with its message to update. Without any, a backup is byte for byte as now.
- Test monsters are `Soggy Bottom` (a harmless puddle), `Clatterjaw` (a skeleton crocodile) and `Mister Lid` (a chest that isn't). None of the family's own monsters goes in the repo, their names and kinds included.
- At 360, 800 and 1280 wide: nothing scrolls sideways, everything to tap is at least 44 px, text contrast is at least 4.5 to 1, and all of it works by keyboard.
- `playwright test --trace off`. Never "playwright install".

## Review Focus

1. The secret: not in the text, the accessible names, the print or the page's HTML of the side for everyone or of the catalogue, also straight after switching sides or a reload. (Task 2)
2. He changes the danger after he has set numbers or written actions of his own: what he set stays, what the app filled in follows. (Tasks 1 and 3)
3. An almost empty monster, and one with 8 traits and 10 long actions: the page reads well, and prints without losing anything. (Task 2)
4. Storage full, an unreadable monster, a delete halfway, two windows: nothing else is lost, as with characters. (Task 1)
5. Damaged and hostile files: numbers of a million, a danger of 99, HTML in the name, a picture without its monster. All or nothing. (Task 1)

## File structure

| File | Holds |
|---|---|
| `src/monsters/model.ts` | `Monster`, its limits and `parseMonster` |
| `src/monsters/byDanger.ts` | The table, and the danger words |
| `src/monsters/numbers.ts` | Numbers from the danger, nudges and his own settings; dice for an average |
| `src/monsters/page.ts` | What each side of the page says |
| `src/monsters/guide/*.ts` | Words to tap, ideas for attacks and traits, pitches, closing remarks |
| `src/ui/monsters/*.tsx` | `CatalogueScreen`, `MonsterPage`, `MonsterForm`, `PrintMonster`, `MonsterShadow` |
| `src/ui/monsters/guide/*.tsx` | The six steps |
| `src/styles/catalogue.css` | Its own look |
| `scripts/monster-table.py` | How the table was made from the PDF, for the record |

---

### Task 1: The monster, its numbers, and keeping it

**Files:** Create `model.ts`, `byDanger.ts`, `numbers.ts`, `scripts/monster-table.py` and tests. Modify `db.ts`, `backup.ts`, `postCopy.ts`, `ImportDialog.tsx`, `backupReminder.ts`, `unsaved.ts` and their tests.

**Interfaces - Produces:**

```ts
export type Danger = '0' | '1/8' | '1/4' | '1/2' | '1' | /* … */ '30';
export type Nudge = -1 | 0 | 1;
export interface Attack {
  kind: 'melee' | 'ranged' | 'area';       // an area asks for a saving throw instead of an attack roll
  damageType: DamageType;
  share: 'small' | 'usual' | 'big';        // of the damage that is usual at this danger
  /** Set by himself in the whole form, in place of what the danger gives. */
  own?: { toHit?: number; dc?: number; dice?: string };
  reach?: number; area?: { shape: 'cone' | 'line' | 'around'; feet: number }; save?: Ability;
}
export interface Part {
  id: string; name: string; text: string;
  often?: 'recharge' | 'once' | 'three';   // Recharge 5–6, 1/Day, 3/Day. Missing: whenever it likes
  attack?: Attack;
}
export interface Monster {
  schemaVersion: 1; id: string; createdAt: string; updatedAt: string;
  name: string; look: string; pitch: string;
  secret: { truth: string; tell: string; wants: string };
  size: Size; type: CreatureType; danger: Danger;
  nudges: { tough: Nudge; hits: Nudge; armor: Nudge };
  own: { armorClass?: number; hitPoints?: string; scores?: Partial<Record<Ability, number>>; attacks?: number };
  speeds: { walk: number; fly?: number; swim?: number; climb?: number; burrow?: number };
  shrugsOff: { resists: DamageType[]; immune: DamageType[]; hates: DamageType[]; conditions: string[] };
  skills: string[]; senses: string; languages: string;
  traits: Part[]; actions: Part[]; bonusActions: Part[]; reactions: Part[];
}
export function newMonster(): Monster;                 // Medium Beast, danger '1/4', Speed 30
export function parseMonster(raw: unknown): Monster | 'invalid' | 'newer';
export function numbersOf(m: Monster): {
  armorClass: number; hitPoints: { average: number; dice: string }; proficiencyBonus: number; xp: number;
  scores: Record<Ability, number>; initiative: number; passivePerception: number;
  toHit: number; dc: number; attacks: number; damage(a: Attack): { average: number; dice: string };
};
// db.ts: readMonsters(), and saveAll, remove and loadAll as for characters
```

- The table is made by the script from SRD 5.2.1, pages 258 to 364: for each rating the lowest, middle and highest Armor Class, Hit Points, bonus to hit, save DC, damage of a usual hit and number of attacks. All 330 are read, and the report lists by hand ten of them against the PDF, from every part of the range.
- Ability scores start from the type's middle values, with the attacking one raised so that its modifier and the Proficiency Bonus give the bonus to hit.
- Averages are rounded down, as the rules do: 2d6 + 2 is 9. Dice for an average use the size of die that suits its share, and are never more than 20.
- Pictures use the same `Picture`, dialog and `picture:` key with the monster's id. The home page's booth shows only characters.
- A restore treats monsters as it does characters: clashes, "Keep both", pictures.

- [ ] **Step 1: Failing tests.** Limits, damage and unknown fields; each danger gives numbers between the table's lowest and highest, also with every nudge; what he set stays when the danger changes; dice give their average; everything in the Review Focus's lines 4 and 5; an update from the live version changes nothing stored.
- [ ] **Step 2:** The table, checked. Build it. Unit tests, build, commit.

### Task 2: The door, the catalogue and the page

**Files:** Create the screens but for the guide and form, `catalogue.css`, `e2e/monsters.spec.ts`. Modify `useRoute.ts` (`#/monsters`, `#/m/<id>`), `App.tsx`, `RollScreen.tsx`, `Poster.tsx` and `PosterMenu.tsx` where they can be shared, `home.css`.

**Interfaces - Consumes:** Task 1. **Produces:**

```ts
/** Neither the secret nor any number can get in: the type has no place for them. */
export function forEveryone(m: Monster): { name: string; kind: string; look: string; pitch: string };
export function forTheDungeonMaster(m: Monster): StatBlock;   // as SRD 5.2.1 lays one out, in its words
```

- The words of an attack are the rules': "*Melee Attack Roll:* +4, reach 5 ft. *Hit:* 5 (1d6 + 2) Piercing damage." and "*Constitution Saving Throw:* DC 12, each creature in a 15-foot Cone. *Failure:* 14 (4d6) Thunder damage. *Success:* Half damage."
- The side for the Dungeon Master is rendered only while it is chosen, and never remembered.
- Print: the poster on one A4 page; the other side on as many as it needs, no part split where it can be helped. Test with the four sets of wide fonts, as for characters.
- `src/art/phineas.webp` (1200 by 750) goes across the top as the booth does, by the same rules for its size, its place kept while it loads, and offline. What changes with a new drawing (file, size, words read out) is in one small file, `src/ui/monsters/office.ts`, and in the README beside the booth's. Nothing is pinned over it.
- About eight shadows of our own by type, in the style of those for classes, in the catalogue's colours.
- With no monsters: "Nothing in stock. Phineas blames the weather."

- [ ] **Step 1: Failing tests:** the Review Focus's lines 1 and 3; the menu; focus; unreadable monsters; the door on the home page at three widths, in the first two screens of a phone with one character.
- [ ] **Step 2:** Build it. Look at it with none, one, seven and forty monsters, at three widths, and at every print.
- [ ] **Step 3:** Unit tests, build, browser tests, commit.

### Task 3: Phineas has a few questions

**Files:** Create `src/monsters/guide/`, `src/ui/monsters/guide/`, `MonsterForm.tsx` and tests, `e2e/monsterGuide.spec.ts`. Modify `tags.ts` only through `tagger`, `HowOftenField.tsx` and `Cards.tsx` if they need words of their own, `hints.ts` (hints for the form), `DESIGN.md` (sections 3, 9 and 12, and "Not in version 1"), `README.md`.

**Interfaces - Consumes:** Tasks 1 and 2, `tagger`, `Cards`, `PickCards`, `useOneTap`, `PictureDialog`. **Produces:**

```ts
export type MonsterTag = 'furry' | 'feathered' | 'scaly' | 'slimy' | 'made' | 'plant' | 'dead' | 'elsewhere'
  | 'sneaky' | 'loud' | 'silly' | 'terrifying';
export interface AttackIdea { id: string; name: string; tags: MonsterTag[]; about: string; text: string; often?: Part['often']; attack?: Attack }
export const ATTACK_IDEAS: AttackIdea[];               // about 35; at least 4 for each tag
export const TRAIT_IDEAS: { id: string; name: string; tags: MonsterTag[]; about: string; text: string }[]; // about 30
export const PITCHES: { tags: MonsterTag[]; text: string }[];                                              // about 40
export function lookOverMonster(m: Monster): { id: string; text: string; step: number; fine: boolean }[];
```

- An idea's text says "it", and takes numbers from the danger wherever it needs any, so none is written in the text.
- Phineas speaks in the headings, the pitches and the remarks, and nowhere that explains a rule. He is relaxed, a little shady, and never unkind about what the child has made.
- Remarks: actions (none, 1 to 4, more), each hit beside the table, Armor Class and Hit Points beside the table, nothing it can't stand ("Everybody has something"), a big danger with nothing that needs a moment. Each has a button to its step.
- The whole form opens at the part that a button is about, as homebrew's does.

- [ ] **Step 1: Failing tests:** every idea makes a valid part at every danger; the ideas' rules words are those of the SRD; tags and pitches each have enough; the Review Focus's line 2; Back, Next, leaving and returning, through six steps.
- [ ] **Step 2: Failing browser tests** by touch at 360 and 800 wide, offline: `Mister Lid` from the door to a printed poster that doesn't say he isn't a chest; `Soggy Bottom` at danger 0, with one silly action; duplicate, change, back up, clear, restore.
- [ ] **Step 3:** Build it. Read all the words once more together. Look at every step.
- [ ] **Step 4:** Unit tests, build, the whole browser suite, commit.

**Then:** one review of everything with a real update from the live version, one fix round, the full checks, publish. He tries it. After that, a plan for the free rules' own monsters.
