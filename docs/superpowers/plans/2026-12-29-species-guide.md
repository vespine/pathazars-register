# The Species Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone with only an idea for a creature finishes a species that works at the table, without help.

**Architecture:** The guide is a second view of the same homebrew record, at its own address, opened through `RecordRoute` like the form, so saving, other windows and unsaved changes work as they do now. Its ideas are data: each builds an ordinary `Feature`. Matching, building and the closing remarks are pure functions.

**Tech Stack:** As before: TypeScript, Preact, Vite, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-species-guide-design.md`

## Global Constraints

- Everything in the spec's "Constraints".
- No change to `Homebrew`, `Species`, `Feature` or any stored shape. Everything the guide makes has `schemaVersion` 1.
- Rules facts come from SRD 5.2.1 only, checked against the PDF. Ideas are called ideas, never rules.
- Test homebrew is `Turnipfolk`, `Lamplighter` and `Toll Keeper`. None of the family's own homebrew goes in the repo, its names included.
- Text he typed is shown as text, never as HTML.
- At 360 and 800 wide: nothing scrolls sideways, everything to tap is at least 44 px high, and all of it works by keyboard.
- `playwright test --trace off`. Never "playwright install".

## Review Focus

1. He goes back and changes his mind: untaps a tag, takes an idea off, picks another size. Nothing he typed is lost, and nothing is added twice. (Task 3)
2. He opens the guide on a species made in the form or copied from an included one, with parts the guide doesn't know. They stay exactly as they are. (Task 3)
3. He leaves half-way, closes the app, and returns. (Task 3)
4. He types nothing, or 200 letters, emoji or `<b>`, in every box. (Tasks 2 and 3)
5. He edits an idea's words or uses in the form and returns to the guide: it is still his, and isn't put back. (Task 3)

## File structure

| File | Holds |
|---|---|
| `src/homebrew/guide/tags.ts` | The ten tags, and the common words that tap them |
| `src/homebrew/guide/ideas.ts` | The ideas, and `ideasFor` |
| `src/homebrew/guide/howOften.ts` | Always, a few times a day, once a day: words, examples, tracker |
| `src/homebrew/guide/ownIdea.ts` | Builds a `Feature` from the four answers |
| `src/homebrew/guide/lookOver.ts` | The closing remarks |
| `src/ui/homebrew/guide/GuideRoute.tsx`, `IdeaStep.tsx`, `BodyStep.tsx`, `TraitsStep.tsx`, `OwnIdeaDialog.tsx`, `LookOverStep.tsx` | The screens |
| `src/ui/homebrew/HowOftenField.tsx` | The three answers, in the guide and in the trait form |

---

### Task 1: "How often", and a trait form that explains itself

**Files:** Create `howOften.ts`, `HowOftenField.tsx` and tests. Modify `FeatureEditor.tsx`, `TrackerEditor.tsx`, `blocks.test.tsx`, `e2e/homebrew.spec.ts`.

**Interfaces - Produces:**

```ts
export type HowOften = 'always' | 'few' | 'once';
export const HOW_OFTEN: { id: HowOften; name: string; when: string; like: string }[];
/** undefined for 'always'. `name` is blank, so that it follows the trait's. */
export function trackerFor(often: HowOften): Tracker | undefined;
/** null when it is anything else, such as 3 uses. */
export function howOftenOf(tracker: Tracker | undefined): HowOften | null;
```

- `few`: `max: 'proficiencyBonus', shortRest: 0, longRest: 'all'`. `once`: `max: 1, shortRest: 0, longRest: 'all'`.
- Words, exactly: "Always" / "For small things." / "Like a Dwarf’s resistance to poison."; "A few times a day" / "For strong things, such as hurting enemies." / "Like a Dragonborn’s breath."; "Once a day" / "For lifesavers." / "Like an Orc who refuses to drop."
- Under "A few times a day": "2 times at level 1, and more as you go up levels. A Long Rest gives them all back."

- [ ] **Step 1: Failing tests.** `howOftenOf(trackerFor(x)) === x` for all three; the trackers of the Dragonborn's Breath Weapon and the Orc's Relentless Endurance read as `few` and `once`; the Orc's Adrenaline Rush (Short Rest), a counter, a tracker with a `note` and `max: 3` read as `null`.
- [ ] **Step 2:** In the trait form, "Limited uses" shows the choice of "A few times a day", "Once a day" and "Something else", with today's fields only under "Something else". A tracker already saved that reads as `null` opens with "Something else" chosen and unchanged. Switching to "Something else" and back changes nothing else in the trait.
- [ ] **Step 3:** Each offer of "Add to this..." says when to use it (Task 1b moves the example into its hint): Limited uses "Strong things get a limit. A Dragonborn can breathe fire only a few times a day."; A counter "For points that go up and down in a fight."; A number bonus "It changes a number on the sheet. A Dwarf has more Hit Points."; Training "You are good at a skill, or can use a tool. An Elf notices more than most."; A pick from a list "You choose one when you make the character. A Goliath chooses their giant."; Something that grows with level "It gets stronger. A Dragonborn’s breath does 1d10 damage, and 2d10 at level 5."
- [ ] **Step 4:** Unit tests, build, homebrew browser tests, commit.

### Task 1b: Hints on every form

**Files:** Create `src/homebrew/hints.ts`, `src/ui/homebrew/Hints.tsx`, `src/ui/hintsSetting.ts` and tests. Modify `fields.tsx`, `FeatureEditor.tsx`, `FeaturesEditor.tsx`, `LevelTable.tsx`, the four forms, `HomebrewRoute.tsx`, the stylesheets, `e2e/homebrew.spec.ts`.

**Interfaces - Produces:**

```ts
/** Where an example is: an included item, and one of its features. */
export interface Example { kind: HomebrewKind; itemId: string; featureId?: string; why: string }
export interface Hint { text: string; examples: Example[] }
export type HintId = 'traits' | 'creatureType' | 'size' | 'speed' | 'speciesChoices'
  | 'abilityScores' | 'backgroundSkills' | 'tool' | 'feat' | 'equipment'
  | 'hitDie' | 'saves' | 'weapons' | 'armor' | 'classSkills' | 'suggestedScores' | 'levels' | 'subclass' | 'parentClass'
  | 'uses' | 'counter' | 'bonus' | 'training' | 'pick' | 'grows';
