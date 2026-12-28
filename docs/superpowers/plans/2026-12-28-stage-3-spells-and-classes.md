# Stage 3: Spells and Everyone Else - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every class, species and background in the free 5.5e rules works in the app, with real spells, and he can invent spells and spellcasting classes of his own.

**Architecture:** The 339 SRD spells are one JSON data file. A class says which spell lists it uses, how many spells it gets and how many slots, in the same content format as everything else; `resolve` fills its spell choices from the library, as it already does for subclasses and Expertise. Picked spells are ordinary entries in `Character.choices` and spent slots ordinary entries in `trackersUsed`, so the saved character doesn't change shape.

**Tech Stack:** As before: TypeScript, Preact, Vite, vite-plugin-pwa, IndexedDB through `idb`, Vitest, Playwright. No new dependencies.

**Spec:** `DESIGN.md` sections 3, 5, 6, 10 and 11, as amended by "Planner's calls" below.

## What he will be able to do

**Release 1, "Spells and the Bard" (tasks 1-5)**

1. Play a Bard (College of Lore) from level 1 to 20.
2. Pick spells from a list he can search, see only those he is allowed, and read any spell in full.
3. See his spells by level, with tick boxes for spell slots, his spell attack bonus and his save DC. A rest gives the slots back.
4. Print a spell page, with the full descriptions if he wants them.
5. See an Elf's lineage spells among his spells.

**Release 2, "The spellcasters" (tasks 6-7)**

6. Play a Cleric (Life Domain), Druid (Circle of the Land), Sorcerer (Draconic Sorcery) or Wizard (Evoker, with a spellbook).

**Release 3, "Everyone else" (tasks 8-10)**

7. Play a Paladin (Oath of Devotion), Ranger (Hunter) or Warlock (Fiend Patron). That makes all 12 classes.
8. Play a Gnome, Goliath, Halfling, Human, Orc or Tiefling, with an Acolyte or Sage background. That makes all 9 species and 4 backgrounds.

**Release 4, "Your own magic" (tasks 11-13)**

9. Invent spells, and give a class or subclass of his own spellcasting, so that it really casts.

Each release is reviewed, published and usable before the next starts. A copied class keeps its spellcasting from release 1 on, but he can only change that part from release 4.

## Planner's calls, open to correction

- **The app doesn't police when spells change.** The rules let a Wizard swap prepared spells after a Long Rest and a Bard one at each level. The picker is always open, and the class's text says when he may.
- **Too many or too high is prevented, as for every other choice.** He can't pick more spells than his level gives, or a spell above his slots. If his level goes down, the extra picks wait and come back.
- **Casting is two taps by hand:** he reads the spell, then ticks a slot. There is no "cast" button, as the slot used may be higher than the spell, or none at all for a Ritual.
- **Spells he always has** (from a subclass, species or feat) are marked "always" and don't use up a pick. If he had already picked one, that pick opens up again.
- **The Wizard's spellbook** is one choice and his prepared spells another, picked from the book. A third, optional one holds spells copied from scrolls. It never shows as "still to choose".
- **Beasts and familiars:** a Druid picks Wild Shape forms by name from those allowed at his level. Their statistics are not in the app; DESIGN.md never asked for monsters.
- **Magical Secrets:** from level 10 a Bard may pick from all four lists. The app doesn't check which picks are old ones.
- **Printing:** the spell page is a list with slot boxes. The full descriptions are a tick box, off to begin with, as they can add several pages.
- **The spell file:** `spells.json`, as agreed with the owner. The other rules content stays in TypeScript.

## Not in this stage

Taking another feat instead of raising ability scores, and other General feats (stage 4); override buttons (stage 4); 2014 rules (stage 5); beast and familiar statistics; an attacks section; notes, gold and items; temporary Hit Points; save DCs for features that aren't spells, such as Breath Weapon; AI features; the private file for the owner's own books.

## Global Constraints

