# Pathazar's Register of Adventurers: Design

A smart, 5e compatible character sheet.

Status: stages 1 and 2 are built, from the approved [stage 1 plan](docs/superpowers/plans/2026-12-26-stage-1-thin-slice.md) and [stage 2 plan](docs/superpowers/plans/2026-12-26-stage-2-homebrew.md). Each later stage still needs its own plan, agreed before building starts.

Items marked **[proposed]** were filled in while writing this up and have not been discussed with the owner. Raise any that look wrong.

## 1. What this is and why

A fifth edition character sheet that fills itself in as you make choices. Pick a species, class and level, and half the work is done. The app then prompts for whatever is still missing.

The second half of the idea is homebrew: if you want a class that doesn't exist, there is a form for it, and it then works like any built-in class.

The idea came from the owner's son, who will be the main user, on a Samsung tablet. He looked at D&D Beyond and felt it was like picking from pregenerated characters. **The app must feel like creating your own character, not choosing from a pool.** Use that to settle close calls.

### What already exists

- **D&D Beyond** has premade characters and a build-your-own mode. Users report that homebrew stops at subclasses, with no whole new classes. Not tested first-hand.
- **Borealis Builder** (Android, free, open source, offline) builds characters to level 20 and imports content files. Its store listing doesn't mention a simple form for inventing a class. Not tested first-hand.
- **Character Sheet** (seen on the Apple App Store) is built around homebrew, including custom classes. Android availability was not checked.

The gap to fill: a friendly sheet with an equally friendly homebrew class form.

## 2. Goals, non-goals and failure conditions

### Goals for version 1

1. A live sheet that updates with every choice, made in any order.
2. A "still to choose" list showing what is missing.
3. The free 5.5e content built in, levels 1-20.
4. Automatic maths, with a manual override on anything calculated.
5. A form for homebrew classes, subclasses, species and backgrounds.
6. Installs on a Samsung tablet and works offline, away from home.
7. Export and import, for backup.
8. Print or save as PDF, for a paper copy of a character.

### After 5.5e works

9. 2014 rules as a selectable edition. 5.5e stays the default.

### Not in version 1

- Accounts, logins, cloud sync or sharing between users
- A server or database
- An APK or app store release
- Automating unusual homebrew powers (see section 6)
- Multiclassing **[proposed]**
- Dice roller, combat tracker or other Dungeon Master tools. Making monsters is in: see section 3

### It has failed if

- It feels like choosing from a list of finished characters.
- It forces a fixed order, or blocks you until a step is complete.
- Homebrew content looks or behaves like a second-class option.
- He loses his characters.
- Text from the purchased books ends up in the public repo or site.

## 3. How it behaves

### The live sheet

- The sheet is the main screen, not the result of a wizard.
- Species, class, background, level and ability scores can be set or changed at any time.
- Everything that can be worked out is filled in immediately.
- Changing species, class, background or level hides the choices that no longer apply. They are kept, not deleted, so changing back restores them.

Rough layout, to be refined with the owner:

```text
+------------------------------------------------------------+
| Name: ____________   Level [ 3 ]        Edition: 5.5e      |
| Species [ Dwarf ]  Class [ Barbarian ]  Background [ ? ]   |
+----------------------+-------------------------------------+
| STR 16 (+3)          | STILL TO CHOOSE (3)                 |
| DEX 14 (+2)          |  > Background                       |
| CON 16 (+3)          |  > 1 more skill                     |
| ...                  |  > Subclass                         |
+----------------------+-------------------------------------+
| AC 15   HP 38   Prof +2                                    |
+------------------------------------------------------------+
| FEATURES                                                   |
|  Rage                 uses [ ] [ ] [ ]                     |
|  Unarmored Defense    (included in AC)                     |
+------------------------------------------------------------+
```

### Still to choose

- Lists each outstanding choice: skills, spells, ability scores, subclass, feats, equipment and so on.
- Tapping an item opens that choice.
- It is a reminder, never a gate. An unfinished character can still be saved and used.

### Automatic maths and overrides

- Calculates ability modifiers, proficiency bonus, saves, skills, hit points, AC, initiative, spell save DC, spell attack bonus and spell slots.
- Any calculated number can be overridden. An overridden value is visibly marked, shows the calculated value, and can be reset.

### Tracking during play