export const HINTS: Record<HintId, Hint>;
// useHints(): [on: boolean, setOn: (on: boolean) => void]   on when nothing is stored or it can't be read
```

- An example names the included item and feature by id; its name and text are read from the content, so a hint can't disagree with it. `why` is the few words in brackets.
- Examples that must be there: traits: Dwarven Toughness, Luck, Breath Weapon. Counter: the Barbarian's Relentless Rage, the Cleric's Greater Divine Intervention. Uses: Breath Weapon, Relentless Endurance, Rage. Bonus: Dwarven Toughness. Training: Keen Senses. Pick: Giant Ancestry, Fighting Style. Grows: Breath Weapon, Sneak Attack. Hit Die: Wizard d6, Barbarian d12, with "Tougher classes have a bigger one."
- **See examples** opens a dialog with each example's name, whose it is and its full text, long ones folded as in the pickers.
- The switch is a button with `aria-pressed`, first on every homebrew form. Turning it changes nothing he has typed, and keeps the focus.
- The offers of "Add to this..." from Task 1 keep their one line with hints off, and get their example with hints on.

- [ ] **Step 1: Failing tests:** every example's ids exist; every part of the four forms has a hint; on by default, off is remembered after a reload and on the other forms; off leaves the form as it is today; a failing store leaves hints on; the setting isn't in a backup.
- [ ] **Step 2:** Check each `why` against the content it names.
- [ ] **Step 3:** Browser test by touch at 360 and 800 wide: each form with hints on fits, "See examples" opens and closes, and typing is not disturbed.
- [ ] **Step 4:** Unit tests, build, homebrew browser tests, commit.

### Task 2: The ideas and the thinking behind the guide

**Files:** Create `tags.ts`, `ideas.ts`, `ownIdea.ts`, `lookOver.ts` and tests, in `src/homebrew/guide/`.

**Interfaces - Consumes:** `HowOften`, `trackerFor`, `newInnerId`. **Produces:**

```ts
export type Tag = 'spooky' | 'made' | 'plant' | 'animal' | 'sneaky' | 'tough' | 'quick' | 'clever' | 'magical' | 'friendly';
export const TAGS: { id: Tag; name: string }[];
/** From whole words, in any case, with a plural s. In the order of TAGS. */
export function tagsIn(text: string): Tag[];

export interface Idea {
  id: string; name: string; tags: Tag[];
  /** One or two short sentences for the card. */
  about: string;
  often: HowOften;
  /** Such as 'a Dwarf’s Dwarven Toughness'. */
  like?: string;
  /** The rules text that goes on the sheet. */
  text: string;
  level?: number;
  effects?: Effect[];
  column?: Feature['column'];
}
export const IDEAS: Idea[];
/** Those that share the most tags first, otherwise in the order of IDEAS. */
export function ideasFor(tags: Tag[]): { fitting: Idea[]; others: Idea[] };
export function featureOf(idea: Idea): Feature;
/** The idea this trait came from: the same name, whatever else he has changed. */
export function ideaOf(f: Feature): Idea | undefined;

