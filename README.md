# pathazars-register
A whimsical, 5e compatible character sheet that fills itself in as you go, with homebrew classes welcome. Kept by a frog in a fence post.

It is a web app that installs on a tablet and works offline. Characters are kept only on the device they were made on. So far it covers levels 1 to 5 of one species (Dwarf), background (Soldier) and class (Barbarian). `DESIGN.md` has the full plan.

Live address: <https://vespine.github.io/pathazars-register/>

## Install it on the tablet

1. Open the live address in Chrome while online.
2. In Chrome's menu, choose **Install app** or **Add to Home screen**.
3. Open it from its icon. From then on it needs no connection.

When a new version has been published, the app says so the next time it is opened, or returned to, while online. **Update** saves everything first and keeps the characters. **Later** hides the message; the new version starts by itself once the app has been fully closed and opened again.

## Backup and PDF are different things

- **Post a copy (backup)** saves a file that **Load a copy (restore)** can bring back, on this device or another.
- **Print or save as PDF** makes a copy for paper. A PDF cannot be loaded back in.

Clearing Chrome's data erases the characters, so post a copy regularly.

## Check it on the tablet

- [ ] Install it as above.
- [ ] Turn on aeroplane mode, open the app from its icon and build a character.
- [ ] Tap **Print or save as PDF** from the installed app and save a PDF. If the print screen doesn't open, report it.
- [ ] Post a copy, delete the character and load the copy back.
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

## Publishing

`.github/workflows/deploy.yml` runs every test on each push to `main`, then publishes the site to GitHub Pages. If a test fails, nothing is published. Pull requests to `main` are tested but not published.

One-time setup: in the repo's **Settings > Pages**, set **Source** to **GitHub Actions**. Then merge into `main`.

## Attribution

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The material has been adapted. This app is independent and unofficial, and is 5E compatible.
