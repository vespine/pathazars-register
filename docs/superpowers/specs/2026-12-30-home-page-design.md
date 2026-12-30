# The home page: design

**Why:** the home page is a plain list, and the child whom the app is for wants it to look like its story: Pathazar at his booth, and the adventurers on posters. He will draw Pathazar himself. Until then a generated picture stands in.

**Goal:** opening the app feels like arriving at the booth, and each character is a poster with a picture he chose.

**Not a goal:** new looks for the sheet, the forms or the paper copy; the picture on the sheet or on paper; drawing inside the app; making pictures with artificial intelligence. Any of these can come later.

**It has failed if** it is slower to get to a character than now, if a picture or a character is lost, or if the page needs rebuilding when his drawing is ready.

## Approaches

1. **One picture of the booth at the top, and a notice board of posters built by the app below.** The picture is one file with a short list of where its posters are, so his drawing replaces it without other work. **Chosen**, by the owner from a mock-up on 2026-12-30.
2. **The whole page as one picture, with the characters on it.** Only a few fit, and they are too small to tap on a phone.
3. **Booth, frog and posters each a separate drawing, put together by the app.** More flexible, but it asks him for several matching drawings. If he draws only Pathazar, he can be placed into the booth picture once, before it goes in the app.

## What he sees

**The booth** across the top, with the sign. In landscape it is smaller, with planks on both sides, so that posters show without scrolling. "Sign clearly. Mind the damp." stays, in small letters below. The name of the app stays "Pathazar's Register of Adventurers"; the sign names the booth.

**His own characters on the booth.** The six posters pinned to it show the pictures of his most recently changed characters that have one. The others keep the shadow figures in the drawing. They are decoration: too small to tap on a phone, so the posters below are what he taps.

**The notice board.** Two posters side by side on a phone, three or more on a tablet, slightly crooked:

- First an empty place: **Sign the register (new character)**.
- Then each character: picture, name, "Level 5 Dwarf Barbarian", and "1 hole to fill" or "No holes". A tap opens the character.
- **⋯** on each opens a box with the rest: **Add a picture** or **Change the picture**, **Take the picture off**, **Duplicate**, **Post a copy (backup)**, **Strike from the register (delete)**, and when it was last changed.

**Shadows.** A character without a picture has a shadow figure that suits the class: a warrior, an axe fighter, an archer, a mage, a sneak, a musician, or a plain cloaked traveller for the rest and for his own classes. A copied class has the figure of the class it came from.

**Adding a picture.** He picks a photo or an image, sees it on the poster, drags it into place, makes it bigger or smaller, and taps **Pin it up**.

**Below the posters:** Homebrew, Post a copy of everything (backup), Load a copy (restore), About. The backup reminder and any message are above the posters, where they are seen.

## Constraints

- Pictures never leave the device, except in a backup file that he makes. What is kept is a small new copy, without what a camera adds, such as the place.
- Pictures are in backups: all of them in a full one, and a character's own when it is posted alone. Restoring brings them back.
- Nothing about how characters and homebrew are stored changes. A picture that can't be read or saved never gets in the way of a character.
- Pictures in a loaded file are untrusted: only real, small JPEG images are accepted, and they are only ever shown as images.
- Works offline, the booth included. No new dependencies.
- Wording about losing data stays plain.
- All words on the posters can be read easily, everything to tap is at least 44 px, and it all works by keyboard and with a screen reader. The tilt goes for those who ask for less motion or higher contrast.
- The repository is public. The drawing in it will be too, and the child's name is never in the repository.

## Changing to his drawing

One picture, wider than tall (about 8 to 5), and where its posters are, if it has any. The steps are in the README.

## How we know it works

He opens it on the tablet, puts a drawing of his own on a poster without help, and says whether it feels like the booth.
