# Topic places, batch 1: heat loss, pressure cooker, curling stone

**Goal:** three physics slides sit in a real place instead of on a flat colour.
**Spec:** docs/superpowers/specs/2026-12-23-topic-places-design.md
**Execution:** native, in one session. The folder is not a git repository, so there are no commits.

**Architecture:** one full-screen shader quad is drawn behind the 3D objects. It
blends up to two painted pictures by scroll position, tints them with the
existing heat or speed colour, and holds them back outside the scene area so
text stays readable. Slides with no picture keep the flat colour.

## Constraints
- three.js 0.147, no new dependencies, no image files; pictures are painted on a canvas at load.
- `js/places.js` is identical in both lessons, like `js/game.js`.
- Experiments, controls, stars, guesses, sound and text are unchanged.

## Interfaces
- `Deck.place(id, { at, paint(c, rnd) })` registers a picture. `at`: horizon as a
  fraction of the scene area's height. `paint` draws 2200 x 1200, with the horizon
  at y = 650 and the scene centred on x = 1150.
- `Deck.places(world)` returns `{ ready(id), draw(near, bg, W, H, sx, sy) }`;
  `near` is `[{ id, k, rect, off }]`.

## Tasks
1. [x] `js/places.js` in both lessons, and the hooks in both `js/core.js` files.
2. [x] `thermodynamics/js/scenery.js`: snowy street (`house`), kitchen (`cooker`).
3. [x] `motion/js/scenery.js`: ice rink (`coast`).
4. [x] Soft contact shadow under the hob so it stands on the counter.
5. [x] Checks below, then before and after pictures for the user.

## Checks
- No console errors on any of the 26 physics slides.
- White text has at least 4.5:1 contrast against the backdrop on the three slides.
- Phone size (390 x 844): the place lines up with the scene and text is readable.
- Between two slides the backdrop fades with no hard edge.
- Flick, flame and insulation controls still work.
- The backdrop colour still changes with heat and speed.

## Batch 2 (done)
The other 23 slides, in the same two `scenery.js` files. Shared brushes and the
classroom are in `places.js`. Standing objects get a soft shadow from `Deck.shade`.
