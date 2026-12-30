# pathazars-register
A whimsical, 5e compatible character sheet that fills itself in as you go, with homebrew classes welcome. Kept by a frog in a fence post.

It is a web app that installs on a tablet and works offline. Characters, homebrew and monsters, with their pictures, are kept only on the device they were made on. So far it covers levels 1 to 20, with nine species (Dragonborn, Dwarf, Elf, Gnome, Goliath, Halfling, Human, Orc and Tiefling), four backgrounds (Acolyte, Criminal, Sage and Soldier) and all twelve classes (Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock and Wizard). You can also make your own species, backgrounds, classes and subclasses under **Homebrew**, blank or copied from another. For a species, **Show me how** asks one simple question at a time. All the spells of the SRD are in it, to choose, read, cast and print. **Phineas's Monster Catalogue**, behind the sign on the first page, is for making up monsters: he asks six questions, and does the numbers. Each monster has a page for everyone and one for the Dungeon Master, and both can be printed. Making your own spells, and your own classes that cast them, comes next. `DESIGN.md` has the full plan.

Live address: <https://vespine.github.io/pathazars-register/>

## Install it on the tablet

1. Open the live address in Chrome while online.
2. In Chrome's menu, choose **Install app** or **Add to Home screen**.
3. Open it from its icon. From then on it needs no connection.

When a new version has been published, the app says so the next time it is opened, or returned to, while online. **Update** saves everything first and keeps the characters, homebrew and monsters. **Later** hides the message; the new version starts by itself once the app has been fully closed and opened again.

## Backup and PDF are different things

- **Post a copy (backup)** saves a file that **Load a copy (restore)** can bring back, on this device or another. **Post a copy of everything** takes all the characters, homebrew, monsters and pictures. A copy of one character brings its picture and the homebrew it uses. A copy of one monster brings its picture and both sides of its page, so give it only to a Dungeon Master. A file with pictures or monsters needs this version of the app or a newer one.
- **Print or save as PDF** makes a copy for paper. A PDF cannot be loaded back in.

Clearing Chrome's data erases the characters, homebrew and monsters, so post a copy of everything regularly.

Files made from purchased books are for private use. Never put them in this repository, which is public.

## Check it on the tablet

- [ ] Install it as above.
- [ ] Turn on aeroplane mode, open the app from its icon and build a character.
- [ ] Tap **Homebrew**, then **Show me how**. Make a species with the four steps, with one trait from **My own idea**, using the on-screen keyboard. The keyboard shouldn't hide what you are typing, and the tablet's Back button should go back one step.
- [ ] On the last step, tap **Make a character with it**. The new species and its traits should be on the sheet.
- [ ] Tap the sign for **Phineas's Monster Catalogue**, then **List a new monster**. Answer the six questions, with one thing from **My own idea** and a secret. Its page should open on the side for everyone, with nothing of the secret on it. Print that side.
- [ ] Tap **Homebrew**, then **Start with a blank form**, and give it a name, a speed and a trait. Then pick it for the character you built first. Its speed and trait should be on the sheet.
- [ ] In **Homebrew**, make a class: give it a name, tap **Subclass choice** and add a feature at level 1. Then make a subclass that belongs to it.
- [ ] Copy the Rogue (under Classes, **Copy one to change**), rename it and change one feature.
- [ ] Sign a new character, pick the copied class and set the level to 20. Fill in what is missing. Every feature should be there, with your change.
- [ ] In aeroplane mode, sign a Bard and pick the spells, searching for one with the on-screen keyboard. The keyboard shouldn't hide the spells it finds. Read a spell, tick a spell slot and take a Long Rest: the slot should be free again.
- [ ] Tap **Print or save as PDF** from the installed app and save a PDF, once for each character. The new species should be in the first, and nothing should be cut off in the second. If the print screen doesn't open, report it.
- [ ] On the home page, tap **⋯** on a poster, then **Add a picture**. Pick a photo, drag it into place and tap **Pin it up**. It should be on the poster and on the booth.
- [ ] On the home page, tap **Post a copy of everything (backup)** and check that the file is in Downloads.
- [ ] Delete the characters and the homebrew, then tap **Load a copy (restore)** and pick that file. All of it should be back, the picture too.
- [ ] Try it in portrait and landscape.

