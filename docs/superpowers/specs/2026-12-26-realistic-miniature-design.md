# Realistic miniature look for the physics slides

Status: approved in conversation, 2026-12-26.

## Intent
Make the lessons feel real and hold learners' attention. (The "why" is our reading;
the user approved the design that stated it.) The user asked for Blender, PBR
materials, Pinterest and the full capability of Three.js, and allowed downloads.

## Goals
- Physics slides look like finely made scale models: real materials and lighting on
  the current friendly shapes.
- First batch: snowy house (`house`), pressure cooker (`cooker`), car crash (`crash`).
  The user judges the look before the other 23 physics slides are done.
- Main objects rebuilt in Blender: worn brick, clay tiles, wood grain; brushed steel
  and real glass; car paint with proper reflections.
- Flat backdrops on those slides become real 3D surroundings, softly out of focus.
- Lighting per slide, soft shadows, gentle glow on fire and lamps.
- Newer Three.js, with a lighter version on phones and slower computers.
- A small 3D object for each lesson on the topic picker.

## Non-goals
- No change to experiments, text, stars, guesses, sound or controls.
- Fibonacci and How AI reads words stay as they are for now.

## Anti-goals
- Labels, controls or white text becoming harder to read.
- Photorealism that distracts from the physics.
- Losing the meaning of the background colour (heat; speed).
- Slides that stutter or a lesson that waits on a long download before it can be used.

## Constraints
- Still a static site with no build step for the reader.
- Only CC0 downloads go in the repo, with their sources listed. Pinterest is for ideas
  only: no Pinterest image is copied or shipped.

## Approaches
1. **Realistic miniature (picked).** Real materials on the current shapes; stays readable.
2. Photorealistic. Closer to film, but slower, harder on phones, more distracting.

## Left to the builder
Model and texture formats, sizes, how effects are combined, how the lighter version is
chosen, and what shows while files load.
