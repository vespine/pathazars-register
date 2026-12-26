# Stage 1: Thin Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A character sheet that fills itself in for a level 1-5 Dwarf Soldier Barbarian, works offline on a Samsung tablet, and can be backed up and printed or saved as a PDF.

**Architecture:** Rules content is plain data. One pure function, `derive`, turns a saved character plus that content into everything the sheet shows, including the "still to choose" list. The screen and the printed page both draw from that one result, so they cannot disagree. Saved characters hold only the player's choices, never calculated numbers.

**Tech Stack:** TypeScript, Preact, Vite, vite-plugin-pwa, IndexedDB through `idb`, Vitest, Playwright.

**Spec:** `DESIGN.md`, as amended by "Decisions" below.

## What he will be able to do

1. Tap **Sign the register** and get a blank sheet at once. No wizard.
2. Set name, level, species, class, background and scores in any order, and watch the sheet fill in.
3. Tap anything in **Holes in the record** to go straight to that choice.
4. Tick off Rages, track current HP, and take a short or long rest.
5. Keep several characters.
6. Tap **Print or save as PDF** for a paper copy.
7. Tap **Post a copy (backup)** to save a file, and bring it back later.

## Decisions agreed with the owner

- First content: Dwarf, Soldier, Barbarian with Path of the Berserker, levels 1-5. Ability Score Improvement is the only level 4 feat.
- Choices are hidden, not deleted, when species, class, background or level changes. Going back restores them. This replaces the "removes" and "warn" rule in DESIGN.md section 3, because nothing is discarded.
- Ability scores are typed, with a button for the standard set.
- Simple export and import move forward from stage 4 to stage 1.
- **Added by the owner:** characters must be exportable in a printable form, ideally PDF.
- Hosting is GitHub Pages. Style is clean and simple; two or three designs are shown before stage 2.
- DESIGN.md was drafted with AI help. Where it conflicts with the SRD, the SRD wins.

## Planner's calls, open to correction

- **PDF:** the button opens the tablet's print screen, which offers both a printer and "Save as PDF". This works offline and needs only one page layout. The alternative, building the PDF file inside the app, means maintaining a second layout. Paper size is A4.
- **PDF and backup are separate.** A PDF can't be loaded back in. The buttons say so.
- Hit points use the SRD's fixed values. Rolled hit points arrive with overrides in stage 4.
- Equipment is a choice between the SRD packages, shown as text. Armour worn is a separate picker, because the Barbarian's package contains no armour.
- Languages are included, since every SRD character chooses two.

## Not in stage 1

Homebrew forms, other species, classes or backgrounds, spells, levels 6-20, override buttons, backup reminders, 2014 rules, final artwork, Patamander.

## Global Constraints

- Rules data comes only from SRD 5.2.1: `https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf`. Never from memory, wikis, Basic Rules or the purchased books. Do not commit the PDF.
- The app and README carry this statement exactly: "This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode."
- Directly after it: "The material has been adapted. This app is independent and unofficial, and is 5E compatible." The SRD asks for no other attribution to Wizards, so name them nowhere else.
- Full title: `Pathazar's Register of Adventurers`. Icon label: `Pathazar`. No "D&D" in the name.
- No server, login, analytics or outside requests at run time. Characters never leave the tablet except in files he saves.
- Never render user or imported text as HTML. Do not use `dangerouslySetInnerHTML`.
- Data-loss wording is plain, with no jokes.
- Still to choose never blocks anything.
- Every content item has `edition` and `source`. No code may branch on a specific class, species or background id.
- Touch targets are at least 44 px. Portrait and landscape both work.
- Pin `@playwright/test` to 1.63.0, which matches the installed browser. Run it with `--trace off`.
- Work on branch `claude/confident-franklin-ua6a90`.

## Review Focus

1. The app is closed right after a change: the change is still there on reopening (Task 7).
2. The import file is damaged, unrelated, from a newer version or contains HTML: it is refused in plain words, or shown as plain text, and existing characters are untouched (Tasks 6 and 8).
3. A background grants a skill already picked from the class: that pick becomes a hole again, not a silent loss (Task 4).
4. A score is blank or silly, such as 99: the sheet shows a dash, never `NaN` (Tasks 3 and 4).
5. An unfinished character is printed: gaps are blank lines to write on (Task 9).

## File map