- Rules data comes only from SRD 5.2.1: `https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf`. Never from memory, wikis, Basic Rules or the purchased books. Do not commit the PDF or text extracted from it, other than the content files.
- Check every table against an image of its PDF page: the extracted text breaks tables up.
- Test and example homebrew is invented for the purpose: `Turnipfolk`, `Lamplighter`, `Toll Keeper`, and for spells `Turnip Storm`. None of the family's own homebrew goes in the repo, its names included.
- **Characters and homebrew already saved must open unchanged.** `Character.schemaVersion` stays 1. Published ids never change or go: `src/content/published-ids.json` only grows, through `npm run lock-ids`.
- **A homebrew record that uses anything new in this plan is saved with `schemaVersion` 2, and any other stays at 1.** An older copy of the app then says it needs updating, and doesn't drop the parts it can't read.
- No code may branch on a content id. Everything routes by `kind`, `effects`, `spellcasting` and structure.
- Never render user, imported or rules text as HTML. No `dangerouslySetInnerHTML`.
- Imports are untrusted, and all or nothing. A record the app can't read is never overwritten.
- Homebrew never leaves the tablet except in files he saves. Export files are never committed.
- Still to choose never blocks anything. Data-loss wording is plain, with no jokes.
- No "D&D" in the name; the attribution and disclaimer stay word for word, and Wizards is named nowhere else. The Wizard class is of course named.
- Touch targets are at least 44 px. It works at 360 px wide, and in portrait and landscape.
- `@playwright/test` stays at 1.63.0, run with `--trace off`.
- Work on branch `claude/confident-franklin-ua6a90`. Publishing needs the owner's approval.

## Review Focus

1. A long spell list on a tablet: finding one spell among a Wizard's 218, and scrolling, stays quick, and the search box isn't hidden by the keyboard (Tasks 3, 5 and 7).
2. His level goes down and up again, or he changes class and back: his spells and spent slots return, and the sheet never shows a slot below 0 or `NaN` (Task 2).
3. The same spell from two places, such as an Elf Wizard: it isn't picked twice by mistake, and each shows its own ability and DC (Task 2).
4. A homebrew spell is edited, deleted or restored while a character knows it: the pick becomes a hole and comes back, with no crash (Task 11).
5. A backup made by this version meets a tablet that hasn't updated: refused with "newer version", nothing changed (Task 4).

---

## File structure

| File | Holds |
|---|---|
| `src/content/srd52/spells.json` | All 339 spells |
| `src/content/srd52/spells.ts` | Types the JSON as `Spell[]` |
| `src/content/srd52/shared/slots.ts` | The slot tables that classes share |
| `src/content/srd52/classes/<class>.ts` | One class and its subclass, as now |
| `src/content/srd52/species/<species>.ts`, `backgrounds/<background>.ts` | One each, as now |
| `src/rules/spells.ts` | Which spells a filter allows; slots, save DC, attack bonus and free castings |
| `src/ui/spells/SpellsPanel.tsx` | Spells on the sheet |
| `src/ui/spells/SpellPicker.tsx` | Search and pick |
| `src/ui/spells/SpellText.tsx` | One spell in full, tables included |
| `src/ui/spells/PrintSpells.tsx` | The paper spell page |
| `src/ui/homebrew/SpellForm.tsx`, `SpellcastingEditor.tsx`, `SpellGrantEditor.tsx` | Release 4 |

---

# Release 1: Spells and the Bard

### Task 1: The spells

**Files:**
- Create: `src/content/srd52/spells.json`, `src/content/srd52/spells.ts`, `src/content/srd52/spells.test.ts`
- Modify: `src/rules/types.ts`, `src/content/index.ts`, `src/content/contentIds.ts`, `src/content/published-ids.json`

**Interfaces - Produces:**

```ts
export type School = 'abjuration' | 'conjuration' | 'divination' | 'enchantment'
  | 'evocation' | 'illusion' | 'necromancy' | 'transmutation';

export interface Spell {
  id: string;            // 'acid-arrow'
  name: string;
  level: number;         // 0 is a cantrip
  school: School;
  /** Ids of the classes whose list it is on. */
  lists: string[];
  time: string;          // 'Action', as printed, without 'or Ritual'
  ritual?: true;
  range: string;
  components: string;    // 'V, S, M (powdered rhubarb leaf)'
  duration: string;      // 'Concentration, up to 1 minute', as printed
  concentration?: true;
  /** Paragraphs split by '\n'. A table row is one line, its cells joined by ' | '. */
  text: string;
  edition: Edition;
  source: 'srd' | 'homebrew';
}
// Library gains `spells: Spell[]`.
```

- [ ] **Step 1: Write the failing tests** in `spells.test.ts`:
  - `spells.length` is 339, and the count by level from 0 to 9 is `[27, 57, 57, 42, 34, 38, 31, 20, 17, 16]`.
  - The count by list: bard 130, cleric 109, druid 124, paladin 38, ranger 48, sorcerer 140, warlock 72, wizard 218.
  - 29 are rituals. Ids are unique and kebab-case. No text has a double space, a line that ends in a hyphen, `System Reference Document` or a bare page number.
  - `concentration` is true exactly when `duration` starts with `Concentration`.
  - Acid Arrow and Aid in full, as fixtures copied from page 107.