- Limited-use abilities get tick boxes, with the rests that restore them noted. A short rest and a long rest may restore different amounts.
- Current hit points and used spell slots can be tracked. **[proposed]**

### Multiple characters

- Save, open, duplicate and delete characters. Confirm before deleting. **[proposed]**

### The monster catalogue

A sign on the opening page leads to Phineas's catalogue of the monsters that he has made up. Each has a page with two sides, and each side can be printed.

- **For everyone:** its picture or a shadow figure, its name, what it looks like and Phineas's sales pitch. No numbers, and nothing that hints at a secret.
- **For the Dungeon Master:** its secret first, then a stat block as the SRD lays one out.

**Phineas has a few questions** makes one in six steps, for someone with only an idea: what it is, how big and how dangerous, what it does, what makes it special, whether it has a secret, and a look over it all. Every step can be skipped. **The whole form** is a second view of the same monster, with every part on one page.

- **Its danger gives its numbers.** They are worked out from it each time, and not stored. What he has set or written himself is stored, and is never changed for him.
- **A nudge** makes it a little tougher or weaker, and says what that did, such as "Hit Points 45, was 38".
- **Ideas** are ours, or reworded from the SRD. They are written without the numbers that the danger gives. Where a text leaves the number off after "Saving Throw: DC", "escape DC" or "successful DC", the page puts it in.
- **Phineas's remarks** compare it with the SRD's monsters of the same danger. They are never a rule, and nothing is refused.

The full design is in the [monster catalogue spec](docs/superpowers/specs/2026-12-30-monster-catalogue-design.md).

## 4. Rules editions

- **Default: 5.5e**, the common nickname for the 2024 rules. The family owns the current Player's Handbook, Dungeon Master's Guide and Monster Manual.
- **Selectable: 2014 rules**, built after 5.5e works.
- Every piece of content carries an edition tag from day one, so 2014 can be added without a redesign.
- Each character belongs to one edition. Content from different editions isn't mixed in version 1. **[proposed]**
- Until 2014 exists, don't show a selector that does nothing.

Differences the data model must allow for:

| | 5.5e (2024) | 2014 |
|---|---|---|
| Ancestry | Species | Race, some with subraces |
| Ability score boosts | From background | From race |
| Subclass chosen at | Level 3 for every class | Level 1, 2 or 3, depending on class |

## 5. Built-in content and licensing

This is a practical reading, not legal advice.

### The source

Use only the System Reference Documents (SRDs), published by Wizards of the Coast under Creative Commons Attribution 4.0 (CC-BY-4.0):

- **SRD 5.2.1** for 5.5e
- **SRD 5.1** for 2014

They may be used, adapted and published with attribution, and the licence cannot be revoked. This is a licence, not a "fair use" argument. Source: https://www.dndbeyond.com/srd

### What 5.5e includes

| | Free SRD: may bundle | Player's Handbook |
|---|---|---|
| Classes | All 12 | 12 |
| Subclasses | 1 per class | 4 per class |
| Species | 9 | 10 |
| Backgrounds | 4 | 16 |

These counts were written from general knowledge. **Check them, and all rules data, against the SRD itself.** If they disagree, the SRD wins.

Also include the SRD's skills, feats, spells, weapons, armour and equipment, as far as the sheet needs them.

### Rules for the public repo and site

1. Bundle SRD content only. Do not fill gaps from memory, wikis, other apps or the purchased books.
2. Don't use the D&D Beyond Basic Rules. They overlap with the SRD but aren't under this licence.
3. Don't bundle non-SRD subclasses, book text, artwork or logos. The picture of the booth is the owner's, and the shadow figures were drawn for this app.
4. Show the attribution statement in the app and README. Copy the exact wording from the legal page of each SRD used, and note that the content has been adapted.
5. Don't put "D&D" or "Dungeons & Dragons" in the app's name. "5e compatible" is fine as a description. The name is **Pathazar's Register of Adventurers**.
6. Directly after the attribution statement, add: "The material has been adapted. This app is independent and unofficial, and is 5E compatible." The SRD asks for no other attribution to its publisher, so the app and README name them nowhere else.

### Content from the books he owns

Owning the books doesn't allow publishing their content. He can type it in through the homebrew forms for his own use. It then stays on the tablet and in his own export files.

- User-entered content must never be uploaded by the app.
- Export files must never be committed. Add their file pattern to `.gitignore`.