| Path | Responsibility |
|---|---|
| `src/rules/types.ts` | Content format shared by built-in and, later, homebrew content |
| `src/rules/derive.ts` | Character + content -> finished sheet and holes |
| `src/content/srd52/*.ts` | SRD data, one file per class, species, background and list |
| `src/content/index.ts` | `library`, the lookup used by everything else |
| `src/character/model.ts` | Saved character shape, changes to it, validation |
| `src/character/backup.ts` | Backup file reading and writing |
| `src/storage/db.ts` | IndexedDB only |
| `src/ui/*.tsx` | Screens: roll, sheet, pickers, print sheet, about |
| `src/styles/app.css`, `print.css` | Screen and A4 styles |
| `e2e/*.spec.ts` | Browser tests against the production build |
| `.github/workflows/deploy.yml` | Test, build, publish |

Unit tests sit beside their source as `*.test.ts`.

---

### Task 1: Project skeleton and design corrections

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `index.html`, `src/main.tsx`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `.gitignore`. Modify `DESIGN.md`, `README.md`.

**Interfaces:** Produces npm scripts `dev`, `build` (type-check, then Vite), `test` (Vitest once), `e2e` (Playwright against `vite preview`); component `App()`.

- [ ] **Step 1:** Install current releases of the stack above, plus `@preact/preset-vite`, `jsdom`, `fake-indexeddb` and `@testing-library/preact`. Set Vite `base` to `/pathazars-register/` and TypeScript to `strict`.
- [ ] **Step 2:** Write the failing test: rendering `<App />` shows a heading named `Pathazar's Register of Adventurers`. Run `npm test`; expect FAIL.
- [ ] **Step 3:** Implement `App()` with that heading and the opening-page lines from DESIGN.md section 9. Run `npm test && npm run build`; expect PASS and a `dist/` folder.
- [ ] **Step 4:** Add `node_modules`, `dist`, `test-results`, `playwright-report` and `*.pathazar.json` to `.gitignore`.
- [ ] **Step 5:** Correct `DESIGN.md`: sketch HP 35 -> 38; note that the 55 HP example excludes Dwarven Toughness; allow different recovery on short and long rests; replace "removes what depended on it" with the hiding rule; add "Print or save as PDF" to the version 1 goals and the section 11 checklist; move simple export, import and printing to stage 1; replace section 5 rule 6 with the disclaimer wording above. Add the attribution to `README.md`.
- [ ] **Step 6:** Commit: `chore: project skeleton and design corrections`.

### Task 2: Content format and SRD data

**Files:** Create `src/rules/types.ts`, `src/content/index.ts`, `src/content/attribution.ts`, `src/content/srd52/{barbarian,berserker,dwarf,soldier,armor,skills,weapons,languages,feats}.ts`. Test `src/content/content.test.ts`.

**Interfaces:** Produces:

```ts
export type Ability = 'str'|'dex'|'con'|'int'|'wis'|'cha';
export type Edition = '5.5e'|'2014';
export type ByLevel = Record<number, number>;           // steps: {1:2, 3:3} is 2, then 3 from level 3
export function valueAt(table: ByLevel, level: number): number;  // 0 before the first step

export type Effect =
  | { kind: 'bonus'; target: 'ac'|'speed'|'initiative'|'hpMax'|'hpPerLevel'; value: number }
  | { kind: 'unarmoredAc'; abilities: Ability[] };      // 10 + these modifiers; shield allowed
export interface Tracker {
  id: string; name: string; max: ByLevel | 'proficiencyBonus';
  shortRest: number | 'all'; longRest: number | 'all';  // uses restored
}
export interface Option { id: string; name: string; text?: string }
export interface Choice {
  id: string; label: string; count: ByLevel; options: Option[];
  kind: 'skill'|'abilityBoost'|'subclass'|'plain';
  maxEach?: number;                                     // abilityBoost only
}
export interface Feature {
  id: string; name: string; level: number; text: string;
  effects?: Effect[]; tracker?: Tracker; choices?: Choice[];
}
export interface ContentItem { id: string; name: string; edition: Edition; source: 'srd'|'homebrew'; features: Feature[]; choices: Choice[] }
export interface Species extends ContentItem { size: string; speed: number }
export interface Background extends ContentItem { skills: string[]; tools: string[] }
export interface ClassDef extends ContentItem {
  hitDie: number; fixedHp: number; saves: Ability[]; weapons: string[];
  armor: Armor['category'][]; shields: boolean; suggestedScores: Record<Ability, number>;
}
export interface Subclass extends ContentItem { classId: string }
export interface Armor { id: string; name: string; category: 'light'|'medium'|'heavy'; base: number; maxDex: number|null; stealthDisadvantage: boolean }
export interface Library {
  species: Species[]; classes: ClassDef[]; subclasses: Subclass[]; backgrounds: Background[];
  armor: Armor[]; skills: { id: string; name: string; ability: Ability }[];
  common: Choice[];                                     // choices every character has: languages
}
```

