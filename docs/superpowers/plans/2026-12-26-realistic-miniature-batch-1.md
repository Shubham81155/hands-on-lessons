# Realistic miniature, batch 1: heat loss, pressure cooker, crash, topic picker

**Goal:** three physics slides and the topic picker look like finely made scale models.
**Spec:** docs/superpowers/specs/2026-12-26-realistic-miniature-design.md
**Execution:** native, in one session. The user said to proceed, so there is no second approval.

**Architecture:** a slide can opt in to a second, realistic render path. Its group moves
to its own Three.js scene with a photographed sky for light, is drawn in linear HDR, and
goes through one finishing pass (soft focus, glow, tone mapping, text shading). Slides that
have not opted in keep today's path. An opted-in slide shows today's version until its files
have arrived, and keeps it if they fail.

**Tech stack:** Three.js 0.188 (modules, from the CDN), Blender 5.3 scripts, glTF.

## Global constraints
- Static site, no build step for the reader. No change to experiments, text, stars, guesses, sound or controls.
- CC0 downloads only, listed in `real/CREDITS.md`. Nothing from Pinterest is copied or shipped.
- Slides that have not opted in look the same after the Three.js update.
- White text keeps at least 4.5:1 contrast.
- Files for one slide: 6 MB at most.

## Review focus
- Files blocked or slow: the old look stays and every control works.
- Phone or weak graphics: the lighter version is used, chosen by size and by measured frame time.
- Swiping between an old-path and a new-path slide: no jump or hard edge.
- Pressing controls while the new look arrives: experiment state is kept.
- Reduced motion: scenes still hold still, and the new look still appears.

## Files
| File | Job |
|---|---|
| `real/three.js` | Loads Three.js and its loaders, sets `window.THREE` for the lesson scripts |
| `real/stage.js` | The realistic path: `Deck.real(id, opts)`, file loading, finishing pass, light version |
| `real/source/*.py` | Blender scripts that make the models |
| `real/assets/` | Models, textures and skies |
| `real/CREDITS.md` | Source and licence of each download |
| `*/js/core.js` | Hooks: which path draws a slide |
| `house.js`, `cooker.js`, `crash.js` | Opt in, and hand over the parts that are replaced |

## Interfaces
- `Deck.real(id, { sky, model, skyTurn, light, place(g, set) , dress(g, gltf) })` registers a slide.
- `Deck.stage(renderer, cam)` returns `{ ready(L), draw(list, bg, W, H) }`.

## Tasks
1. [x] Before pictures of all 26 slides. Update Three.js. After pictures match, no console errors.
2. [x] `real/stage.js`: second path, finishing pass, light version, fallback. Checked with files blocked.
3. [x] Pressure cooker: model, kitchen, light.
4. [x] Car crash: model that still crumples, test hall, light.
5. [x] Snowy house: model, street, light. Heat camera and all four insulation items still work.
6. [x] Topic picker: one small object per lesson.
7. [x] All checks below, README and credits, before and after pictures for the user.

## Checks
- No console errors on any of the 26 physics slides, or on the topic picker.
- Each review focus line above, tried in a real browser.
- Experiments: cook to done, crash at 0% and 100% bounce, one full night with insulation.
- Desktop 1280 x 720 and phone 390 x 844.
