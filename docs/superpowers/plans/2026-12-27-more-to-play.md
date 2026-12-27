# More to Play: Monk, Rogue, Dragonborn, Elf - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Monk, Rogue, Dragonborn, Elf and Criminal at levels 1-5, and make the included content safe and easy to change.

**Architecture:** As now: each item is data in one format, a character stores only its choices, and `derive` works out the sheet from both. This plan gives each item one file with its own test, moves what items share into one place, and adds two checks that cover every item: it works at every level, and the names that saved characters rely on never change.

**Tech Stack:** Unchanged. No new dependencies.

**Spec:** `DESIGN.md` sections 5-7, as amended by "Decisions" below.

## In plain words

What your son gets:

| | New | What is worked out for him |
|---|---|---|
| Species | **Dragonborn** | Ten dragon ancestors to pick from, breath weapon dice and uses, flight at level 5 |
| | **Elf** | Drow, High Elf or Wood Elf, a skill to pick, Wood Elf speed. Spells are notes to read |
| Background | **Criminal** | Skills, tools, and the Alert feat's bonus to Initiative |
| Class | **Monk** (Warrior of the Open Hand) | Armour Class without armour, speed, Martial Arts die, Focus Points |
| | **Rogue** (Thief) | Sneak Attack dice, Expertise, weapon mastery, Thieves' Cant and one more language |

It goes live in three updates, so that one can be undone without losing the others:

1. The safety checks, both species and the Criminal
2. The Monk
3. The Rogue

What makes changes safe:

- **One file each.** A class and its subclass share a file. Correcting the Monk means editing `monk.ts` and nothing else.
- **Shared things once.** Weapons, tools, languages, feats and the level 4 improvement each live in one place.
- **Every item is checked** at every level, with every species, class and background together.
- **Locked names.** If a change would cut a saved character off from something they chose, the tests fail and it can't be published.

## Decisions agreed with the owner

- Monk, Rogue, Dragonborn and Elf. No spellcasting classes yet; the Bard waits for spells.
- Levels stay at 1-5. Free SRD rules only.
- Content stays in the app as data files, not as homebrew files and not in an editing screen. Corrections then reach every character that uses the item.

## Planner's calls, open to correction

- **The Criminal is included**, so that not everyone is a Soldier.
- **Elf spells are text**, listed in full under the lineage he picks. "Once per Long Rest" casts have no tick boxes until spells are built.
- **The Monk's extra speed ignores an untrained shield.** The sheet offers a Monk no shield, so this only arises for a character who had one ticked before changing class. The shield is already marked "(not trained)", and Unarmored Defense does leave it out. A new building block isn't worth it.
- **This comes before release 2 of stage 2**, and takes the Rogue's levels 1-5 from its Task 8. Release 2 then has the Fighter, levels 6-20 for all four classes, and the class forms.

## Not included

Spells, the Bard, levels above 5, the Fighter, other species and backgrounds, custom classes, feats in place of the level 4 improvement.

## Global Constraints

- Rules data comes only from SRD 5.2.1: `https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf`. Never from memory, wikis, Basic Rules or the purchased books. Word for word except layout. Do not commit the PDF.
- **Saved characters and homebrew must open unchanged.** Existing content, feature, choice, option and tracker ids never change. `schemaVersion` stays 1 for both.
- No code may branch on a specific content id. Nothing in `src/rules/` changes; if something seems to need it, stop and report.
- A choice inside a feature starts at `count: { 1: n }`, because the feature's level already hides it. Only real steps name later levels.
- Never render text as HTML. Touch targets are at least 44 px, in both orientations.
- No "D&D" in the name; Wizards is named only in the attribution.
- `@playwright/test` stays pinned to 1.63.0, run with `--trace off`.
- Work on `claude/confident-franklin-ua6a90`. Merge only as the owner has approved, and only when GitHub's tests pass.

## Review Focus

1. The tablet updates with a Dwarf Soldier Barbarian and homebrew saved: every pick, tick and number is as it was (Tasks 1 and 5).
2. A character changes class or species and back: the first one's picks return, and none count for the other (Task 2).
3. The same skill, tool or language comes from two places, such as Stealth from Criminal and Rogue: it shows once, and can't be picked twice (Tasks 3 and 5).
4. An unfinished character of each class, with every choice still to make, prints with page 1 on one page (Tasks 3, 4 and 5).
5. A copy of the Elf or Dragonborn made in the Homebrew screen behaves like the original (Task 3).