`src/content/index.ts` exports `library: Library` and `MAX_LEVEL = 5`. `attribution.ts` exports `ATTRIBUTION` and `DISCLAIMER`.

- [ ] **Step 1:** Write failing tests: `valueAt({1:2,3:3}, 2) === 2`, `valueAt({1:2,3:3}, 5) === 3`, `valueAt({3:1}, 2) === 0`; every item has edition `5.5e` and source `srd`; ids are unique; there are 18 skills; `ATTRIBUTION` and `DISCLAIMER` equal the text in Global Constraints. Run `npm test`; expect FAIL.
- [ ] **Step 2:** Add tests that pin these SRD values:

| Item | Values |
|---|---|
| Barbarian | d12, fixed HP 7; saves STR, CON; Simple and Martial weapons; Light and Medium armour, Shields |
| Barbarian skills | Choose 2: Animal Handling, Athletics, Intimidation, Nature, Perception, Survival |
| Equipment choice | A: Greataxe, 4 Handaxes, Explorer's Pack, 15 GP. B: 75 GP |
| Suggested scores | STR 15, DEX 13, CON 14, INT 10, WIS 12, CHA 8 |
| Level 1 | Rage: uses `{1:2, 3:3}`, short rest restores 1, long rest all. Unarmored Defense: DEX, CON. Weapon Mastery: choose `{1:2, 4:3}` Simple or Martial Melee weapons |
| Level 2 | Danger Sense, Reckless Attack |
| Level 3 | Subclass; Primal Knowledge: 1 more skill from the Barbarian list |
| Level 4 | Ability Score Improvement: `abilityBoost`, count 2, `maxEach` 2 |
| Level 5 | Extra Attack; Fast Movement: speed +10 |
| Berserker | Level 3 Frenzy |
| Dwarf | Medium, speed 30; Darkvision 120 ft; Dwarven Resilience; Dwarven Toughness: `hpPerLevel` 1; Stonecunning: uses equal proficiency bonus, long rest all, short rest 0 |
| Soldier | Athletics, Intimidation; one Gaming Set (choice); Savage Attacker; boosts from STR, DEX, CON, count 3, `maxEach` 2 |
| Soldier equipment | A: Spear, Shortbow, 20 Arrows, Gaming Set, Healer's Kit, Quiver, Traveler's Clothes, 14 GP. B: 50 GP |
| Languages | Common, plus 2 from the SRD Standard Languages table |
| Light armour | Padded 11 (stealth disadvantage), Leather 11, Studded Leather 12; full DEX |
| Medium armour | Hide 12, Chain Shirt 13, Scale Mail 14 (stealth disadvantage), Breastplate 14, Half Plate 15 (stealth disadvantage); DEX max 2 |

- [ ] **Step 3:** Enter the types and data. Copy feature text from the SRD PDF, repairing line breaks and hyphens only. Check it against the PDF's pages 28-30 (Barbarian), 83-84 (origins) and 90-92 (equipment), plus Feats. Run `npm test`; expect PASS.
- [ ] **Step 4:** Commit: `feat: content format and first SRD 5.2.1 content`.

### Task 3: The saved character

**Files:** Create `src/character/model.ts`. Test `src/character/model.test.ts`.

**Interfaces:** Consumes `Ability`, `Edition`, `MAX_LEVEL`. Produces:

```ts
export interface Character {
  schemaVersion: 1; id: string; edition: Edition; name: string; level: number;
  speciesId: string|null; classId: string|null; backgroundId: string|null;
  baseScores: Record<Ability, number|null>;
  choices: Record<string, string[]>;      // key: `${contentId}:${choiceId}`; boosts repeat an id
  armorId: string|null; shield: boolean;
  trackersUsed: Record<string, number>;   // key: `${contentId}:${trackerId}`
  currentHp: number|null;                 // null = at maximum
  overrides: Record<string, number>;      // stored now, used in stage 4
  createdAt: string; updatedAt: string;
}
export function newCharacter(): Character;                            // level 1, all else empty
export function duplicate(c: Character): Character;                   // new id, name + " (copy)"
export function parseScore(input: string): number|null;               // whole number 1-20, else null
export function parseCharacter(raw: unknown): { ok: true; value: Character } | { ok: false; reason: 'invalid'|'newer' };
```