## Run it locally

Needs Node 22.

```sh
npm ci
npm run dev        # the app, without offline use
npm test           # unit tests
npm run build      # the finished site, in dist/
npm run e2e        # browser tests of dist/, so build first
```

The browser tests need Chromium once: `npx playwright install chromium`. To try offline use, build, then run `npx vite preview`.

## Changing the rules content

Each species, class and background has its own file in `src/content/srd52/`:

- `species/`, such as `dwarf.ts`
- `classes/`, such as `barbarian.ts`, which has its subclass too
- `backgrounds/`, such as `soldier.ts`
- `shared/`, for what several of them use: abilities, armour, Epic Boons, feats, Fighting Styles, invocations, languages, lineages, skills, spell slots, tools and weapons
- `spells.json`, all the spells, as printed

**Safe to change:** wording and numbers. A change reaches every character that uses the item. The exceptions are below.

**Never change:** ids, the short names after `id:`, such as `id: 'rage'`. In `shared/` they are the short lower-case names in quotes, such as `'club'`. Characters are saved with them, so a changed or removed id cuts a character off from what they chose. The name shown on screen is `name:` or `label:`, and that is safe to change, except a language's `name:`, which counts as an id too.

Also never:

- use an old id again for something else
- change `kind:`
- edit or delete `src/content/published-ids.json` by hand

Lowering `count:` or `maxEach:`, or raising a feature's `level:`, hides picks that characters have already made.

After any change, run `npm test` to see what fails. The list of published ids fails in only two ways:

- **“These were published, so saved characters may use them. Put them back”**: an id was changed or removed. Put it back as it was.
- **“New ids”**: something was added. Check the ids are right, then run `npm run lock-ids` and commit the changed list with the rest.

A wrong id that has not been published yet can still be corrected: undo the change to `published-ids.json`, fix the id, and run `npm run lock-ids` again.

Other tests check wording and numbers, and use the Dwarf, Soldier and Barbarian as examples. Changing those can fail elsewhere with “expected ... received ...”. If the new value is right, change the test to match, or ask Claude to.

To add a species, class or background, write its file and test, add it to the list in `src/content/index.ts`, and run `npm run lock-ids`. A new class needs a subclass.

## Changing the picture of the booth

The picture at the top of the home page is one file, and `src/ui/home/booth.ts` holds everything the app needs to know about it.

1. Make the new drawing a WebP picture, wider than it is tall (about 8 to 5), such as 1200 by 750, and at most 300 KB. The repository is public, so leave out names and anything else private.
2. Save it over `src/art/booth.webp`.
3. In `src/ui/home/booth.ts`, set `width` and `height` to its size in pixels, and `alt` to a sentence that says what is in it, for someone who can't see it.
4. In `posters`, list the posters in the drawing that the app may cover with his characters' pictures, in the order to fill them. `x` and `width` are parts of the picture's width, `y` and `height` parts of its height: a poster that starts 120 pixels from the left of a picture 1200 wide has `x: 0.1`. `tilt` is how far it leans, in degrees clockwise. If the drawing has no posters, write `posters: []`.
5. Run `npm run dev` and look at the page with a few pictures added. No edge of a drawn poster should show round a picture. Then run the tests.

## Changing the picture of Phineas's office

The picture at the top of the monster catalogue is `src/art/phineas.webp`, and `src/ui/monsters/office.ts` holds everything the app needs to know about it.

1. Make the new drawing as for the booth, and save it over `src/art/phineas.webp`. Nothing is pinned over it, so it needs no posters.
2. In `src/ui/monsters/office.ts`, set `width` and `height` to its size in pixels, and `alt` to a sentence that says what is in it.
3. The colours below it come from the drawing. If the new one has others, change them at the top of `src/styles/catalogue.css`.
4. Run `npm run dev`, look at the catalogue and a monster's page, then run the tests.

## Publishing

`.github/workflows/deploy.yml` runs every test on each push to `main`, then publishes the site to GitHub Pages. If a test fails, nothing is published. Pull requests to `main` are tested but not published.

One-time setup: in the repo's **Settings > Pages**, set **Source** to **GitHub Actions**. Then merge into `main`.

## Attribution

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The material has been adapted. This app is independent and unofficial, and is 5E compatible.