- [ ] **Step 2: Run** `npx vitest run src/content/srd52/spells.test.ts`. Expected: FAIL, no such module.
- [ ] **Step 3: Extract the spells** with a scratch script outside the repo, from the PDF's columns, and write `spells.json`, one spell per line, by name. Rejoin words split over lines, keeping real hyphens.
- [ ] **Step 4: Check the extraction against a second source.** The SRD states each spell's level, school, ritual, concentration and costly material a second time, in the eight class spell lists. Compare all of them, and list any mismatch in the report with what the page image shows. Look at the page image of every spell that has a table or a stat block, and of 30 others chosen at random.
- [ ] **Step 5: Add `spells` to the library and the ids to the lock** (`npm run lock-ids`). Run the tests. Expected: PASS.
- [ ] **Step 6: Commit** `feat: the 339 SRD spells`

### Task 2: Spellcasting rules

**Files:**
- Create: `src/rules/spells.ts`, `src/rules/spells.test.ts`, `src/content/srd52/shared/slots.ts`
- Modify: `src/rules/types.ts`, `src/rules/choices.ts`, `src/rules/derive.ts`, `src/content/srd52/species/elf.ts`, `src/content/everyItem.test.ts`

**Interfaces - Produces:**

```ts
/** Which spells a choice offers. All parts must hold. */
export interface SpellFilter {
  /** Class ids whose lists it draws from, by the character's level: {1: ['bard'], 10: ['bard', 'cleric']}. */
  lists: Record<number, string[]>;
  /** Single spells offered besides those on the lists. */
  also?: string[];
  /** 'slots' is the highest level he has a slot for. */
  min: number;
  max: number | 'slots';
  schools?: School[];
  ritual?: true;
  /** As printed: 'Action'. */
  time?: string;
  /** Only from the spells in his book, or from those he knows already. */
  among?: 'book' | 'known';
}

/** Casting without a slot. */
export type FreeCasting = 'atWill' | { uses: Amount; shortRest: number | 'all'; longRest: number | 'all' };

export interface Spellcasting {
  ability: Ability;
  /** Slots of each spell level, by character level: {1: {1: 2, 2: 3}, 2: {3: 2}}. */
  slots: Record<number, ByLevel>;
  /** When spent slots come back. A Short Rest also covers a Long one. */
  restore: 'short' | 'long';
}

// Feature gains   spellcasting?: Spellcasting
// Choice gains    kind 'spell'; spells?: SpellFilter; book?: true; always?: true; free?: FreeCasting; optional?: true
// Option gains    level?: number; needs?: string (another option of the same choice); repeat?: number
// Effect gains
//   { kind: 'spells'; spells: Record<number, string[]>; free?: FreeCasting }   always prepared, from that level
//   { kind: 'spellAbility'; ability: Ability }                                  for the spells of the same feature
//   { kind: 'halfProficiency' }                                                 on skills he isn't proficient in
//   { kind: 'skillBonus'; skills: string[]; value: Amount }
//   { kind: 'size'; size: string }
//   and the bonus target 'saves', which adds to all six saving throws
// Tracker.shortRest and longRest also take { byLevel: Record<number, number | 'all'> }

export interface SheetSpell {
  /** Unique on the sheet: the source's key and the spell's id. */
  key: string;
  spell: Spell;
  /** The feature or option it comes from. */
  from: string;
  /** null while its ability is still to choose. */
  ability: Ability | null;
  dc: number | null;
  attack: number | null;
  always: boolean;
  free?: 'atWill' | { key: string; max: number | null; used: number };
}
export interface SheetCasting {
  key: string;
  sourceName: string;
  ability: Ability;
  dc: number | null;
  attack: number | null;
  restore: 'short' | 'long';
  slots: { key: string; level: number; max: number; used: number }[];
}
// Sheet gains  castings: SheetCasting[]; spells: SheetSpell[]; book: Spell[] (in the book, not prepared)

// slots.ts: FULL_SLOTS, HALF_SLOTS, PACT_SLOTS: Record<number, ByLevel>
```

Rules the types leave open:

- **Keys.** A slot is `${itemId}:${featureId}/slots-${level}` in `trackersUsed`, and a free casting is `${itemId}:${featureId or choice key part}/free-${spellId}`. `/` can't be in a homebrew id, so neither can clash with a tracker.
- **Ability.** A spell uses the `spellAbility` of its own option if there is one, then of its feature, then of the item's `spellcasting`, then of the class's.
- **Order in `resolve`.** Book choices, then the spells effects grant, then picks that are `always` prepared, then other spell choices, then those `among: 'known'`. The last kind grants nothing: it only marks a spell he has.
- **Repeats.** Prepared and known spells form one group, as skills do: one he already has is unavailable elsewhere. The book is its own group.
- **`optional`** choices never make a hole. **`repeat`** lets one option be picked that many times, and multiplies the count of its own choices.
- **An option below its `level`, or whose `needs` isn't picked,** is offered but unavailable, and a stored pick of it doesn't count.

- [ ] **Step 1: Write the failing tests**, with small made-up content:
  - Save DC: a level 5 caster with Intelligence 18 has DC 15 and attack +7 (`DESIGN.md` section 11). With the score missing, both are null.
  - Slots: `FULL_SLOTS` at level 3 gives four level 1 and two level 2. `PACT_SLOTS` at levels 1, 2 and 3 gives one level 1, two level 1, and two level 2 with no level 1.
  - `max: 'slots'` offers levels 1-2 at level 3. From level 3 to 1, picks of level 2 stop counting; back at 3, they return.
  - Spent slots stored above the maximum are clamped. A Long Rest clears them all, a Short Rest only those with `restore: 'short'`.
  - A spell always prepared, and picked before: the pick doesn't count, and there is a hole of 1.
  - The same cantrip from a species with Charisma and a class with Intelligence: with the class's pick blocked, one entry with Charisma.
  - Lists by level; `also`; `schools`; `among: 'book'`; `among: 'known'` grants nothing; `optional` gives no hole.
  - Free castings: twice, by proficiency bonus, by level, at will, and what each rest restores.
  - `level`, `needs` and `repeat`; `halfProficiency` rounds down and skips proficient skills; `skillBonus` with a minimum of 1; a `saves` bonus; `size`; a tracker whose Short Rest restores nothing before level 5 and all from 5.
  - Unknown spell ids and lists in picks or effects are ignored.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The slot tables come from the page images of the Bard's, Paladin's and Warlock's tables. `spells.ts` holds the filter and the numbers; `choices.ts` only gains the passes.
- [ ] **Step 4: Give the Elf its spells.** Each lineage option gets a `spells` effect for levels 1, 3 and 5, the last two with `free` once per Long Rest, and each ability option a `spellAbility`. No id or text changes. Test: a level 5 High Elf has Prestidigitation, Detect Magic and Misty Step; one saved by the live version opens with its choices intact.
- [ ] **Step 5: `everyItem.test.ts`** checks that every spell id and list named in the content exists, and that every spell choice offers at least its count at every level.
- [ ] **Step 6: Run** `npm test` and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 7: Commit** `feat: spellcasting rules`

### Task 3: Spells on the sheet

**Files:**
- Create: `src/ui/spells/SpellsPanel.tsx`, `SpellPicker.tsx`, `SpellText.tsx`, `spells.test.tsx`
- Modify: `src/ui/SheetScreen.tsx`, `src/ui/ChoicePicker.tsx`, `src/styles/app.css`
- Test: `e2e/spells.spec.ts`

**Interfaces - Consumes:** `Sheet.castings`, `Sheet.spells`, `Sheet.book`, `ActiveChoice` with `choice.kind === 'spell'` and its options filled in.
**Produces:** `SpellText({ spell }: { spell: Spell })`, used by the printout and the spell form.

What it shows:

- **Panel "Spells"**, only when there is a casting or a spell. For each casting: `Spell save DC 15`, `Spell attack +7`, the ability, then each spell level with its slot tick boxes and `Back after a Long Rest`. Under each level are its spells, a row each: name, casting time, range, and `Concentration` or `Ritual` as words. `Always` marks those that don't count, and free castings have their own tick boxes. A tap opens the spell in full.
- With armour on that he isn't trained in: `You can't cast spells in armour you aren't trained in.`
- **Picker:** a search box by name; buttons for each spell level it offers; ticked spells first when it opens; each row has a `Read` button beside its tick box, so reading never picks. It says `3 of 6 chosen`.
- Unavailable rows say why: `Already have this`, `From level 5`, `Needs Pact of the Blade`.
- `repeat` options use the same − and + as ability boosts.