## File structure

```
src/content/
  index.ts                 MAX_LEVEL, builtIn, buildLibrary (unchanged in use)
  published-ids.json       every id a saved character may hold; only ever grows
  contentIds.ts            lists the ids of a Library
  everyItem.test.ts        checks run on every item
  publishedIds.test.ts     checks published-ids.json
  srd52/
    classes/    barbarian.ts  monk.ts  rogue.ts      each with its subclass and a test beside it
    species/    dwarf.ts  dragonborn.ts  elf.ts      likewise
    backgrounds/ soldier.ts  criminal.ts             likewise
    shared/     abilities.ts armor.ts feats.ts languages.ts skills.ts tools.ts weapons.ts
```

Adding an item is: write its file and test, add it to the list in `index.ts`, and run `npm run lock-ids`.

---

## Update 1: safety checks, Dragonborn, Elf, Criminal

### Task 1: One file each, and shared parts

**Files:**
- Move: the files in `src/content/srd52/` into the folders above. `berserker.ts` joins `barbarian.ts`.
- Create: `src/content/srd52/shared/{abilities,tools}.ts`, and a test beside each item
- Modify: `src/content/index.ts`, `src/content/content.test.ts` (keeps only what is about the library as a whole)

**Interfaces produced:**
- `abilities.ts`: `abilityOptions(...ids: Ability[]): Option[]`, all six in the usual order when called with none
- `feats.ts`: `improvement(className: string, laterLevels: string): Feature`, the level 4 feature with id and choice id `ability-score-improvement`; `savageAttacker` and `alert: Feature`
- `weapons.ts`: `weaponOptions(keep: (w: Weapon) => boolean): Option[]`, where `Weapon` is `{ id, name, mastery, category: 'simple' | 'martial', ranged: boolean, finesse: boolean, light: boolean }`. All 38 weapons, in the order of the SRD table (page 91)
- `tools.ts`: `artisansTools`, `musicalInstruments`, `gamingSets: Option[]` (pages 93-94; 17, 10 and 4)
- `languages.ts`: also `rareLanguages: Option[]` (page 20)

- [ ] **Step 1: Pin today's content.** Before moving anything, write a temporary test that compares `builtIn` with a JSON copy of it made from the current commit. Run it: pass.
- [ ] **Step 2: Move the files and extract the shared parts.** The temporary test must still pass, so the Barbarian, Dwarf and Soldier are exactly as they were. Then delete it and its JSON.
- [ ] **Step 3: Split the tests** so that each item's sit beside it. No assertion is lost. Tests that take "the first class" or count the items find what they need by id instead, so that adding an item breaks none of them.
- [ ] **Step 4:** Run `npm test`, `npm run build` and `npm run e2e -- --trace off`. Expected: all pass. Commit `refactor: one file for each item of content`

### Task 2: The two safety checks

**Files:**
- Create: `src/content/{contentIds,everyItem.test,publishedIds.test}.ts`, `src/content/published-ids.json`, `scripts/lock-ids.mjs`
- Modify: `package.json` (`"lock-ids"`), `README.md`

**Interfaces produced:** `contentIds(lib: Library): string[]`, sorted, one line for each:
- item: `class barbarian`; subclass with its class: `subclass berserker of barbarian`; also armour, and the common choices
- feature: `barbarian feature rage`; tracker: `barbarian tracker rage`
- choice: `barbarian choice skills`; option: `barbarian choice skills option athletics`; nested ones with their full stored key

- [ ] **Step 1: Write `publishedIds.test.ts`.**
  - An id in the JSON that the content lacks fails with: `These were published, so saved characters may use them. Put them back: ...`
  - An id in the content that the JSON lacks fails with: `New ids. Check they are right, because they can never change, then run: npm run lock-ids`
  - `contentIds` is tested on a small made-up library: removing an option, renaming a tracker and moving a subclass to another class each change the list.
- [ ] **Step 2: Write `scripts/lock-ids.mjs`.** It adds missing ids and never removes one. If any published id is missing from the content it changes nothing and exits 1. Create the JSON with it.
- [ ] **Step 3: Write `everyItem.test.ts`,** for every item in `builtIn`:
  - it is `5.5e` and `srd`, its ids are unique, and every feature, option and choice has a name or label
  - every feature has text and a level from 1 to `MAX_LEVEL`
  - a skill id in an option, a background or a training effect is a real skill, and a subclass's class exists
  - each class has a subclass to pick, and `suggestedScores` uses 15, 14, 13, 12, 10 and 8 once each
