# Stage 2: Make Your Own - Implementation Plan

> **Finished.** Every task is built, though the steps below are not ticked. It is kept as a record: some files have moved since, such as `src/content/srd52/barbarian.ts`, which is now `src/content/srd52/classes/barbarian.ts`. `DESIGN.md` says what comes next.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** He can invent species, backgrounds, classes and subclasses in the app, and they behave exactly like the built-in ones, are saved in their own right, and travel in backups.

**Architecture:** Homebrew uses the same content format as the SRD data. Saved homebrew is merged with the SRD content into one `Library`, and everything (sheet, printout, pickers) reads that library, so nothing knows or cares which is which. The format gains a small fixed set of building blocks, proved by entering the SRD Fighter and Rogue in it.

**Tech Stack:** As stage 1: TypeScript, Preact, Vite, vite-plugin-pwa, IndexedDB through `idb`, Vitest, Playwright. No new dependencies.

**Spec:** `DESIGN.md` sections 5-7, as amended by "Decisions" below.

## What he will be able to do

**Release 1 (tasks 1-6): species and backgrounds**

1. Open **Homebrew** from the roll, and make a species or background, blank or copied from an existing one.
2. Give it traits: plain text, limited uses, a counter, number bonuses, training, or a pick from a list.
3. Pick it for a character, beside the built-in ones.
4. Back it up, alone or with everything. A character's own backup brings along the homebrew it uses.
5. See how many changes there are since the last full backup.

**Release 2 (tasks 7-10): classes and subclasses**

6. Play a Fighter (Champion) or Rogue (Thief), and take any class to level 20.
7. Make a class or subclass, blank or copied, on a level 1-20 table.
8. Attach a subclass to any class, built-in or homebrew.

Each release is merged and tried on the tablet separately, so he isn't left waiting for the classes.

## Decisions agreed with the owner

- All four parts (species, background, class, subclass) have a custom form in this stage. This replaces stages 2 and 4 of DESIGN.md section 10 as far as the forms go.
- The blocks come from what the SRD classes really use. New ideas must not need an app update: anything the blocks can't calculate is still written, shown and tracked.
- Fighter and Rogue move forward from stage 3. The other nine classes, spells, and the remaining species and backgrounds stay in stage 3.
- The backup reminder moves forward from stage 4.
- AI features (ideas, balance, portraits) are a later idea. Nothing is built for them now.

## Planner's calls, open to correction

- **Nothing is required.** The form saves as he types, like the sheet. A blank name shows as "Unnamed species". A blank class starts with a d8 Hit Die. DESIGN.md asked for a name and Hit Die before saving; this is gentler and loses nothing.
- **Never refuses for balance.** Limits exist only to stop mistakes and damaged files.
- **Deleting homebrew in use** names the characters that use it and asks first. The character keeps everything he chose, shows that part as a hole, and recovers if the homebrew is restored from a backup.
- **A copied class** goes on offering the original's subclasses, so a copy of the Rogue can still be a Thief.
- **Spells are text for now.** A homebrew caster can be written, with counters for its slots. Real spell lists come in stage 3.
- **Feats:** the level 4, 8, 12 (and so on) improvement stays "raise ability scores", as in stage 1. Choosing another feat instead comes in stage 3. Fighting Styles and Epic Boons are included, because Fighter and Rogue need them.

## Not in stage 2

Spells, the other nine classes, other SRD species and backgrounds, other General feats, override buttons, 2014 rules, AI features, final artwork and look, an attacks section, a notes box. The last two were offered and not answered; either can be added as a task.

## Global Constraints