- [ ] **Step 1:** Write failing tests:

```ts
expect(parseScore('16')).toBe(16);
for (const bad of ['', '0', '99', '-3', '12.5', 'abc']) expect(parseScore(bad)).toBeNull();
expect(parseCharacter(JSON.parse(JSON.stringify(newCharacter()))).ok).toBe(true);
expect(parseCharacter({ ...newCharacter(), schemaVersion: 2 })).toEqual({ ok: false, reason: 'newer' });
for (const bad of [null, [], {}, { ...newCharacter(), level: 'x' }, { ...newCharacter(), choices: { a: [1] } }])
  expect(parseCharacter(bad)).toEqual({ ok: false, reason: 'invalid' });
```

Also test that `parseCharacter` drops unknown fields, accepts levels 1-20 so later backups still load, and keeps content ids it does not recognise.
- [ ] **Step 2:** Run `npm test`; expect FAIL. Implement, building a fresh object field by field with prototype-free records. Run again; expect PASS.
- [ ] **Step 3:** Commit: `feat: saved character model`.

### Task 4: The sheet that works itself out

**Files:** Create `src/rules/derive.ts`. Test `src/rules/derive.test.ts`.

**Interfaces:** Consumes Tasks 2 and 3. Produces:

```ts
export interface Hole { id: string; label: string; missing: number; choiceKey?: string }
export interface ActiveChoice { key: string; choice: Choice; count: number; chosen: string[]; unavailable: string[] }
export interface SheetFeature { key: string; sourceName: string; feature: Feature; tracker?: { key: string; max: number; used: number } }
export interface Sheet {
  abilities: Record<Ability, { score: number|null; mod: number|null; save: number|null; saveProficient: boolean }>;
  skills: { id: string; name: string; ability: Ability; bonus: number|null; proficient: boolean }[];
  proficiencyBonus: number; hpMax: number|null; currentHp: number|null; hitDice: string|null;
  ac: number|null; initiative: number|null; speed: number|null;
  proficiencies: { weapons: string[]; armor: string[]; tools: string[]; languages: string[] };
  equipment: string[]; features: SheetFeature[]; choices: ActiveChoice[]; holes: Hole[];
}
export function derive(c: Character, lib: Library): Sheet;
export function rest(c: Character, kind: 'short'|'long', lib: Library): Character;
```

Rules to implement:
- Score = base + background boosts + level 4 boosts, applied in that order, each capped at 20. A boost list is valid when no ability appears more than `maxEach` times; extras are ignored.
- Modifier = `floor((score - 10) / 2)`. Proficiency bonus = `2 + floor((level - 1) / 4)`.
- HP = hit die + CON, then `max(1, fixedHp + CON)` per later level, plus `hpPerLevel x level` and `hpMax` bonuses. The minimum is 1.
- AC = the best of 10 + DEX, any `unarmoredAc` effect while no armour is worn, or the worn armour; then +2 for a shield and any AC bonuses.
- A number is `null` when something it needs is missing. An unknown content id counts as not chosen.
- Fixed skills are granted before picks. A pick already granted elsewhere does not count and is listed as `unavailable`.
- Hole order: name, species, class, background, ability scores (one hole, counting blanks), then active choices.
- A long rest sets HP to maximum and restores trackers. A short rest only restores trackers.

- [ ] **Step 1:** Write failing tests. The helper `hero(overrides)` gives a level 5 Barbarian with DEX 14 and CON 16, no species or background.

```ts
expect(derive(hero({}), library).hpMax).toBe(55);
expect(derive(hero({ level: 3 }), library).hpMax).toBe(35);
expect(derive(hero({ level: 3, speciesId: 'dwarf' }), library).hpMax).toBe(38);
expect(derive(hero({}), library).ac).toBe(15);
expect(derive(hero({ shield: true }), library).ac).toBe(17);
expect(derive(hero({ armorId: 'half-plate' }), library).ac).toBe(17);
expect(derive(hero({ level: 5, speciesId: 'dwarf' }), library).speed).toBe(40);
expect(derive(hero({ level: 4, speciesId: 'dwarf' }), library).speed).toBe(30);
expect(derive(hero({ speciesId: 'no-such-thing' }), library).holes.map(h => h.id)).toContain('species');
```