- [ ] **Step 4: Add the whole-character check** to the same file. For every species, class and background together, at every level, with scores from `suggestedScores`:
  - with nothing picked: no number on the sheet is `NaN`, and every tracker's maximum is above 0 or null
  - picking the first available options until nothing is left ends with no holes but the name, so no choice is impossible to finish
  - switching to another class or species and back gives an identical sheet
- [ ] **Step 5: Prove the checks work.** Rename one tracker id, give one choice more picks than options, and blank one feature's text, one at a time. Each must fail with a message that names the item. Undo each.
- [ ] **Step 6: Add "Changing the rules content" to the README,** for an owner who isn't a programmer: where each item lives, what is safe to change (wording, numbers), what never changes (ids), and what the two failures mean.
- [ ] **Step 7:** Run all suites. Commit `test: check every item, and lock published ids`

### Task 3: Dragonborn, Elf and Criminal

**Files:**
- Create: `src/content/srd52/species/{dragonborn,elf}.ts`, `src/content/srd52/backgrounds/criminal.ts`, each with a test
- Modify: `src/content/index.ts` (lists in alphabetical order), `src/content/published-ids.json` (by the script), `e2e/print.spec.ts`

SRD pages: Dragonborn and Elf 84-85, Criminal 83, Alert 87.

Values to pin:
- **Dragonborn:** Medium, speed 30, Darkvision 60 feet. Ancestry is one pick of ten, with the damage type as each one's text: Black Acid, Blue Lightning, Brass Fire, Bronze Lightning, Copper Acid, Gold Fire, Green Poison, Red Fire, Silver Cold, White Cold. Breath Weapon column `{ 1: '1d10', 5: '2d10' }`, uses equal to the Proficiency Bonus, all back on a Long Rest. Draconic Flight from level 5, 1 use, back on a Long Rest.
- **Elf:** Medium, speed 30, Darkvision 60 feet. Lineage is one pick of three; each one's text gives all of its benefits and names its level 3 and 5 spells. Wood Elf has `bonus speed 5`. A separate pick of Intelligence, Wisdom or Charisma for those spells, kind `plain`. Keen Senses is one skill of Insight, Perception or Survival.
- **Criminal:** Dexterity, Constitution and Intelligence; Sleight of Hand and Stealth; Thieves' Tools; equipment A and B. Alert has `bonus initiative { proficiencyBonus: true }`.

- [ ] **Step 1: Write failing tests** for these values, and:
  - a Wood Elf's speed is 35, and a Drow's is 30
  - a Criminal with Dexterity 16 has Initiative +5 at level 1 and +6 at level 5
  - a level 5 Dragonborn has 3 breaths and shows `2d10`
  - an Elf Barbarian who picks Perception for Keen Senses can't pick it again as a Barbarian skill
  - `copyOf` the Elf and the Dragonborn gives a sheet with the same numbers and choices
- [ ] **Step 2: Run them.** `npx vitest run src/content` Expected: fail.
- [ ] **Step 3: Enter the data,** then `npm run lock-ids`.
- [ ] **Step 4: Browser test:** a new Dragonborn with every choice made prints with page 1 on one page and the ancestry's damage type on the paper; so does an Elf with none made.
- [ ] **Step 5:** The reviewer compares every trait with the SRD pages.
- [ ] **Step 6:** Run all suites. Commit `feat: Dragonborn, Elf and Criminal`

**Publish update 1.**

---

## Update 2: the Monk

### Task 4: Monk, with Warrior of the Open Hand

**Files:**
- Create: `src/content/srd52/classes/monk.ts` and its test
- Modify: `src/content/index.ts`, `src/content/published-ids.json`, `e2e/print.spec.ts`

SRD pages: Monk 49-52, tools 93-94, Standard Array by Class 21.