- Rules data comes only from SRD 5.2.1: `https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf`. Never from memory, wikis, Basic Rules or the purchased books. Do not commit the PDF.
- Test and example homebrew is invented for the purpose: `Turnipfolk`, `Lamplighter`, `Toll Keeper`. Nothing from a published book, and none of the owner's own homebrew, goes in the repo.
- **Characters saved by stage 1 must open unchanged.** Existing content ids, choice ids and tracker ids never change (`barbarian:rage`, `barbarian:ability-score-improvement`, and so on). `Character.schemaVersion` stays 1.
- Any new saved field, in a character or in homebrew, must raise that record's `schemaVersion`. The parsers drop fields they don't know, so an older copy of the app would otherwise save the record back without them.
- An app update must never wipe saved data. Homebrew never leaves the tablet except in files he saves.
- Never render user or imported text as HTML. Do not use `dangerouslySetInnerHTML`.
- No code may branch on a specific content id. Everything routes by `kind`, `effects` and structure.
- Imports are untrusted. All or nothing: one bad record refuses the file. A record the app can't read is never overwritten.
- Data-loss wording is plain, with no jokes. Still to choose never blocks anything.
- No "D&D" in the name; Wizards is named only in the attribution.
- Touch targets are at least 44 px. Portrait and landscape both work.
- `@playwright/test` stays pinned to 1.63.0, run with `--trace off`.
- Work on branch `claude/confident-franklin-ua6a90`. Merging needs the owner's approval, once per release.

## Review Focus

1. The tablet updates from stage 1 with characters saved: all of them are still there and unchanged (Task 2).
2. Homebrew is edited while a character uses it: a renamed trait keeps its ticks and picks; a removed option becomes a hole, not a crash (Tasks 1 and 4).
3. A backup is loaded where the same homebrew exists but differs: he is asked, and "keep both" leaves each character on its own version (Task 3).
4. Silly numbers (level 0, 999 uses, a blank bonus): the field says so and the sheet never shows `NaN` (Tasks 1 and 4).
5. A damaged or hostile homebrew file, including HTML in names and enormous text: refused or shown as plain text, with nothing changed (Task 3).

## File map

| Path | Responsibility |
|---|---|
| `src/rules/types.ts` | Content format, with the new blocks |
| `src/rules/amounts.ts` | Works out an `Amount` and whether a `when` holds |
| `src/rules/{choices,derive}.ts` | Extended for the new blocks |
| `src/content/index.ts` | `builtIn`, `buildLibrary` |
| `src/content/srd52/classes/fighter.ts` | The Fighter and Champion, new SRD data |
| `src/content/srd52/shared/{fightingStyles,epicBoons}.ts` | New SRD data |
| `src/homebrew/model.ts` | The saved homebrew record, `parseHomebrew`, blanks and copies |
| `src/homebrew/uses.ts` | What a character needs, and who uses an item |
| `src/character/backup.ts` | Backup version 2, with homebrew |
| `src/storage/db.ts` | Database version 2: `characters`, `homebrew`, `meta` |
| `src/ui/keeper.ts` | The held-changes logic of `unsaved.ts`, for either kind of record |
| `src/ui/LibraryContext.tsx` | `LibraryProvider`, `useLibrary()` |
| `src/ui/homebrew/*.tsx` | List screen, editor, and one component per block |

---

## Release 1

### Task 1: The building blocks

**Files:**
- Create: `src/rules/amounts.ts`, `src/rules/amounts.test.ts`
- Modify: `src/rules/types.ts`, `src/rules/choices.ts`, `src/rules/derive.ts`, `src/content/srd52/barbarian.ts`, `src/ui/FeatureList.tsx`, `src/ui/PrintSheet.tsx`, `src/ui/format.ts`
- Test: `src/rules/derive.test.ts`, `src/rules/choices.test.ts`

**Interfaces produced** (additions to `types.ts`; everything not listed stays as it is):