- [ ] **Step 1: Write the failing tests:** the numbers and boxes; ticking a slot saves; a rest clears it; search by part of a name, any case; the picker stops at the count; `Read` doesn't tick; rows say why they are off; a spell with a table shows a `<table>`; HTML in a spell's text shows as text.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Show at most 60 rows, then a `Show more` button, so a Wizard's list opens at once.
- [ ] **Step 4: Browser test** with an Elf, the only caster so far: at 800x1280, 1280x800 and 360 wide nothing overflows and every target is at least 44 px. Unit test the picker with all 339 spells on offer: no more than 60 rows are drawn at first.
- [ ] **Step 5: Run** `npm test`, `npm run build` and `npm run e2e -- --trace off`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: spells on the sheet`

### Task 4: Spells on paper, in backups and in copies

**Files:**
- Create: `src/ui/spells/PrintSpells.tsx`
- Modify: `src/ui/PrintSheet.tsx`, `src/ui/PrintButton.tsx`, `src/styles/print.css`, `src/homebrew/model.ts`, `src/homebrew/onSheet.ts`, `src/ui/homebrew/describe.ts`
- Test: `src/homebrew/model.test.ts`, `src/ui/PrintSheet.test.tsx`, `e2e/print.spec.ts`

**Interfaces - Produces:**

```ts
/** 2 if the item uses anything that version 1 can't hold, else 1. Every save and copy stamps it. */
export function versionFor(kind: HomebrewKind, item: Homebrew['item']): 1 | 2;
// Homebrew.schemaVersion: 1 | 2. parseHomebrew reads both, and calls 3 and up 'newer'.
```

- [ ] **Step 1: Write the failing tests:**
  - Every new field survives `parseHomebrew(copyOf(...))` unchanged, for a made-up caster that uses all of them.
  - `versionFor` gives 1 for every item the live version could make, and 2 with any new field. A stored version 1 record is read and saved back identical.
  - Hostile input is refused: a slot table with level 10, 1000 slots, a filter with a negative level, `__proto__` as a spell level, 201 spells in a list.
  - A copied class keeps the original's spell list.
  - A copy's labels no longer carry the original's name: a copied Rogue renamed `Toll Keeper` says `Toll Keeper subclass` and `Epic Boon`, not `Rogue subclass`. Copies already made keep theirs.
  - `Keep both` names the loaded one `Toll Keeper (2)`.
  - Print: slot boxes, DC, attack and each spell's name, level, time, range, components, `C` and `R` with a key; descriptions only with the box ticked; page 1 still ends in one page at level 20.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The spell page starts on a new sheet. The tick box is `Print the spell descriptions too`, beside the print button, only with spells on the sheet; it isn't saved. In the class form, a spellcasting part is listed in words with `You can't change this here yet, but it is kept.`
- [ ] **Step 4: Check with the live version** (build of `origin/main`): it refuses a backup holding a version 2 record with its "newer version" message, and nothing changes.
- [ ] **Step 5: Run** the unit tests beside the build and browser tests. Expected: PASS.
- [ ] **Step 6: Commit** `feat: spells in print and backups`

### Task 5: The Bard, and release 1

**Files:**
- Create: `src/content/srd52/classes/bard.ts`, `bard.test.ts`
- Modify: `src/content/index.ts`, `src/content/srd52/shared/epicBoons.ts`, `src/content/srd52/shared/tools.ts`, `src/content/published-ids.json`, `README.md`

**Content** (SRD pages 31-36). How each part that isn't plain text is expressed:

| Feature | Expressed as |
|---|---|
| Spellcasting | `FULL_SLOTS`, Charisma; choices `cantrips` and `prepared`, counts from the table |
| Bardic Inspiration | tracker, Charisma, at least 1; the die as a column |
| Font of Inspiration | the tracker's Short Rest: all, from level 5 |
| Jack of All Trades | `halfProficiency` |
| Expertise | two at level 2, two more at 9 |
| Magical Secrets | from level 10, `prepared` also draws on the Cleric, Druid and Wizard lists |
| Words of Creation | `spells` effect with Power Word Heal and Power Word Kill |
| Lore: Bonus Proficiencies | three skills |
| Lore: Magical Discoveries | spell choice of 2 from the Cleric, Druid and Wizard lists, cantrip up to `'slots'`, `always` |
| Tools | three of the Musical Instruments |
| Epic Boon | the shared list plus Boon of Spell Recall, offered to classes with spellcasting only |