## 6. Homebrew

### Principle

A class is mostly a table from level 1 to 20. The class form is that same table, blank. Built-in and homebrew classes use the **same data format and the same code**, and appear in the same pickers, grouped under "Included" and "Homebrew".

He can start blank, or **copy an existing one and tweak it**. A new idea must not need an app update: anything the app can't calculate is still written down, shown and tracked.

### Nothing is required

A form saves as he types, like the sheet. A blank name shows as "Unnamed species", "Unnamed background" and so on, and a blank class starts with a d8 Hit Die. Nothing is refused for balance: the limits are only there to stop mistakes and damaged files.

### The forms

There is one for each kind:

- **Species:** name, description, creature type, size, speed and traits
- **Background:** name, description, three ability scores, two skills, tool, feat and choices of starting equipment
- **Subclass:** name, parent class, and features by level. It can be attached to any class, built-in or homebrew
- **Class**, on a level 1 to 20 table:
  - Name and description
  - Hit die
  - Saving throw proficiencies
  - Weapon and armour proficiencies
  - Skills: how many, and from which list
  - Features, each with a level
  - Custom trackers: a name, and how many uses at each level
  - Spellcasting: written as text, with counters for spell slots, until spells are added
  - Subclass level (3 by default in 5.5e)

The forms have hints: what each part is for, with real examples. A switch at the top turns them off, for every form on that device.

### The species guide

For someone with an idea and no knowledge of game design. **Show me how** asks one simple question at a time, in four steps: the idea, the body, what makes it special, and a look over it all. It is a second view of the same record as the form, so what it makes is ordinary homebrew, and either can be used at any time.

- **Ideas** for traits are ready to tap, those that fit his own words first. They are our own, or reworded from the SRD, and are called ideas, not rules.
- **My own idea** makes a trait from four short questions.
- **How often** has three answers, each with what it suits: always, a few times a day, once a day.
- **The look over** compares it with the included species in a friendly way. It refuses nothing.

Only the record is stored. The tags he taps, and an idea of his own that he hasn't added yet, last until the app is closed. The full design is in the [species guide spec](docs/superpowers/specs/2026-12-29-species-guide-design.md).

### The background guide

The same, for what someone did before they went adventuring, in five steps: the story, what they got good at, what it made of them, what they packed, and a look over it all.