- [ ] **Step 2:** Add tests, one per line:
  - A new character has holes `name, species, class, background, abilities` and languages, with HP, AC and speed `null` and no `NaN` in the serialised sheet.
  - Filling every choice for a level 5 Dwarf Soldier Barbarian leaves `holes` equal to `[]`.
  - Picking Athletics as a Barbarian, then adding Soldier, leaves 1 class skill missing and Athletics unavailable.
  - `['str','str','con']` gives +2 and +1; `['str','dex','con']` gives +1 each; `['str','str','str']` leaves 1 missing.
  - A base STR of 20 stays at 20 after boosts.
  - Dropping level 5 to 2 hides the subclass, and returning to 5 restores it. The same holds for clearing and resetting the class.
  - With 3 Rages used at level 3, a short rest leaves 2 used and a long rest leaves 0.
  - `derive` does not change its input.
- [ ] **Step 3:** Run `npm test`; expect FAIL. Implement `derive` and `rest`. Run again; expect PASS.
- [ ] **Step 4:** Commit: `feat: derive the sheet and its holes`.

### Task 5: Saving on the tablet

**Files:** Create `src/storage/db.ts`. Test `src/storage/db.test.ts` with `fake-indexeddb`.

**Interfaces:** Consumes `Character`, `parseCharacter`. Produces:

```ts
export interface Loaded { characters: Character[]; unreadable: { id: string; reason: 'invalid'|'newer' }[] }
export function loadAll(): Promise<Loaded>;             // newest updatedAt first
export function save(c: Character): Promise<void>;
export function saveMany(cs: Character[]): Promise<void>;  // one transaction: all or none
export function remove(id: string): Promise<void>;
export function requestPersistence(): Promise<boolean>; // false if unsupported or refused
```

- [ ] **Step 1:** Write failing tests: save then load returns an equal character; `remove` deletes only that one; a stored record with `schemaVersion: 2` appears in `unreadable` and is still stored afterwards; `saveMany` with one uncloneable record stores nothing; `requestPersistence` returns `false` when `navigator.storage` is missing.
- [ ] **Step 2:** Run `npm test`; expect FAIL. Implement using database `pathazar`, version 1, store `characters` keyed by `id`. Run again; expect PASS.
- [ ] **Step 3:** Commit: `feat: save characters on the device`.

### Task 6: Backup files

**Files:** Create `src/character/backup.ts`. Test `src/character/backup.test.ts`.

**Interfaces:** Consumes `Character`, `parseCharacter`. Produces:

```ts
export interface BackupFile { format: 'pathazar-backup'; version: 1; exportedAt: string; characters: Character[]; homebrew: [] }
export function makeBackup(cs: Character[], now: Date): { filename: string; text: string };
export function readBackup(text: string): { ok: true; characters: Character[] } | { ok: false; message: string };
export function mergeImport(existing: Character[], incoming: Character[], onClash: 'replace'|'keepBoth'): Character[]; // returns records to save
```

Filenames: `pathazar-backup-2026-12-26.pathazar.json` for everything, `<name>-2026-12-26.pathazar.json` for one character. Reduce the name to lower-case letters, digits and hyphens, or `character` if nothing is left.

- [ ] **Step 1:** Write failing tests: export then read returns equal characters; `keepBoth` gives the clashing import a new id; `replace` keeps the id. These inputs return the exact messages:

| Input | Message |
|---|---|
| `''`, `'{'`, `'{}'`, or another app's JSON | `This isn't a Pathazar backup file. Nothing was changed.` |
| `version: 2`, or any character marked newer | `This backup came from a newer version of the app. Update the app, then try again. Nothing was changed.` |
| One damaged character among good ones | `This backup is damaged and can't be read. Nothing was changed.` |
| Text over 5,000,000 characters | `This file is too big to be a Pathazar backup. Nothing was changed.` |

- [ ] **Step 2:** Run `npm test`; expect FAIL. Implement. Run again; expect PASS.
- [ ] **Step 3:** Commit: `feat: backup files`.

### Task 7: The live sheet