Values to pin:
- d8, fixed 5; Strength and Dexterity saves; no armour, no shield; weapons `Simple weapons` and `Martial weapons that have the Light property`
- 2 skills of Acrobatics, Athletics, History, Insight, Religion, Stealth; one tool of the 17 Artisan's Tools and 10 Musical Instruments; equipment A and B; suggested scores 12, 15, 13, 10, 14, 8
- Level 1: Martial Arts, column `{ 1: '1d6', 5: '1d8' }`; Unarmored Defense, `unarmoredAc` from Dexterity and Wisdom with `shield: false`
- Level 2: Monk's Focus, `Focus Points` equal to the level (`{ perLevel: 1 }`), all back on either rest; Unarmored Movement, `bonus speed 10 when unarmored`; Uncanny Metabolism, 1 use, back on a Long Rest
- Level 3: Deflect Attacks, Monk Subclass. Level 4: Ability Score Improvement (again at 8, 12 and 16), Slow Fall. Level 5: Extra Attack, Stunning Strike
- Open Hand at level 3: Open Hand Technique

- [ ] **Step 1: Write failing tests** for these, and:
  - a level 2 Wood Elf Monk with Dexterity 16 and Wisdom 14 has AC 15, speed 45 and 2 Focus Points; in Leather Armor, speed 35
  - a level 5 Monk with Constitution 13 has 33 Hit Points and 5 Focus Points, and a Short Rest brings all the points back
  - a shield left on from another class adds nothing to a Monk's AC
- [ ] **Step 2: Run them.** `npx vitest run src/content` Expected: fail.
- [ ] **Step 3: Enter the data,** then `npm run lock-ids`.
- [ ] **Step 4: Browser test:** a level 5 Monk prints with page 1 on one page, both finished and with every choice still to make.
- [ ] **Step 5:** The reviewer compares every feature with the SRD pages.
- [ ] **Step 6:** Run all suites. Commit `feat: Monk`

**Publish update 2.**

---

## Update 3: the Rogue

### Task 5: Rogue, with Thief

**Files:**
- Create: `src/content/srd52/classes/rogue.ts` and its test
- Modify: `src/content/index.ts`, `src/content/published-ids.json`, `e2e/print.spec.ts`, `DESIGN.md` section 10, `docs/superpowers/plans/2026-12-26-stage-2-homebrew.md` (Task 8: levels 6-20 of Rogue and Monk only)

SRD pages: Rogue 61-64, weapons 91, languages 20.

Values to pin:
- d8, fixed 5; Dexterity and Intelligence saves; light armour, no shield; Thieves' Tools; weapons `Simple weapons` and `Martial weapons that have the Finesse or Light property`
- 4 skills of Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Persuasion, Sleight of Hand, Stealth; equipment A and B; suggested scores 12, 15, 13, 14, 10, 8
- Level 1: Expertise, 2 picks of kind `expertise`; Sneak Attack, column `{ 1: '1d6', 3: '2d6', 5: '3d6' }`; Thieves' Cant, granted, with one more pick from the standard and rare languages; Weapon Mastery, 2 picks from the 14 Simple weapons and Rapier, Scimitar, Shortsword, Whip and Hand Crossbow
- Level 2: Cunning Action. Level 3: Rogue Subclass, Steady Aim. Level 4: Ability Score Improvement (again at 8, 10, 12 and 16). Level 5: Cunning Strike, Uncanny Dodge
- Thief at level 3: Fast Hands, Second-Story Work

- [ ] **Step 1: Write failing tests** for these, and:
  - a level 5 Rogue with Dexterity 16 and Expertise in Stealth has Stealth +9
  - a Criminal Rogue has Thieves' Tools listed once, and Stealth can't be picked again but can be chosen for Expertise
  - Thieves' Cant isn't offered as the extra language, and a language already known can't be picked
- [ ] **Step 2: Run them.** `npx vitest run src/content` Expected: fail.
- [ ] **Step 3: Enter the data,** then `npm run lock-ids`.
- [ ] **Step 4: Browser tests:** a level 5 Rogue prints with page 1 on one page, both finished and with every choice still to make; and an app update that brings new content keeps a finished Dwarf Soldier Barbarian and a homebrew species exactly as they were (extend the update test in `e2e/offline.spec.ts`).
- [ ] **Step 5:** The reviewer compares every feature with the SRD pages.
- [ ] **Step 6: Update the documents** named above. Run all suites. Commit `feat: Rogue`

**Publish update 3.**

---

## Checking at the end of each update

- [ ] Unit tests, build and browser tests pass here and on GitHub.
- [ ] After publishing: on the live site, make a character with the new content, go offline, reload, and see it unchanged.
- [ ] The owner's son plays one of each on the tablet and says what is confusing or wrong.