```ts
/** A fixed number, steps by level, or one that follows the character. */
export type Amount =
  | number
  | { byLevel: ByLevel }
  | { proficiencyBonus: true }
  | { ability: Ability; min: number }
  | { perLevel: number };

export type When = 'always' | 'armored' | 'unarmored' | 'notHeavy';

export interface Training {
  skills?: string[]; saves?: Ability[]; weapons?: string[];
  armor?: Armor['category'][]; shields?: boolean; tools?: string[]; languages?: string[];
}

export type Effect =
  | { kind: 'bonus'; target: 'ac' | 'speed' | 'initiative' | 'hpMax' | 'hpPerLevel'; value: Amount; when?: When }
  | { kind: 'unarmoredAc'; abilities: Ability[]; base?: number /* 10 */; shield?: boolean /* true */ }
  | { kind: 'training'; training: Training }
  | { kind: 'ability'; ability: Ability; value: number; max: number };

export interface Tracker {
  id: string; name: string;
  /** 'uses' is spent and restored. 'counter' starts at 0 and moves freely. */
  mode?: 'uses' | 'counter';            // 'uses' when missing
  max: ByLevel | 'proficiencyBonus' | Amount | null;   // null: a counter with no limit
  shortRest: number | 'all'; longRest: number | 'all';
}

export interface Option { id: string; name: string; text?: string; effects?: Effect[]; choices?: Choice[] }

// Choice gains: kind 'expertise'; max?: number (score cap for abilityBoost, default 20);
//               distinct?: string (an option taken in one choice is unavailable in others of the group)
// Feature gains: column?: { name: string; values: Record<number, string> }   e.g. Sneak Attack 1d6, 2d6...
// Species gains: creatureType: string
// ClassDef gains: tools: string[]; subclassesFrom?: string; suggestedScores becomes optional
// ContentItem gains: description?: string
// Armor gains: strength?: number

// amounts.ts
export interface Standing { level: number; proficiencyBonus: number; mods: Record<Ability, number | null>; worn: Armor | undefined }
export function amount(a: Amount, s: Standing): number | null;   // null when an ability score is missing
export function holds(when: When | undefined, worn: Armor | undefined): boolean;
```

Rules the types don't settle:
- Raw `ByLevel` and `'proficiencyBonus'` stay valid for `Tracker.max`, so stage 1 data is untouched.
- Nested option choices are active only while their option is chosen. Key: `${sourceId}:${choice.id}/${option.id}/${nested.id}`. One level deep only.
- Skill choices share one implicit `distinct` group, languages another, expertise a third. Expertise options are the skills the character is proficient in, worked out after all skill picks. Expertise adds the Proficiency Bonus a second time.
- Score raises apply in order of their cap, lowest first (20, then 25, then 30).
- `trackersUsed` holds uses spent, or a counter's current value. A counter is not lowered when its max drops. A rest of `'all'` sets either to 0.
- A bonus whose amount is null counts as 0; it must not blank the total.
- Barbarian: Rage Damage moves from the text to a `column` (`+2` from 1, `+3` from 9, `+4` from 16). Fast Movement gets `when: 'notHeavy'`.

- [ ] **Step 1: Write failing tests**, one per line:
  - `amount`: `{byLevel:{1:1,5:2}}` is 1 at level 4 and 2 at 5; `{ability:'cha',min:1}` is 1 with Charisma 8, and null with none; `{perLevel:5}` at level 3 is 15.
  - `holds('armored')` is false unarmoured; `holds('notHeavy')` is true unarmoured and in medium armour, false in heavy.
  - +1 AC when armoured: Leather and Dexterity 14 gives 14; unarmoured stays 12.
  - `unarmoredAc` with base 13, `['dex']`, Dexterity 14 gives 15, and 15 with a shield when `shield: false`.
  - `training` from a species adds a skill, a save, a weapon and a language to the sheet.
  - Expertise: level 1, Dexterity 16, Stealth proficient and expert gives +7. An expert pick whose skill is lost becomes a hole.
  - Caps: Strength 20, `ability +4 max 25` and a boost with `max: 30` gives 25.
  - A nested choice appears, is a hole until made, and goes away with its option but keeps its stored pick.
  - Two choices with `distinct: 'fighting-style'`: the option taken in the first is unavailable in the second.
  - A counter at 7 with no max shows 7, survives a short rest with `shortRest: 0`, and is 0 after `'all'`.
  - A stage 1 character fixture (level 5 Dwarf Soldier Barbarian, built from the existing test helper) gives the same AC, HP, speed, trackers, choices and holes as before this task.
