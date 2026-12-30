# The Background Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone who can say what a character did before adventuring finishes a background that works at the table, without help.

**Architecture:** As the species guide: a second view of the same record, opened through `RecordRoute`, with its content as data and its thinking in pure functions. `GuideRoute` picks the steps by the record's kind. The shop reads and writes the text of the equipment choice, so nothing new is stored.

**Tech Stack:** As before: TypeScript, Preact, Vite, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-30-background-guide-design.md`

## Global Constraints

- Everything in the spec's "Constraints".
- No change to `Homebrew`, `Background`, `Feature` or any stored shape. What the guide makes has the same `schemaVersion` that the form gives it.
- Rules facts and prices are checked against the PDF of SRD 5.2.1.
- Test homebrew is `Turnipfolk`, `Lamplighter` and `Toll Keeper`. None of the family's own homebrew goes in the repo, its names included.
- Text he typed is shown as text, never as HTML.
- At 360 and 800 wide: nothing scrolls sideways, everything to tap is at least 44 px high, and all of it works by keyboard.
- `playwright test --trace off`. Never "playwright install".

## Review Focus

1. A copy of the Soldier, whose tool is chosen on the sheet, and of the Acolyte, whose equipment the shop only partly knows: going through every step without tapping changes nothing. (Tasks 1 and 2)
2. He changes equipment text in the form, coins included, then returns to the shop: his words are there, unchanged. (Tasks 1 and 2)
3. A double tap, or a third skill, or a fourth ability: never something he didn't choose, and always a word about why. (Task 2)
4. A character already uses this background, and he changes its skills, abilities or feat: the sheet follows, and choices that still apply are kept. (Task 2)
5. Nothing typed, 200 letters, emoji, commas or `<b>` in the name, tool and keepsake. (Tasks 1 and 2)

## File structure

| File | Holds |
|---|---|
| `src/homebrew/guide/background/story.ts` | The ten tags, and the words that tap them |
| `src/homebrew/guide/background/{skills,abilities,tools,knacks}.ts` | What each is for, and the tags it fits |
| `src/homebrew/guide/background/shop.ts` | The goods, and equipment text to and from what he bought |
| `src/homebrew/guide/background/lookOver.ts` | The closing remarks |
| `src/ui/homebrew/guide/background/*.tsx` | `StoryStep`, `GoodAtStep`, `MadeOfStep`, `PackStep`, `BackgroundLookOver` |
| `src/ui/homebrew/guide/PickCards.tsx` | Cards to tap on and off, up to a number |

---

### Task 1: What the guide knows

**Files:** Create the files in `src/homebrew/guide/background/` and their tests. Modify `tags.ts` so that its matching of words serves both guides.

**Interfaces - Produces:**

```ts
// tags.ts
export function tagger<T extends string>(order: T[], words: Record<T, string>): (text: string) => T[];
// story.ts
export type StoryTag = 'fighting' | 'sneaking' | 'books' | 'making' | 'wild' | 'travel' | 'people' | 'show' | 'magic' | 'care';
export const STORY_TAGS: { id: StoryTag; name: string }[];
export const storyTagsIn: (text: string) => StoryTag[];
// skills.ts, abilities.ts, tools.ts, knacks.ts
export interface Offer { id: string; name: string; about: string; tags: StoryTag[] }
export const SKILL_OFFERS: Offer[]; export const ABILITY_OFFERS: Offer[];
export const TOOL_OFFERS: Offer[]; export const KNACK_OFFERS: Offer[];
/** Those that share the most tags first, otherwise in the order given. */
export function offersFor<O extends { tags: StoryTag[] }>(offers: O[], tags: StoryTag[]): { fitting: O[]; others: O[] };
export function knackOf(id: string): Feature;       // the included feat, as "Copy one to change" copies it
// shop.ts
export interface Good { id: string; name: string; price: number; about: string; tags: StoryTag[] } // price in whole GP
export const GOODS: Good[];
export const PURSE = 50;
export interface Pack { bought: string[]; keepsake: string }
export function packText(pack: Pack): string;       // 'Dagger, Rope, Traveler’s Clothes, a dragon’s milk tooth, 45 GP'
/** null when the text isn't one that packText could have written. */
export function packOf(text: string): Pack | null;
// lookOver.ts
export function lookOverBackground(b: Background): { id: 'skills' | 'tool' | 'abilities' | 'feat' | 'equipment' | 'nameless'; text: string; step: 1 | 2 | 3 | 4; fine: boolean }[];
```

- Skills and abilities are all of the library's; tools are all the included ones, a kind of Musical Instrument or Gaming Set each on its own; knacks are the six of `originFeats`. Names are read from the content.
- Goods: about 35, sold as the SRD sells them, several together where that makes the price whole ("2 Pouches", 1 GP). At least three for each tag, and none dearer than 25 GP. A tool he picked in step 2 is sold too, if it costs 50 GP or less.
- `packText` leaves out "0 GP". `packOf(text)` is a pack only if `packText` gives back exactly the same text.
- Remarks: 2 skills, 1 tool (or a tool to choose), 3 abilities, 1 feat and a choice of equipment are fine. Fewer: "Every included background gives 2 skills. You have 1." More, which only the form can make: "so this one may be stronger than your friends’."

- [ ] **Step 1: Failing tests.** Every id exists in the content; every tag has at least 3 skills or tools, 1 ability, 1 knack and 3 goods that fit; `packOf(packText(p))` equals `p` for packs with nothing, everything he can pay for, and keepsakes with commas and emoji; the equipment of the four included backgrounds is unchanged or `null`; a keepsake named as a good, or ending in "5 GP", is read back as it was or as `null`, never as something else; the species guide's tags match as before.
- [ ] **Step 2:** Check each price, and each `about` that states a rule, against the PDF. List them in the report.
- [ ] **Step 3:** Build it. Unit tests, build, commit.

### Task 2: The five steps

**Files:** Create the screens and their tests, `e2e/backgroundGuide.spec.ts`. Modify `GuideRoute.tsx`, `memory.ts`, `moving.ts`, `useRoute.ts` (steps 1 to 5; 5 opens 4 for a species), `OwnIdeaDialog.tsx` (words for a feat), `HomebrewScreen.tsx`, `BackgroundForm.tsx` or `HomebrewRoute.tsx`, `hints.ts` if a hint is reused, `DESIGN.md` section on homebrew, `README.md` if it names the guide.

**Interfaces - Consumes:** all of Task 1; `Cards`, `OwnIdeaDialog`, `useOneTap`, `HowOftenField`, `RecordRoute`.

```ts
/** Cards to tap on and off. With `most` on, the others can't be tapped, and `full` says why. */
export function PickCards(p: {
  question: string; note?: string; offers: { fitting: Offer[]; others: Offer[] }; moreName: string;
  picked: string[]; most: number; full: string; onChange(picked: string[]): void;
}): JSX.Element;
```

- What is picked is listed first and can be taken off there. "Take one off to swap it." shows when it is full.
- Skills, ability scores and equipment are written just as the form writes them: the same choice ids once made, labels that follow the name, and "50 GP" as the second choice.
- The first tap in the shop makes both choices of equipment. A first choice for which `packOf` gives `null` is shown in a text box as his own words, with **Use the shop instead**, which asks first if there are words.
- A feat that isn't one of the six shows as his own, with a button to it in the form. Picking another feat in place of one he has changed or made asks first.
- "Make a character with it" makes a character with only this background, and opens the sheet.
- The species guide's tests pass unchanged, other than for shared pieces that moved.

- [ ] **Step 1: Failing tests:** each line of the Review Focus; Back and Next, and Back by the tablet's button, through all five steps; closing the app half-way and returning.
- [ ] **Step 2: Failing browser test** by touch at 360 and 800 wide, offline: "Lamplighter" from the first tap to a character whose sheet has both skills, the tool, the feat, three abilities to raise and the pack.
- [ ] **Step 3:** Build it. Look at every step at both widths, with hints on and off in the form.
- [ ] **Step 4:** Unit tests, build, homebrew and guide browser tests, commit.

**Then:** one review of everything with a real update from the live version, one fix round, the full checks, publish. He tries it, and what he says comes before a subclass guide.