**Files:** Create `src/ui/{SheetScreen,HeaderFields,AbilityPanel,HolesPanel,FeatureList,ChoicePicker}.tsx`, `src/ui/useAutosave.ts`, `src/ui/holes.ts`, `src/styles/app.css`. Modify `App.tsx`, `main.tsx`. Test `src/ui/SheetScreen.test.tsx`, `src/ui/useAutosave.test.ts`.

**Interfaces:** Consumes `derive`, `rest`, `library`, `parseScore`, `save`. Produces:

```ts
export function SheetScreen(p: { character: Character; onChange(c: Character): void }): JSX.Element;
export function ChoicePicker(p: { active: ActiveChoice; onChange(chosen: string[]): void; onClose(): void }): JSX.Element;
export function useAutosave(c: Character, saveFn: (c: Character) => Promise<void>): 'saved'|'saving'|'failed';
export function holeText(h: Hole): { plain: string; quip?: string };
```

Layout follows the DESIGN.md section 3 sketch: header fields, abilities beside **Holes in the record**, numbers, skills, equipment, then features. In portrait below 700 px, holes come directly under the header. There is no edition selector.

- [ ] **Step 1:** Write failing tests:
  - Setting the class first, with nothing else chosen, shows Rage and leaves species as a hole.
  - Tapping a skills hole opens a picker with exactly the six Barbarian skills. Skills already granted are disabled and labelled `Already have this`.
  - The picker can be closed half finished, and the hole then reads `1 more`.
  - The background boost picker lets STR be tapped twice but not three times.
  - `Use standard set` fills all six blank scores with the class's suggested scores, or with 15, 14, 13, 12, 10, 8 from STR to CHA when no class is chosen. If any score is filled, it first asks `Replace the scores you've entered?`
  - A blank score shows `—`, and the page never contains `NaN` or `null`.
  - A name of `<img src=x onerror=alert(1)>` appears as that literal text.
  - The two Rage boxes toggle; `Long rest` clears them and restores HP.
- [ ] **Step 2:** Write failing autosave tests with fake timers: it saves 300 ms after the last change; it saves immediately on `visibilitychange` to hidden and on `pagehide`; a rejected save returns `failed`, and the screen shows `Not saved. Keep the app open and post a copy (backup) now.`
- [ ] **Step 3:** Run `npm test`; expect FAIL. Implement. Use native `<dialog>` for pickers and real buttons, labels and inputs throughout.
- [ ] **Step 4:** Write `holeText`. The plain wording always leads. Quips are original, under 12 words, and at most one shows at a time. Background uses `No background given. I've had worse gaps.` An empty list reads `No holes. I hardly know what to do with myself.`
- [ ] **Step 5:** Run `npm test && npm run build`; expect PASS. Commit: `feat: live character sheet`.

### Task 8: The roll, backup buttons and about page

**Files:** Create `src/ui/{RollScreen,ImportDialog,AboutScreen}.tsx`, `src/ui/download.ts`. Modify `App.tsx`. Test `src/ui/RollScreen.test.tsx`, `e2e/journey.spec.ts`.

**Interfaces:** Consumes Tasks 5-7. Produces `downloadText(filename: string, text: string): void` and hash routes `#/`, `#/c/<id>`, `#/about`.

- [ ] **Step 1:** Write failing component tests:
  - `Sign the register (new character)` opens a blank sheet immediately.
  - Each entry offers Open, Duplicate, `Post a copy (backup)` and `Strike from the register (delete)`.
  - Delete asks `Delete <name>? This can't be undone unless you have a backup.` Cancel keeps the character.
  - Unreadable records are listed as `1 character couldn't be opened. It has not been deleted.`
  - The page states `Characters are kept only on this device. Clearing Chrome's data erases them, so post a copy (backup) regularly.`
  - The about page shows `ATTRIBUTION` and `DISCLAIMER`.
- [ ] **Step 2:** Write a failing browser test, `journey.spec.ts`: build a complete level 5 Dwarf Soldier Barbarian by tapping through the holes; confirm the holes are empty; reload and see the same sheet; export everything; clear IndexedDB; import; see the same sheet. Then import a damaged file and confirm the message appears and the character remains. Then import the good file again and confirm the app asks `Replace` or `Keep both`.
- [ ] **Step 3:** Run `npm test` and `npm run build && npm run e2e -- --trace off`; expect FAIL. Implement. Call `requestPersistence()` when the first character is created. Run again; expect PASS.
- [ ] **Step 4:** Commit: `feat: the roll, backup and about page`.