- [ ] **Step 2: Run them.** `npx vitest run src/rules` Expected: the new tests fail.
- [ ] **Step 3: Implement** the types, `amounts.ts`, and the changes to `choices.ts` and `derive.ts`.
- [ ] **Step 4: Show the blocks.** On sheet and paper: a column's current value beside the feature name (`Rage Damage: +2`); the name and text of a chosen option that has text under its feature. Trackers with a max above 12, and all counters, show minus and plus buttons around a typed number, not boxes; on paper, a blank line with the max.
- [ ] **Step 5: Run** `npm test`, `npm run build`, `npm run e2e -- --trace off`. Expected: all pass.
- [ ] **Step 6: Commit** `feat: building blocks for classes and homebrew`

### Task 2: Saving homebrew

**Files:**
- Create: `src/homebrew/model.ts`, `src/homebrew/model.test.ts`, `src/ui/keeper.ts`, `src/ui/LibraryContext.tsx`
- Modify: `src/storage/db.ts`, `src/content/index.ts`, `src/ui/unsaved.ts`, `src/ui/useAutosave.ts`, and every file importing `library` (`EquipmentPanel`, `HeaderFields`, `PrintSheet`, `RollScreen`, `SheetScreen`)
- Test: `src/storage/db.test.ts`, `src/ui/refresh.test.tsx`

**Interfaces produced:**

```ts
// homebrew/model.ts
export type HomebrewKind = 'species' | 'background' | 'class' | 'subclass';
export type Homebrew = { schemaVersion: 1; id: string; createdAt: string; updatedAt: string } & (
  | { kind: 'species'; item: Species } | { kind: 'background'; item: Background }
  | { kind: 'class'; item: ClassDef } | { kind: 'subclass'; item: Subclass });   // item.id === id
export function newHomebrew(kind: HomebrewKind): Homebrew;               // id is `hb-` + a UUID
export function copyOf(kind: HomebrewKind, item: ContentItem): Homebrew; // new id, inner ids kept, "(copy)" added
export function parseHomebrew(raw: unknown): { ok: true; value: Homebrew } | { ok: false; reason: 'invalid' | 'newer' };

// content/index.ts
export const builtIn: Library;
export function buildLibrary(homebrew: Homebrew[]): Library;   // built-in first, homebrew after, by name

// storage/db.ts - Loaded gains: homebrew: Homebrew[]; unreadableHomebrew: { id; reason }[]
export function saveAll(records: { characters: Character[]; homebrew: Homebrew[] }): Promise<void>; // one transaction
export function saveHomebrew(h: Homebrew): Promise<void>;
export function removeHomebrew(id: string): Promise<void>;
export function readMeta(): Promise<{ lastFullBackup: string | null }>;
export function writeMeta(m: { lastFullBackup: string }): Promise<void>;

// LibraryContext.tsx
export function useLibrary(): Library;
```

Rules:
- Database version goes from 1 to 2. The upgrade only adds the `homebrew` and `meta` stores. Use the throwaway-first step from version 1 for `homebrew` too.
- `parseHomebrew` builds a fresh object from known fields. Limits: names 200 characters, text 20,000, 200 features, 200 options in a choice, levels 1-20, numbers whole and between -999 and 999. Feature, choice, option and tracker ids are non-empty and unique within their list. Unknown `kind`, `target` or `when` values are `newer`, not `invalid`.
- `keeper.ts` holds what `unsaved.ts` does now, as `createKeeper<T extends { id: string; updatedAt: string }>(store)`. `unsaved.ts` keeps its current exports, so its tests pass unedited. `useAutosave` becomes generic in the same way.
- Homebrew follows stage 1's rules for other windows: refreshed on return, a change here is never replaced, a deletion elsewhere wins.
- If homebrew can't be loaded, the characters must still open with the built-in library, and a plain notice says so.

- [ ] **Step 1: Write failing tests:**
  - A version 1 database holding two characters and one unreadable row opens as version 2 with all three rows byte-for-byte the same.
  - Homebrew round-trips through save and load. An unreadable record is reported and left alone.
  - `saveAll` with one bad record stores nothing.
  - `parseHomebrew` accepts every built-in item wrapped as homebrew; refuses duplicate feature ids, level 21, a 20,001-character text, and `__proto__` as data; gives `newer` for an unknown effect kind.
  - `copyOf('class', barbarian)` keeps `rage` as the tracker id, has a new item id, and sets `subclassesFrom: 'barbarian'`. Copying a copy keeps the first `subclassesFrom`.
  - `buildLibrary` offers a homebrew species to `derive`, and Berserker to a copied Barbarian.
