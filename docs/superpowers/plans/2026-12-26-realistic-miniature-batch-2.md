# Realistic miniature, batch 2: the other 23 physics slides

**Goal:** every physics slide has the look the user approved in batch 1.
**Spec:** docs/superpowers/specs/2026-12-26-realistic-miniature-design.md
**Execution:** native, in one session. The user approved the look and asked for the rest. The house stays as it is.

**Approach:** the slides' own moving parts stay, with real materials put on them. Parts that look
too simple close up are rebuilt in Blender. Slides share surroundings, so there are fewer files.

## Global constraints
Those of batch 1: experiments, text, stars, guesses, sound and controls unchanged; CC0 downloads only,
listed in `real/CREDITS.md`; white text at 4.5:1 or better; 6 MB at most for one slide;
the simple look stays if files fail; the background colour still shows heat and speed.

## Review focus
- Going through a whole lesson: memory stays bounded and slides already seen still work.
- Parts created while an experiment runs (debris, thrown tools, sparks) match the new look.
- Colours that carry meaning (atom speed, heat, force arrows) stay as easy to tell apart.
- Labels over a brighter place stay readable.
- A slide left early, before its files arrive, does not disturb the next one.

## Tasks
1. [x] Shared: material helpers in `real/stage.js`, used by all groups.
2. [x] Classroom: `rest`, `all`, `boring`, `return`.
3. [x] Study and dining room: `cradle`, `cloth`.
4. [x] Kitchen: `phases`, `fridge`.
5. [x] Workshop: `zeroth`, `first`, `engine`.
6. [x] Laboratory and clock room: `temperature`, `second`, `third`.
7. [x] Sport: `coast` (ice rink), `bend` (race track).
8. [x] Machines: `sled` (desert track), `lift` (shaft).
9. [x] Launch and space: `rocket`, `space`, `orbit`, `mission`.
10. [x] `power` (city at dusk).
11. [x] Checks, credits, README, screenshots, before and after pictures.

## Checks
- Each slide: before and after picture, experiment run to its end, no console errors.
- All 26 slides in order in one page, then back to the first: no errors, memory does not keep growing.
- Phone 390 x 844, text contrast, frame time, light version, blocked files.