export type Does = 'hurt' | 'protect' | 'move' | 'know' | 'other';
export interface OwnIdea { does: Does; name: string; text: string; often: HowOften; effect?: Effect }
/** hurt and protect: 'few'. The others: 'always'. */
export function goodFor(does: Does): HowOften;
export function ownFeature(own: OwnIdea): Feature;

export interface Remark { id: 'count' | 'nameless' | 'limit' | 'speed'; text: string; featureId?: string; fine: boolean }
export function lookOver(species: Species): Remark[];
```

**The ideas.** (P) is Proficiency Bonus times per Long Rest (`few`), (1) once per Long Rest, and no mark is always. The implementer writes `about`, and `text` in full from this.

| Name | Tags | What it does | Like |
|---|---|---|---|
| Fearsome Face (P) | spooky | Bonus Action, one creature within 30 ft that sees you: Wisdom save, DC 8 + Charisma modifier + Proficiency Bonus, or Frightened until the end of your next turn | a Dragonborn's Breath Weapon |
| Creepy | spooky | Proficiency in Intimidation (`training`) | an Elf's Keen Senses |
| Night Eyes | spooky, animal, sneaky | Darkvision, 60 ft | an Elf's Darkvision |
| Perfectly Still | made, plant, sneaky | Unmoving, you look like an ordinary thing until someone looks closely | a Halfling's Naturally Stealthy |
| No Need to Breathe | made, spooky | You don't eat, drink or breathe | an Elf's Trance |
| Soft Landing | made, animal | Half damage from falling | |
| Patch Yourself Up (1) | made, tough | Bonus Action: regain 1d8 + your level Hit Points | an Orc's Relentless Endurance |
| Hard Shell | animal, made, tough | Without armour, Armour Class 13 + Dexterity modifier (`unarmoredAc`, base 13) | |
| Tough as Old Boots | tough, plant | +1 Hit Point per level (`hpPerLevel`) | a Dwarf's Dwarven Toughness |
| Poison Proof | tough, plant, made | Resistance to Poison damage | a Dwarf's Dwarven Resilience |
| Fireproof | magical, tough | Resistance to Fire damage | a Dragonborn's Damage Resistance |
| Frostproof | magical, tough | Resistance to Cold damage | a Dragonborn's Damage Resistance |
| Never Say Die (1) | tough, spooky | At 0 Hit Points but not killed outright, drop to 1 instead | an Orc's Relentless Endurance |
| Burst of Speed (P) | quick, animal | Dash as a Bonus Action | an Orc's Adrenaline Rush |
| Long Legs | quick, animal | Speed +5 (`speed`) | a Goliath's Speed of 35 |
| Climber | animal, sneaky, quick | A Climb Speed equal to your Speed | |
| Swimmer | animal | A Swim Speed equal to your Speed, and 15 minutes on one breath | |
| Take Wing (1), level 5 | animal, magical | Bonus Action: a Fly Speed equal to your Speed for 10 minutes | a Dragonborn's Draconic Flight |
| Claws | animal, spooky | Your Unarmed Strikes can deal 1d6 + Strength modifier Slashing damage | |
| Sharp Nose | animal, clever | Proficiency in Perception | an Elf's Keen Senses |
| Slip Through | sneaky, quick | Move through the space of a creature a size larger, without stopping there | a Halfling's Halfling Nimbleness |
| Light Feet | sneaky, quick | Proficiency in Stealth | an Elf's Keen Senses |
| Vanish (1) | sneaky, magical, spooky | Bonus Action: Invisible until the end of your next turn, or until you attack or cast a spell | |
| Puzzle Solver | clever | Proficiency in Investigation | an Elf's Keen Senses |
| Handy | clever, made | Proficiency with Tinker's Tools | |
| Stubborn Mind | clever, magical | Advantage on saves against Charmed | an Elf's Fey Ancestry |
| Brave Heart | friendly, tough | Advantage on saves against Frightened | a Halfling's Brave |
| Lucky | friendly, clever | Reroll a 1 on the d20 | a Halfling's Luck |
| Friendly Face | friendly | Proficiency in Persuasion | an Elf's Keen Senses |
| Helping Hand (P) | friendly, clever | Reaction, when a friend within 30 ft fails a D20 Test: they add 1d4 to it | |
| Talk to Animals (P) | friendly, animal, plant | Understand and speak with Beasts for 10 minutes | a Forest Gnome's Speak with Animals |
| Glow | magical, made | Bonus Action: shed Bright Light for 10 ft and Dim Light 10 ft further, or stop | |
| Mighty Breath (P) | magical, spooky | In place of one attack, a 15 ft Cone: Dexterity save, DC 8 + Constitution modifier + Proficiency Bonus, half on a success. 1d10, 2d10 at 5, 3d10 at 11, 4d10 at 17 (`column`). "Write what kind of damage it does." | a Dragonborn's Breath Weapon |
| Grabbing Roots (P) | plant, magical | When you hit with an attack roll, the target's Speed is 0 until the start of your next turn | a Goliath's Frost's Chill |
| Sun Eater | plant | An hour of sunlight is a day's food | an Elf's Trance |
| Prickly (P) | plant, animal, tough | Reaction, when a creature within 5 ft hits you: 1d6 Piercing damage to it | a Goliath's Storm's Thunder |
| Strong Back | tough, made | Count as one size larger for what you can carry | a Goliath's Powerful Build |

**The remarks** (`fine` is true for a pat on the back):

- `count`: 3 to 5 traits: "You have 4 traits. The included species have 3 to 5." (fine). Fewer: "You have 1 trait so far. The included species have 3 to 5." More: "You have 7 traits. The included species have 3 to 5, so this one may be stronger than your friends’."
- `nameless`, per trait: "One trait has no name yet."
- `limit`, per trait whose text matches `\b\d*d\d+\b`, that has no tracker, and whose text isn't that of one of our ideas word for word: "*Name* rolls dice and can be used all the time. Strong things usually have a limit."
- `speed`: over 35 or under 25: "The included species have a Speed of 30 or 35."

- [ ] **Step 1: Failing tests:** every idea's `like` names a real included species and trait; ids and names are unique; every tag has at least 5 ideas; each `featureOf` survives `parseHomebrew` unchanged at `schemaVersion` 1; `tagsIn('A GHOSTLY turnip')`, plurals, emoji and '' ; no word matches inside another ("catalogue" isn't a cat); 3 to 5 is really the range of the included species, read from the content; each remark, and none about limits for any included species.
- [ ] **Step 2:** Check each trait that is reworded from the SRD, and each number, against the PDF.
- [ ] **Step 3:** Unit tests, commit.

### Task 3: The guide on screen

**Files:** Create the screens in `src/ui/homebrew/guide/`, their tests and `e2e/guide.spec.ts`. Modify `useRoute.ts`, `App.tsx`, `HomebrewScreen.tsx`, `SpeciesForm.tsx`, the stylesheets.

**Interfaces - Consumes:** everything above, `RecordRoute`, `homebrewKeeper`, `withItem`. **Produces:**

```ts
// useRoute.ts
| { screen: 'guide'; id: string; step: 1 | 2 | 3 | 4 }
export const guideHref = (id: string, step?: number): string;   // '#/g/<id>/<step>'
```

- Each step is an address, so the tablet's Back button goes back one. An unknown step opens step 1. A record that isn't a species opens its form.
- The heading says where he is: "Step 2 of 4: The body". Each step has **Next** and **Back**, and **Open the whole form** as a link.
- `description` holds his sentence. Tags are `tagsIn(name + ' ' + description)`, plus what he tapped and less what he untapped; those two are kept in memory only.
- An idea counts as added when `ideaOf` finds it among the traits. Taking it off asks first if he has changed it.
- The traits that no idea matches are listed with "Your own", with a link to the whole form.
- Rules words in cards have a "What does that mean?" fold: Bonus Action, Reaction, Advantage, Resistance, saving throw, Long Rest, Proficiency, each one sentence, true to the SRD's glossary.

- [ ] **Step 1: Failing browser test:** by touch at 800 and 360 wide: Homebrew, "Show me how", make Turnipfolk (types "a grumpy vegetable", *Like a plant* is tapped for him), Small, two ideas and one of his own that hurts, take one off, leave, reload offline, return, finish, see the remarks, and find each trait on a character's sheet with the right tick boxes.
- [ ] **Step 2: Unit tests** for the five lines of Review Focus.
- [ ] **Step 3:** Build it. Look at every step at both widths, and fix what a ten-year-old would trip over.
- [ ] **Step 4:** Unit tests, build, whole browser suite, commit.

### Task 4: Playing it, words and documents

**Files:** Modify `LookOverStep.tsx`, `HomebrewScreen.tsx`, `DESIGN.md` (sections 6 and 10), `README.md`, `e2e/guide.spec.ts`.

- "Make a character with it" keeps a `newCharacter()` with this `speciesId` and opens the sheet.
- The Homebrew screen says in one line what each kind is: Species "What you are, like an Elf or a Dwarf."; Background "What you did before, like a Soldier."; Class "What you do, like a Wizard or a Rogue."; Subclass "Your own kind of a class, like a Thief is a kind of Rogue."

- [ ] **Step 1:** Failing tests for both, then build them.
- [ ] **Step 2:** Documents. In DESIGN.md, the order becomes: the species guide, then his try-out, then the other guides, then homebrew spells.
- [ ] **Step 3:** Whole suites, commit.

**Then:** one review of everything together with a real update from the live version, one fix round, the full checks, publish, and he tries it.