- [ ] **Step 2: Run them.** `npx vitest run src/homebrew src/storage src/content` Expected: fail.
- [ ] **Step 3: Implement.** Commit the keeper refactor on its own first, with every existing test passing unedited.
- [ ] **Step 4: Run** the full unit, build and browser suites. Expected: all pass.
- [ ] **Step 5: Commit** `feat: save homebrew beside characters`

### Task 3: Backups with homebrew

**Files:**
- Create: `src/homebrew/uses.ts`, `src/homebrew/uses.test.ts`
- Modify: `src/character/backup.ts`, `src/ui/postCopy.ts`, `src/ui/ImportDialog.tsx`, `src/ui/RollScreen.tsx`, `src/ui/SheetRoute.tsx`
- Test: `src/character/backup.test.ts`, `src/ui/RollScreen.test.tsx`

**Interfaces produced:**

```ts
// uses.ts
export function neededBy(cs: Character[], all: Homebrew[]): Homebrew[]; // follows subclass -> class, both ways it can be picked
export function usersOf(id: string, cs: Character[]): Character[];

// backup.ts
export interface BackupFile { format: 'pathazar-backup'; version: 2; exportedAt: string; characters: Character[]; homebrew: Homebrew[] }
export function makeBackup(contents: { characters: Character[]; homebrew: Homebrew[] }, now: Date, scope: 'all' | 'one'): { filename: string; text: string };
export function readBackup(text: string): { ok: true; characters: Character[]; homebrew: Homebrew[] } | { ok: false; message: string };
export function mergeImport(existing: Contents, incoming: Contents, onClash: 'replace' | 'keepBoth', reservedIds: string[]): Contents;
```

Rules:
- Version 1 files still load. Version 3 or higher is refused as newer.
- Homebrew that is identical here and in the file, dates aside, is not a clash and is not written.
- Keep both gives the incoming homebrew a new id and points the incoming characters and subclasses at it: `speciesId`, `classId`, `backgroundId`, `Subclass.classId`, `subclassesFrom`, picks equal to the id, and the id before the first `:` in `choices` and `trackersUsed` keys. Existing characters are untouched.
- An incoming homebrew id that belongs to an unreadable record here always gets a new id.
- "Everything" includes homebrew nobody uses. One homebrew item can be posted alone. An import with homebrew but no characters is fine.
- The question reads: "Some of these are already here." Each line says Character, Species, Background, Class or Subclass.
- The done message counts both: "1 character and 2 homebrew items loaded."

- [ ] **Step 1: Write failing tests** for each rule above, plus: a character using a homebrew subclass of a homebrew class exports all of them; a full round trip on an empty device gives the same sheet; HTML in a homebrew name shows as text in the dialog.
- [ ] **Step 2: Run them.** `npx vitest run src/homebrew src/character src/ui/RollScreen.test.tsx` Expected: fail.
- [ ] **Step 3: Implement**, saving with `saveAll`.
- [ ] **Step 4: Run** the full suites. Expected: all pass.
- [ ] **Step 5: Commit** `feat: back up and restore homebrew`

### Task 4: The species and background forms

**Files:**
- Create: `src/ui/homebrew/HomebrewScreen.tsx` (list), `HomebrewRoute.tsx` (open, autosave, two windows), `SpeciesForm.tsx`, `BackgroundForm.tsx`, `FeatureEditor.tsx`, `EffectEditor.tsx`, `TrackerEditor.tsx`, `ChoiceEditor.tsx`, `ColumnEditor.tsx`, `NumberField.tsx`; `e2e/homebrew.spec.ts`
- Modify: `src/ui/useRoute.ts`, `src/ui/App.tsx`, `src/ui/RollScreen.tsx`, `src/ui/ContentSelect.tsx`, `src/ui/HeaderFields.tsx`, `src/styles/app.css`
- Test: `src/ui/homebrew/homebrew.test.tsx`