- **Cards** say what each skill, tool, ability and knack (the rules' feat) is for in play. Those that suit the old life come first. When he has as many as a background gives, a tap on another says so.
- **A shop** sells things for 50 GP, at the SRD's prices, in whole gold pieces. What costs less is sold as several together. He adds one thing of his own, for nothing.
- What he buys is kept only as the text of the equipment, just as the included backgrounds have it. Text that the shop couldn't have written is his own, and the shop leaves it alone unless he asks for the shop.
- What the guide doesn't know, such as a tool that is chosen on the sheet, stays as it is.

The full design is in the [background guide spec](docs/superpowers/specs/2026-12-30-background-guide-design.md).

### Building blocks

A trait, feat or feature is a name and a description, with any of these added:

| Block | Example | What the sheet does |
|---|---|---|
| Limited uses | Rage | Shows tick boxes and what a short or long rest restores |
| A counter | Points that build up in a fight | A number to move up and down |
| A number bonus | +1 Armour Class while wearing no armour | Works it into the number |
| Training | A skill, saving throw, armour, weapon, tool or language | Marks him as proficient |
| A pick from a list | Fighting Style | Adds it to "still to choose" |
| Something that grows with level | 1d6, then 2d6 at level 5 | Shows the value for his level beside the name |

With nothing added, it is just the text.

### How clever it gets

Start basic:

- Simple number bonuses, such as "+2 AC at level 3", calculate themselves.
- Limited-use abilities get tick boxes.
- Anything stranger, such as "steals shadows to power spells", is text, plus a tracker if useful.

Don't build a scripting language or a general rules engine. Built-in features that need a special formula can use a small fixed set of named effects. **[proposed]**

### Editing and deleting

Editing homebrew updates the characters that use it. Deleting something in use names the characters and asks first. They keep everything else they chose, that part shows as missing, and it comes back if the homebrew is restored from a backup.

## 7. Platform, hosting and storage

### Decided

- **Device:** a Samsung (Android) tablet. Design for touch, in portrait and landscape.
- **Form:** an installable web app (PWA), added from Chrome with "Install app" or "Add to Home screen".
- **Offline:** fully usable after the first load.
- **Hosting:** free static hosting over HTTPS. GitHub Pages is the first choice; Cloudflare Pages is the alternative.
- **Data:** characters, homebrew, monsters and pictures are stored on the tablet only. No server, no login.

### Protecting his data

- Clearing Chrome's data would erase his characters. Say so plainly in the app.
- Export everything, or one character, to a file. Import must restore it, including any homebrew the character uses and the pictures.
- A picture is kept beside its character, not in it, as a small new copy without what a camera adds. One that can't be read or saved never gets in the way of the character.
- Validate imported files and treat their contents as untrusted. Never render imported text as HTML, and accept only small JPEGs of the app's own size as pictures.
- Ask the browser for persistent storage.
- Remind him to export if there are changes since the last backup.
- Put a version number in saved data and exports, so later releases can migrate them.
- An app update must never wipe saved data.

### Privacy

- The free GitHub Pages plan needs a public repo, so include no names or personal details in code, sample data, commits or docs.
- Pictures he adds never leave the device, except in a backup file that he makes.
- No analytics, tracking or third-party requests at runtime. **[proposed]**

### Technology **[proposed]**

TypeScript and Vite, with a light UI library if it helps, and IndexedDB for storage. Keep rules calculations separate from the screens so they can be tested alone. Keep SRD content in data files, not in code.

## 8. Approaches considered

| Approach | For | Against | Outcome |
|---|---|---|---|
| Web app on static HTTPS hosting | Works anywhere, offline, free, easy to update, no server to secure | Data is tied to the browser, so backups matter | **Recommended** |
| Web app on the home Raspberry Pi | Already running other services | Only reachable at home; offline install needs HTTPS, which a plain `http://` page lacks | Rejected for now |
| Android APK, installed directly | Feels like a normal app | Slower to update, more tooling | Possible later, by wrapping the web app |

The home page has its own comparison in [its design](docs/superpowers/specs/2026-12-30-home-page-design.md): one picture of the booth with posters built by the app below it, rather than the whole page as one picture.

## 9. Name, characters and wording

### Name

- **Full title:** Pathazar's Register of Adventurers
- **Tablet icon label:** Pathazar
- **Icon idea:** a frog looking out of a hollow fence post **[proposed]**

### The idea

"Character creation" is on the wrong side of the fourth wall. In the story, adventurers sign on by entering their names in a register, and a frog keeps the book. The tone is whimsical, in the spirit of *Xanathar's Guide to Everything* and *Valda's Spire of Secrets*, but all names, text and art must be original.

### Pathazar the Unpostponed, Frog of the Post

- A frog who lives in a fence post, from a family in-joke about a real one.
- "Unpostponed" because he lives in a post, delivers the post and is never late.
- Pompous, precise and fond of correct paperwork, but on the adventurer's side.
- Don't mention or imitate Postman Pat in the app. That is someone else's character.

### Phineas, his clerk

- Looks after unfinished entries. The name nods to Phineas Gage, so he is relaxed about things with holes in them.
- He speaks in the "still to choose" list. Example: *"No background given. I've had worse gaps."*
- He also has a business of his own, which Pathazar needn't know about: the monster catalogue. *Slightly used. No refunds.*
- There he is a lizard who sells things from under his coat: relaxed, a little shady and very pleased with everything he is shown. He speaks in the headings, sales pitches and remarks. Whatever explains a rule is said plainly, and not by him.
- He is never unkind about what a child has made.

### Patamander, the cousin **[proposed]**

Keeps a rival register in a much nicer post. An occasional joke at most.

### Opening page

A picture of Pathazar at his booth, whose sign says "Pathazar's Registration Post", with *Sign clearly. Mind the damp.* below it. Under that is a notice board: an empty place to **sign the register**, then a poster for each character, with a picture he chose or a shadow figure that suits the class. The booth's own posters show the newest of his pictures. See [the design](docs/superpowers/specs/2026-12-30-home-page-design.md).

The other screens open with:

> **Pathazar's Register of Adventurers**
> *Kept by Pathazar the Unpostponed, Frog of the Post*
> *Sign clearly. Mind the damp.*

### In-character wording

| Function | Wording in the app |
|---|---|
| New character | Sign the register |
| Still to choose | Holes in the record |
| My characters | The roll |
| Homebrew class form | Register an unheard-of calling |
| Export a backup | Post a copy |
| Delete a character | Strike from the register |
| Monsters | Phineas's Monster Catalogue |
| New monster | List a new monster |
| The guide to a monster | Phineas has a few questions |

This document uses the plain names for clarity.

### Keep it usable

- Rules words stay as they are in the books: class, species, background, level and so on.
- Where a label could puzzle a new user, show the plain meaning beside it, such as "Post a copy (backup)". **[proposed]**
- Warnings about losing data are always in plain language. No jokes there. **[proposed]**
- Keep character comments short, and never let them block or slow down the sheet. **[proposed]**

### Rules terms

The owner last played in the AD&D days, so use current terms and explain them briefly where it helps.

| Older or informal term | Current term (5.5e) |
|---|---|
| Race | Species (still "race" when a 2014 character is open) |
| Special actions, extra abilities | Class features |
| Action | Only what you spend on your turn, alongside bonus actions and reactions |
| THAC0 | Gone |
| Low AC is good | Reversed: higher AC is better |
| Racial ability bonuses | Ability boosts come from background |

## 10. Suggested build order

Each stage should be usable, and tried on the actual tablet.

1. **Thin slice:** one species, one background and one class, with the live sheet, "still to choose", saving, simple export and import, printing (or saving as PDF), install and offline use. Done.
2. **Homebrew,** in two releases, because it proves the shared data format before all the content is entered. Done:
   - **Release 1:** species and background forms.
   - **Before release 2:** the Monk and Rogue at levels 1-5, the Dragonborn and Elf, and the Criminal.
   - **Release 2:** Fighter, levels up to 20 (for the Barbarian, Fighter, Monk and Rogue), and class and subclass forms.
3. **The rest of the 5.5e SRD content:** spells first, as the eight remaining classes all need them. Then those classes, and the other species and backgrounds.
4. **Guides and homebrew spells,** in this order: the species guide (built), then his try-out of it, then the background guide (built), then guides for subclasses and classes, then making his own spells.
5. **Overrides and other General feats.**
6. **2014 rules:** SRD 5.1 content and the edition selector.

Export and import must work before he relies on the app for a real character.

## 11. Version 1 is done when

- [ ] A character can be started from species, class or level, in any order.
- [ ] "Still to choose" is correct, and empties when everything is chosen.
- [ ] All 12 classes work from level 1 to 20, checked against the SRD.
- [ ] A new homebrew class can be made on the tablet, without help, and used straight away.
- [ ] An existing class can be copied and tweaked.
- [ ] Overrides work, are marked, and can be reset.
- [ ] The app installs on the Samsung tablet and works in aeroplane mode.
- [ ] Export, clear browser data, then import restores everything.
- [ ] "Print or save as PDF" gives a readable paper copy of a character.
- [ ] The app uses the name and in-character wording from section 9.
- [ ] The attribution is visible, and the repo holds only SRD content and original work.

### Example checks for automated tests

- A level 5 Barbarian with Constitution 16, using fixed hit points: 12 + 3, then 4 x (7 + 3) = **55 HP**. This leaves out species bonuses such as Dwarven Toughness.
- An unarmoured Barbarian with Dexterity 14 and Constitution 16: 10 + 2 + 3 = **AC 15**.
- A level 5 Wizard with Intelligence 18: 8 + 3 + 4 = **spell save DC 15**.

## 12. Still open

1. What class does the son want to invent first? Use it as the real test of the homebrew form.
2. What should it look like? Start from the whimsical register idea in section 9, and show him two or three options before settling on a style.
3. What do children make of Phineas's questions? Watch one make a monster without help, and see which step is slow and which ideas are never tapped.

## 13. First message for Claude Code

> Read DESIGN.md. Ask me about anything unclear, especially the [proposed] items, then write an implementation plan for stage 1 only. Don't write code until I approve the plan.

## 14. Later ideas

Not planned or built yet.

### AI features

Help with homebrew ideas and balance, and a portrait for a character. If they are ever added:

- They work online only. Everything else still works offline.
- They are optional.
- It is clear what is sent.
- They need a key or a small server.
- Age rules for the service used must be checked first.