- [ ] **Step 1: Write the failing tests:** the whole table, all 20 rows; a level 1 Bard has 2 cantrips, 4 prepared spells and 2 level 1 slots, and at level 3 has 6 prepared of levels 1 and 2; the inspiration die and its Short Rest at levels 4 and 5; one finished Bard at levels 1, 5, 11 and 20, every number worked out by hand from the SRD in the test's comments; no holes left when all is chosen.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter the class.** Text word for word, except the parts that only concern multiclassing. Lock the ids.
- [ ] **Step 4: Browser test:** make a Bard, choose its spells by searching, spend and restore slots, reload offline, print, back up, clear, restore. The search box stays in view at the top of the picker while the list scrolls, with the window shortened to 500 px as a keyboard would.
- [ ] **Step 5: Run everything.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: the Bard`
- [ ] **Step 7: Release 1.** Whole-branch review, including a real update from the live version with characters and homebrew saved; one round of fixes; a pull request; publish under the owner's approval; check the live site offline.

# Release 2: The spellcasters

### Task 6: Cleric and Druid

**Files:**
- Create: `src/content/srd52/classes/cleric.ts`, `druid.ts` and their tests, `src/content/srd52/shared/beasts.ts`
- Modify: `src/content/index.ts`, `src/content/published-ids.json`

| Feature | Expressed as |
|---|---|
| Divine Order, Primal Order | a pick of one. Thaumaturge and Magician have a nested cantrip choice and a `skillBonus` (Wisdom, at least 1); Protector and Warden have training |
| Channel Divinity, Wild Shape | trackers by level: a Short Rest restores 1, a Long Rest all |
| Blessed Strikes, Elemental Fury | a pick of one |
| Life Domain Spells | `spells` effect at levels 3, 5, 7 and 9 |
| Circle of the Land Spells | a pick of one land, each option with its `spells` effect |
| Druidic | the language, and Speak with Animals always prepared |
| Known Forms | plain choice, 4, 6 and 8; each beast has a `level` from its Challenge Rating (1/4: 2, 1/2: 4, 1: 8), and those that fly have 8 |
| Natural Recovery, Divine Intervention | trackers |

- [ ] **Step 1: Write the failing tests**, as for the Bard: both tables in full; finished characters at levels 1, 5, 11 and 20; the extra cantrip from Thaumaturge and Magician; changing land changes the spells and leaves other picks alone; no beast is offered above its rating, and none that flies before level 8.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter both** from SRD pages 36-47, and the Beasts' names and ratings from "Animals". Lock the ids.
- [ ] **Step 4: Run everything**, then **commit** `feat: the Cleric` and `feat: the Druid`

### Task 7: Sorcerer and Wizard, and release 2

**Files:**
- Create: `src/content/srd52/classes/sorcerer.ts`, `wizard.ts` and their tests
- Modify: `src/content/index.ts`, `src/content/published-ids.json`, `README.md`

| Feature | Expressed as |
|---|---|
| Sorcery Points | tracker by level, all back after a Long Rest |
| Innate Sorcery | tracker, 2 |
| Metamagic | plain choice: 2, then 4 at level 10 and 6 at 17 |
| Draconic Resilience | `hpMax` and `unarmoredAc` bonuses, with Dexterity and Charisma |
| Draconic Spells | `spells` effect at levels 3, 5, 7 and 9 |
| Elemental Affinity | a pick of one damage type |
| Spellbook | choice `spellbook`, `book: true`: 6, then 2 more each level, up to `'slots'` |
| Copied into the book | choice `copied`, `book: true`, `optional`, up to 99 |
| Prepared spells | `among: 'book'` |
| Scholar | Expertise from six named skills, among those he is proficient in |
| Evocation Savant | `book: true`, `schools: ['evocation']`: 2 at level 3, one more with each new slot level |
| Spell Mastery | two choices, `among: 'book'`, level 1 and level 2, `time: 'Action'`, `always`, `free: 'atWill'` |
| Signature Spells | two level 3 spells, `among: 'book'`, `always`, free once per Short or Long Rest |
| Arcane Recovery, Overchannel | trackers |

- [ ] **Step 1: Write the failing tests**, as for the Bard, and: a level 5 Wizard with Intelligence 18 has DC 15; taking a spell out of the book also takes it from the prepared list, and putting it back restores it; the copied-spells choice never shows as still to choose; a Sorcerer's unarmoured Armour Class with a Shield.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter both** from SRD pages 64-70 and 77-82. Lock the ids. Expertise options limited to named skills need `Choice.options` to act as a filter when an `expertise` choice lists any.
- [ ] **Step 4: Browser test:** a level 20 Wizard, the longest spell page there is, on screen at 360 px and on paper with descriptions. Opening its spell list, and each letter typed in the search, takes under 200 ms with the processor slowed 4 times.
- [ ] **Step 5: Run everything**, then **commit** `feat: the Sorcerer` and `feat: the Wizard`
- [ ] **Step 6: Release 2**, as for release 1.

# Release 3: Everyone else

### Task 8: Paladin and Ranger

**Files:**
- Create: `src/content/srd52/classes/paladin.ts`, `ranger.ts` and their tests
- Modify: `src/content/srd52/shared/fightingStyles.ts`, `src/content/index.ts`, `src/content/published-ids.json`

| Feature | Expressed as |
|---|---|
| Spellcasting | `HALF_SLOTS`, from level 1, no cantrips |
| Lay On Hands | tracker, `perLevel: 5` |
| Fighting Style | the shared list plus one more option: Blessed Warrior or Druidic Warrior, with a nested choice of 2 cantrips |
| Paladin's Smite, Faithful Steed | `spells` effect, free once per Long Rest |
| Favored Enemy | Hunter's Mark, free by the table |
| Channel Divinity | 2, then 3 at level 11 |
| Oath of Devotion Spells | `spells` effect at levels 3, 5, 9, 13 and 17 |
| Aura of Protection | text, and a `saves` bonus of Charisma, at least 1 |
| Deft Explorer, Expertise | Expertise 1, then 2 more at level 9; two languages |
| Roving | speed bonus with `notHeavy` |

- [ ] **Step 1: Write the failing tests**, as for the Bard, and: a level 5 Paladin has 6 prepared spells of levels 1 and 2; all six saves rise at level 6; a Fighter isn't offered Blessed Warrior.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter both** from SRD pages 53-62. Lock the ids.
- [ ] **Step 4: Run everything**, then **commit** `feat: the Paladin` and `feat: the Ranger`

### Task 9: Warlock

**Files:**
- Create: `src/content/srd52/classes/warlock.ts`, `src/content/srd52/shared/invocations.ts` and their tests
- Modify: `src/content/index.ts`, `src/content/published-ids.json`

| Feature | Expressed as |
|---|---|
| Pact Magic | `PACT_SLOTS`, `restore: 'short'` |
| Eldritch Invocations | plain choice by the table; each with `level` and `needs` from its prerequisite |
| Agonizing Blast, Eldritch Spear, Repelling Blast | `repeat`, with a nested choice `among: 'known'`, naming the cantrips that deal damage (`also`, with no lists) |
| Lessons of the First Ones | one option for each Origin feat, so that it can be taken again for another |
| Pact of the Tome | nested choices: 3 cantrips and 2 level 1 rituals, from any list |
| Invocations that cast a spell | `spells` effect, free at will, or once per Long Rest as written |
| Mystic Arcanum | four features at levels 11, 13, 15 and 17, each a spell choice of level 6, 7, 8 or 9, free once per Long Rest |
| Magical Cunning, Dark One's Own Luck, Hurl Through Hell | trackers |
| Fiend Spells | `spells` effect at levels 3, 5, 7 and 9 |

- [ ] **Step 1: Write the failing tests**, as for the Bard, and: slots move from two of level 1 to two of level 2 at level 3; dropping Pact of the Blade also stops Thirsting Blade and Devouring Blade counting; prepared spells stop at level 5 while Mystic Arcanum gives level 6.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter it** from SRD pages 70-76. Lock the ids.
- [ ] **Step 4: Run everything**, then **commit** `feat: the Warlock`

### Task 10: Six species, two backgrounds, and release 3

**Files:**
- Create: `src/content/srd52/species/{gnome,goliath,halfling,human,orc,tiefling}.ts`, `src/content/srd52/backgrounds/{acolyte,sage}.ts` and their tests
- Modify: `src/content/srd52/shared/feats.ts`, `src/content/index.ts`, `src/content/published-ids.json`, `README.md`

| Part | Expressed as |
|---|---|
| Magic Initiate | `magicInitiate(list)`: 2 cantrips, 1 level 1 spell (`always`, free once per Long Rest) and the ability to use. Acolyte has the Cleric's, Sage the Wizard's |
| Human: Versatile | a pick of one Origin feat; Magic Initiate appears three times, once for each list |
| Skilled | three from all skills and tools |
| Human and Tiefling: size | a pick of one with the `size` effect; until chosen, the size is blank |
| Gnome: Forest Gnome | Speak with Animals, free by proficiency bonus |
| Tiefling | as the Elf: spells at levels 1, 3 and 5, and an ability |
| Goliath | a pick of one ancestry, with a tracker by proficiency bonus; Large Form as a tracker from level 5 |
| Orc | trackers for Adrenaline Rush (Short or Long Rest) and Relentless Endurance |

- [ ] **Step 1: Write the failing tests:** each one's text and numbers; the Tiefling table; an Acolyte Wizard has two abilities for two sets of spells; a Human with each Origin feat; the content now has 12 classes, 9 species and 4 backgrounds.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Enter them** from SRD pages 83-88. Lock the ids.
- [ ] **Step 4: Run everything**, then **commit** `feat: the rest of the species and backgrounds`
- [ ] **Step 5: Release 3**, as for release 1.

# Release 4: Your own magic

### Task 11: Make your own spells

**Files:**
- Create: `src/ui/homebrew/SpellForm.tsx`
- Modify: `src/homebrew/model.ts`, `src/homebrew/uses.ts`, `src/homebrew/onSheet.ts`, `src/content/index.ts`, `src/ui/homebrew/HomebrewScreen.tsx`, `HomebrewRoute.tsx`
- Test: `src/homebrew/model.test.ts`, `src/homebrew/uses.test.ts`, `src/ui/homebrew/spells.test.tsx`

**Interfaces - Produces:** `HomebrewKind` gains `'spell'`, with `item: Spell`, always `schemaVersion` 2.

- [ ] **Step 1: Write the failing tests:** a blank spell is a level 1 Evocation, cast as an Action; copy one to change; tick which classes can learn it, his own included; it then shows in those pickers, marked `Homebrew`; editing it changes the sheet; deleting it names the characters, leaves a hole, and restoring it fills the hole; a character's backup brings along the homebrew spells it knows; a file with a bad level, school or HTML is refused or shown as text.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the form: name, level, school, casting time, Ritual, range, components, duration, Concentration, who can learn it, and what it does, with a preview through `SpellText`.
- [ ] **Step 4: Run everything**, then **commit** `feat: make your own spells`

### Task 12: Make your own spellcasters

**Files:**
- Create: `src/ui/homebrew/SpellcastingEditor.tsx`, `SpellGrantEditor.tsx`
- Modify: `src/ui/homebrew/FeatureEditor.tsx`, `ChoiceEditor.tsx`, `EffectEditor.tsx`, `ClassForm.tsx`, `src/homebrew/usualParts.ts`
- Test: `src/ui/homebrew/class.test.tsx`, `e2e/homebrew.spec.ts`

- [ ] **Step 1: Write the failing tests:**
  - On a blank class, the ready-made part `Spellcasting` adds a level 1 feature with slots, a cantrip choice and a prepared-spell choice, which work straight away.
  - Slots offer `Like a Wizard`, `Like a Paladin`, `Like a Warlock` and `My own table`. The last opens on the numbers of the one before it.
  - `Which spells can they learn?`: the lists of any classes, single spells added by name, or both.
  - A subclass can have spellcasting where its class has none.
  - Any feature or trait can give a spell he always has, how often it is free, and from which level; or a pick of spells.
  - A bonus can go on the spell save DC or the spell attack.
  - A copied Wizard, Warlock and Bard open in the form with nothing marked as unchangeable except options with hidden parts, and saving without a change alters nothing.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `Add to this...` gains `Spells it always has` and `A pick of spells`. A class with no list chosen says `No spells to pick yet. Choose a list above.`
- [ ] **Step 4: Browser test:** from blank, make a Toll Keeper that casts from the Sorcerer's list and his own `Turnip Storm`, play it to level 20, print it, clear the data and restore it.
- [ ] **Step 5: Run everything**, then **commit** `feat: make your own spellcasters`

### Task 13: Documents, and release 4

**Files:** Modify `DESIGN.md`, `README.md`

- [ ] **Step 1: Bring the documents up to date:** the status, stage 3 as done in section 10, the forms and building blocks in section 6, the counts in the README, and the tablet checklist (pick spells by searching, spend and restore slots, print a spell page, make a spell).
- [ ] **Step 2: Commit** `docs: finish stage 3`
- [ ] **Step 3: Release 4**, as for release 1.