**Interfaces produced:** routes `{ screen: 'homebrew' }` at `#/homebrew` and `{ screen: 'edit'; id: string }` at `#/h/<id>`; `FeatureEditor(p: { feature: Feature; withLevel: boolean; onChange(f: Feature): void; onRemove(): void })`, reused by Task 9.

**The list screen:** a heading "Homebrew"; for each kind, **Make a new species** and **Copy one to change** (a picker of built-in and homebrew items); each item has Open, Post a copy (backup), and Delete. Reached from a **Homebrew** button on the roll.

**The species form:** name, description, creature type (typed, starts as `Humanoid`), size (Tiny, Small, Medium, Large, Small or Medium), speed in feet, traits.
**The background form:** name, description, three ability scores for the +2/+1 or +1/+1/+1 raise, two skills, tool, a feat written as a trait, equipment choices as text.

**A trait or feature** is a name and a text box. Below it, **Add to this...** offers, in these words:

| Button | Block |
|---|---|
| Limited uses | `tracker`, mode `uses`: how many, and what a short and long rest gives back |
| A counter | `tracker`, mode `counter`: optional most, and whether a rest empties it |
| A number bonus | `bonus` or `unarmoredAc`: which number, how much, and when |
| Training | `training` |
| A pick from a list | `choice` with typed options, each with a name and text |
| Something that grows with level | `column`: a value from each level he fills in |

Rules:
- Autosaves through the keeper, with the sheet's "Saved" and "Not saved" behaviour.
- Ids inside an item are random, made once, and never follow the name.
- `NumberField` keeps what was typed, explains what is allowed, and hands on only good values, as the sheet's HP box does.
- Features can be moved up and down with buttons. Removing one that has text or blocks asks first.
- Pickers on the sheet group items under **Included** and **Homebrew**, with a **Make your own** link beside them. A deleted item in use shows "Not in the register any more".
- Deleting an item in use: "Delete Turnipfolk? 2 characters use it: Bram, Ivy. They will keep their other choices. This can't be undone unless you have a backup."

- [ ] **Step 1: Write failing component tests:** each block added, filled in and saved as the exact data shape; a mistyped number is kept, explained and not saved; renaming a trait keeps a character's ticks; removing an option a character picked leaves a hole; the delete wording; the character surviving the delete.
- [ ] **Step 2: Run them.** `npx vitest run src/ui/homebrew` Expected: fail.
- [ ] **Step 3: Implement**, blocks first, then the forms, then the list and pickers.
- [ ] **Step 4: Write `e2e/homebrew.spec.ts`:** make Turnipfolk (Plant, Small, 25 ft; "Rooted" as 2 uses per long rest; +1 AC when unarmoured), use it on a character, see speed 25, the AC and the ticks, reload, and see it all again. Then go offline and edit it.
- [ ] **Step 5: Run** all suites, and look at the form in portrait and landscape at 800x1280 and 1280x800.
- [ ] **Step 6: Commit** `feat: make your own species and backgrounds`

### Task 5: The backup reminder

**Files:**
- Modify: `src/ui/RollScreen.tsx`, `src/ui/postCopy.ts`
- Create: `src/ui/backupReminder.ts`, `src/ui/backupReminder.test.ts`

**Interface:** `export function changedSince(last: string | null, loaded: Loaded): number;` counts characters and homebrew changed after `last`, or all of them if it is null.

- Shown on the roll beside the full backup button when the count is above 0: "3 things have changed since your last full backup." or "You haven't made a full backup yet."
- Only **Post a copy of everything (backup)** resets it, and only after the download has started. The app can't see whether the file was kept, so the message after it says: "Check that the file is in your Downloads."
- It is a note, never a pop-up, and blocks nothing.

