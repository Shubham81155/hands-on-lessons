# Hands-on lessons

Four interactive 3D lessons that run in the browser. You learn each idea by playing with it: land a rocket, insulate a house, grow a sunflower, or cut a sentence into the pieces an AI reads.

![The topic picker, listing the four lessons](docs/screenshots/home.jpg)

| Lesson | What it covers | Format |
|---|---|---|
| [Thermodynamics](#thermodynamics) | Temperature, the four laws, engines, fridges and boiling | 13 slides, 39 stars |
| [Laws of motion](#laws-of-motion) | Newton's three laws, momentum, turning and orbits | 13 slides, 39 stars |
| [Fibonacci](#fibonacci) | The series, the golden ratio and why sunflowers have spirals | Story in 8 parts |
| [How AI reads words](#how-ai-reads-words) | Tokens, byte pair encoding and why AI miscounts letters | Story in 8 parts |

## Run it

There is nothing to install or build. Serve the folder with any static web server:

```sh
git clone https://github.com/Shubham81155/hands-on-lessons.git
cd hands-on-lessons
python serve.py
```

Then open <http://localhost:8000>. (`python -m http.server` turns requests away when many arrive at once, which can stop slides from starting.)

You need a browser with WebGL and an internet connection, because Three.js, the fonts and the GPT-4 tokenizer load from CDNs. Use a server instead of double-clicking `index.html`: browsers restrict pages opened as files, so the topic picker can't fully connect to the lessons, and the physics slides show their simpler look.

## The lessons

### Thermodynamics

| | |
|---|---|
| ![A cutaway house on a snowy night](docs/screenshots/thermodynamics-house.jpg) | ![A hot-air engine with its pressure and volume plot](docs/screenshots/thermodynamics-engine.jpg) |
| **Heat always finds the gap:** insulate a house for one winter night | **No engine keeps it all:** run a Carnot engine between two temperatures |
| ![A glass pressure cooker full of potatoes](docs/screenshots/thermodynamics-cooker.jpg) | ![A power station feeding a city at dusk](docs/screenshots/thermodynamics-power.jpg) |
| **Squeeze the steam, cook faster:** cook potatoes under pressure | **Boss level:** keep a city lit until midnight |

### Laws of motion

| | |
|---|---|
| ![A rocket firing its engine above a landing pad](docs/screenshots/motion-rocket.jpg) | ![Cannonballs orbiting the Earth](docs/screenshots/motion-orbit.jpg) |
| **To go up, throw something down:** land a booster on its own thrust | **Fall forever and you are in orbit:** fire Newton's cannon |
| ![Two crash-test cars facing each other](docs/screenshots/motion-crash.jpg) | ![A rocket on its launch pad](docs/screenshots/motion-mission.jpg) |
| **A crash only swaps momentum:** change the masses and the bounce | **Boss level:** fly to orbit and home again |

### Fibonacci

| | |
|---|---|
| ![Garden beds sized 1, 1, 2, 3, 5 and 8](docs/screenshots/fibonacci-ratio.jpg) | ![A sunflower with spiralling seeds](docs/screenshots/fibonacci-spirals.jpg) |
| Fit garden beds together and find the golden ratio | Count the spirals in a sunflower you built |

### How AI reads words

| | |
|---|---|
| ![Words spelled out in letter tiles](docs/screenshots/tokenization-glue.jpg) | ![A sentence cut into GPT-4 tokens](docs/screenshots/tokenization-try.jpg) |
| Find the letters that belong together | Type your own sentence and see its GPT-4 tokens |

## How to play

- **Guess first.** Most physics slides ask for a prediction before the controls unlock. You can skip it.
- **Win stars.** Each physics slide has three goals, shown under the scene.
- **Move around.** In the physics lessons, use <kbd>←</kbd> <kbd>→</kbd>, <kbd>Page Up</kbd> <kbd>Page Down</kbd> or scroll. Drag a scene to look around it.
- **Leave a lesson.** Press <kbd>Esc</kbd> or **Topics**.

Stars, guesses and best scores are saved in your browser's local storage. **Clear all stars** on the topic picker resets them.

You can link straight to a lesson or slide by adding its id to the address, such as `#motion`, `#orbit` or `#strawberry`. The ids are listed in `DECKS` in [index.html](index.html).

## Project structure

```text
index.html            Topic picker; opens each lesson in a frame
thermodynamics/       Physics lesson: index.html, style.css, js/
motion/               Physics lesson: index.html, style.css, js/
  map-source/         Source used to draw the planet maps
fibonacci/            Story lesson in a single index.html
tokenization/         Story lesson in a single index.html
real/                 Realistic look: loader, models, textures, skies, Blender scripts
docs/                 Screenshots and design notes
```

It is plain HTML, CSS and JavaScript with [Three.js](https://threejs.org/). The tokenization lesson also uses [gpt-tokenizer](https://github.com/niieani/gpt-tokenizer).

### Inside a physics lesson

| File in `js/` | Job |
|---|---|
| `core.js` | Engine: rendering, slide navigation, sliders and plots |
| `game.js` | Stars, guesses, best scores and sound |
| `places.js`, `scenery.js` | The backdrop behind each scene |
| `looks.js` | Which realistic place each slide stands in |
| `props.js` | Shared parts such as fire, metal and glass |
| Other files | The experiments, usually one per slide |

To add a slide, add a `<section>` with its id to the lesson's `index.html`, register the experiment with `Deck.scene({...})` in a new script, and add the id to `DECKS` in the root `index.html`. The comment at the top of `core.js` lists every scene option.

### The realistic look

All 26 physics slides use real materials, photographed surfaces and light, and soft focus. The place around each one, and some of the main objects, are Blender models. A slide starts with its simple look and changes over once its files arrive. If they fail to load, the simple look stays and everything still works. Slow computers get a lighter version; add `?level=1`, `2` or `3` to a lesson's address to try one.

To give a new slide this look, add a `Deck.room(id, 'workshop', { floor: -3 })` line to the lesson's `js/looks.js`. The rooms and places are listed in [real/rooms.js](real/rooms.js). For a slide with its own models, call `Deck.real(id, {...})` instead, as `cooker.js` does. The comment at the top of [real/stage.js](real/stage.js) lists the options. The Blender scripts are in `real/source/`, and the downloads they start from are listed in [real/CREDITS.md](real/CREDITS.md).

Each lesson keeps its own copy of the shared files. `game.js` and `places.js` are identical in both, so change them together.