### Task 9: Print or save as PDF

**Files:** Create `src/ui/PrintSheet.tsx`, `src/styles/print.css`. Modify `SheetScreen.tsx`. Test `src/ui/PrintSheet.test.tsx`, `e2e/print.spec.ts`.

**Interfaces:** Consumes `Character`, `Sheet`. Produces `PrintSheet(p: { character: Character; sheet: Sheet }): JSX.Element`, always rendered but visible only in print.

- Page 1: name, species, class, background, level, abilities, saves, skills, AC, HP, initiative, speed, proficiencies, equipment, and trackers as empty tick boxes.
- Following pages: full feature text, then ruled space for notes. No feature heading may be stranded from its text.
- Black on white, A4 portrait, 12 mm margins, body text at least 9 pt. No app buttons or quips.
- Attribution and disclaimer in small print at the end, because the pages contain SRD text.

- [ ] **Step 1:** Write failing component tests: a blank character prints ruled blanks, with no `null`, `NaN` or `—`; a level 5 Barbarian prints three Rage boxes and the text of Rage; the attribution is present.
- [ ] **Step 2:** Write a failing browser test: for a complete level 5 character, `page.pdf({ preferCSSPageSize: true })` produces an A4 PDF of 2-4 pages; under print media the buttons are hidden and `PrintSheet` is visible; a 60-character name with no spaces does not overflow the page width; tapping `Print or save as PDF` calls `window.print` once.
- [ ] **Step 3:** Run both suites; expect FAIL. Implement. Under the button show: `For paper or a PDF. To be able to load a character again, post a copy (backup).` Set `document.title` to the character's name during printing, so the PDF gets a sensible filename. Run again; expect PASS.
- [ ] **Step 4:** Render the PDF pages to images and look at them. Fix clipped text, awkward breaks and near-empty pages. Send the owner the sample PDF.
- [ ] **Step 5:** Commit: `feat: print or save as PDF`.

### Task 10: Install, offline use and publishing

**Files:** Create `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `src/ui/UpdatePrompt.tsx`, `.github/workflows/deploy.yml`, `e2e/offline.spec.ts`. Modify `vite.config.ts`, `App.tsx`, `README.md`.

**Interfaces:** Consumes the finished app. Produces the installable site at `https://vespine.github.io/pathazars-register/`.

- [ ] **Step 1:** Write a failing browser test: load once, wait for the service worker, go offline, reload, create a character, reload, and find it still there. Also check that the manifest has name `Pathazar's Register of Adventurers`, short name `Pathazar`, display `standalone` and both icon sizes, and that no request left the site's own origin.
- [ ] **Step 2:** Configure vite-plugin-pwa with `registerType: 'prompt'` and all built files precached. `UpdatePrompt` shows `A new version is ready. Your characters are kept.` with an `Update` button that saves first, then reloads. Draw a simple original placeholder icon of a frog looking out of a hollow post. Run the test; expect PASS.
- [ ] **Step 3:** Write the workflow: on pushes to `main`, run `npm ci`, unit tests, build and browser tests, then deploy `dist` using GitHub's official Pages actions. A failing test must stop the deployment. Use only the `pages: write` and `id-token: write` permissions the deploy job needs, plus `contents: read`.
- [ ] **Step 4:** Run everything: `npm test && npm run build && npm run e2e -- --trace off`. Take portrait (800 x 1280) and landscape (1280 x 800) screenshots, look at both, and send them to the owner.
- [ ] **Step 5:** Commit and push: `feat: install, offline use and publishing`.
- [ ] **Step 6 (owner):** In the repo's Settings > Pages, set Source to **GitHub Actions**, and approve merging the branch into `main`.
- [ ] **Step 7 (owner, on the tablet):**
  - [ ] Open the site in Chrome and choose "Install app" or "Add to Home screen".
  - [ ] Turn on aeroplane mode, open the app from its icon and build a character.
  - [ ] Tap **Print or save as PDF** from the installed app and save a PDF. If the print screen doesn't open, report it: the fallback is building the PDF inside the app.
  - [ ] Post a copy, delete the character and load the copy back.
  - [ ] Try it in portrait and landscape.

## Stage 1 is done when

- All automated tests pass and the tablet checks above succeed.
- He can start from species, class or level, and the holes list empties when everything is chosen.
- A character survives closing the app, being offline, and a backup-and-restore.
- A printed copy is usable at the table.