- [ ] **Step 1: Write failing tests** for none, some, all and never; for a single-character copy not resetting it; and for a failed download not resetting it.
- [ ] **Step 2: Run them.** `npx vitest run src/ui/backupReminder.test.ts src/ui/RollScreen.test.tsx` Expected: fail.
- [ ] **Step 3: Implement.** Expected: pass.
- [ ] **Step 4: Commit** `feat: remind about backups`

### Task 6: Release 1

**Files:** Modify `README.md`, `DESIGN.md`, `e2e/print.spec.ts`, `e2e/offline.spec.ts`

- [ ] **Step 1:** Extend the print test: a Turnipfolk with long trait text prints in full and page 1 still fits.
- [ ] **Step 2:** Extend the offline test: a character and a homebrew item saved by the old build survive the update to the new one.
- [ ] **Step 3:** Update DESIGN.md: section 6 (forms, blocks, nothing required), section 10 (new order), and a "Later ideas" section with the AI features and their limits: online only, optional, clear about what is sent, needs a key or small server, check age rules. Update the README's tablet checklist.
- [ ] **Step 4:** Run all suites. Commit `docs: describe homebrew`. Whole-branch review, then ask the owner to merge.

---

## Release 2

### Task 7: Fighter, and levels to 20

**Files:**
- Create: `src/content/srd52/classes/fighter.ts` (Fighter and Champion), `src/content/srd52/shared/{fightingStyles,epicBoons}.ts`, and their tests
- Modify: `src/content/index.ts` (`MAX_LEVEL = 20`), `src/content/srd52/classes/barbarian.ts` (levels 6-20, Berserker too), `src/content/srd52/shared/{armor,feats}.ts`, `src/rules/derive.ts` (heavy armour's Strength), `src/content/published-ids.json` (by `npm run lock-ids`)
- Test: beside each, and `src/rules/derive.test.ts`

**Interfaces produced:** `fightingStyles: Option[]`; `epicBoon(className: string, recommended: string): Feature`, the level 19 feature with its choice of boons; `improvement(className, laterLevels)` stays the level 4 feature with its ids, and `laterImprovement(level: number): Feature` makes the others, whose feature id and choice id are both `ability-score-improvement-8` and so on.

The Boon of Spell Recall needs the Spellcasting feature, so it waits for spells.

SRD pages: Barbarian 28-31, Fighter 47-49, feats 87-88, weapons and armour 89-92, Standard Array by Class 21-22.

Values to pin in tests:
- Fighter: d10, fixed 6; Strength and Constitution saves; suggested scores 15, 14, 13, 8, 10, 12; Second Wind 2, 3 from level 4, 4 from 10; Weapon Mastery 3, 4 from 4, 5 from 10, 6 from 16; Action Surge 1, 2 from 17; Indomitable 1 from 9, 2 from 13, 3 from 17; improvements at 4, 6, 8, 12, 14, 16.
- Barbarian: Rages 2, 3 from 3, 4 from 6, 5 from 12, 6 from 17, checked against the table; improvements at 4, 8, 12, 16; Primal Champion is Strength and Constitution +4, max 25.
- Defense is `bonus ac 1 when armored`. Champion's second style shares `distinct: 'fighting-style'`.
- Heavy armour: Ring Mail 14; Chain Mail 16, Str 13; Splint 17, Str 15; Plate 18, Str 15; all give Disadvantage on Stealth. Below the Strength needed, speed drops by 10.
- Epic Boons raise a score with `max: 30` as a nested choice.
- Choices inside a feature start at 1 (`count: { 1: 1 }`), as the feature's own level already hides them; only real steps, such as Weapon Mastery's, name later levels. Enter the Fighter the same way as the Barbarian.
- A level 5 Dwarf Fighter with Constitution 14 has 49 HP. In Chain Mail with a Shield and Defense, AC is 19.

- [ ] **Step 1: Write failing tests** for the values above, for every class having text in each feature, and for a level 20 character of each class having no `NaN` and no unknown ids.
- [ ] **Step 2: Run them.** `npx vitest run src/content src/rules` Expected: fail.
- [ ] **Step 3: Enter the data** from the SRD text, word for word except layout.
- [ ] **Step 4:** Have the reviewer compare every feature with the SRD pages.
- [ ] **Step 5: Run** all suites. A level 20 character must print without cutting anything off, and fit the screen at 360 px wide. Commit `feat: Fighter, and levels to 20`

### Task 8: Rogue and Monk, levels 6-20

Levels 1-5 of both are already in the app (the More to Play plan).

**Files:**
- Modify: `src/content/srd52/classes/{rogue,monk}.ts`, `src/content/published-ids.json`
- Test: `src/content/srd52/classes/{rogue,monk}.test.ts`

SRD pages: Monk 49-52, Rogue 61-64. Values to pin for the Rogue: Sneak Attack column one more d6 at each odd level, 10d6 at 19; Expertise 2 more at 6; improvements again at 8, 10, 12, 16; Slippery Mind trains Wisdom and Charisma saves at 15; Stroke of Luck 1 use, back on either rest.

Each later improvement needs its own choice id as well as its own feature id (such as `ability-score-improvement-8`), so `improvement()` must change.

- [ ] **Step 1: Write failing tests** for these, and for the Monk's columns, trackers and improvements as its pages give them.
- [ ] **Step 2: Run them.** `npx vitest run src/content src/rules` Expected: fail.
- [ ] **Step 3: Enter the data,** then `npm run lock-ids`. Reviewer compares it with the SRD pages.
- [ ] **Step 4: Run** all suites. Commit `feat: Rogue and Monk to level 20`

### Task 9: The class and subclass forms

**Files:**
- Create: `src/ui/homebrew/{ClassForm,SubclassForm,LevelTable}.tsx`
- Modify: `src/ui/homebrew/{HomebrewScreen,HomebrewRoute}.tsx`, `src/ui/ContentSelect.tsx` and `HeaderFields.tsx` (Make your own, for a class), `src/ui/format.ts` (when a training list says None), `src/styles/app.css`
- Test: `src/ui/homebrew/class.test.tsx`, `e2e/homebrew.spec.ts`

**The class form:** name, description, Hit Die (d6, d8, d10, d12; fixed HP follows as 4, 5, 6, 7), two saves, weapons, armour, shield, tools, skills (how many, from which list), starting equipment as text, suggested scores, and the level table.

**The level table:** levels 1-20 down the page, each showing the names of its features, an **Add a feature** button, and every column's value at that level. Tapping a feature opens `FeatureEditor` with its level. Buttons add the usual parts: **Subclass choice** (level 3 unless changed), **Raise ability scores** and **Extra Attack** (as text).

**The subclass form:** name, description, which class it belongs to (any, grouped Included and Homebrew), and the same table.

Also here, from earlier reviews: classes and subclasses loaded from a file are listed on the Homebrew screen, and a training list never says None on paper while a species, background or subclass still to be chosen could add to it.

- [ ] **Step 1: Write failing tests:** a blank class with only a name works on a sheet; a copied Rogue with Sneak Attack renamed and changed gives the new values; a homebrew subclass of Fighter is offered at level 3 with its features at the right levels; moving a feature from level 3 to 5 hides it at 4; deleting a class warns about the characters and subclasses that depend on it.
- [ ] **Step 2: Run them.** `npx vitest run src/ui/homebrew` Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Extend `e2e/homebrew.spec.ts`:** make Toll Keeper from a copy of the Rogue, with a "Coins" counter and a "Toll" column of 1d6 then 2d6 at 5; make Lamplighter, a Fighter subclass with "Fireburst", 3 uses per long rest. Play both, print both, back up, delete all data, restore, and see both again.
- [ ] **Step 5: Run** all suites, and look at the table in both orientations.
- [ ] **Step 6: Commit** `feat: make your own classes and subclasses`

### Task 10: Release 2

**Files:** Modify `README.md`, `DESIGN.md`

- [ ] **Step 1:** Update DESIGN.md's status and stage list, and the README's content list and tablet checklist.
- [ ] **Step 2:** Run all suites, commit `docs: finish stage 2`, whole-branch review, then ask the owner to merge.

## Owner's checks on the tablet

After each release: open the app, accept the update, and check that the earlier characters are still there. Then let him make something and watch where he gets stuck.
