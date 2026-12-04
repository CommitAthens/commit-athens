# Architecture and module contracts

IntoTheFrayme is an Electron app. One transparent, always-on-top, click-through window covers the primary display and draws everything on a single canvas. A small Swift helper reports window positions and moves the pointer.

Two characters:

- **Rogue** (id `rogue`, red `#ff3b3b`): passive-aggressive, smug, petty. Mocks the user, steals ghost files, vandalises the screen.
- **Good** (id `good`, blue `#3b9dff`): earnest, slightly over-helpful, loyal to the user. Defends files, repairs damage, gives real tips, apologises for the sibling. The good one gets as much screen time and as many lines as the rogue.

Both are original stick figures. Do not copy characters, names or art from any existing animation.

## Hard rules (every module)

1. **Sandbox only.** User files are reached only through `src/main/sandbox.js`, which exposes listing and stat and nothing else. No code anywhere deletes, moves, renames, writes or opens a user file. "Destroying" a file is an animation on a drawn copy (a ghost file).
2. **No input synthesis.** The app never clicks, types or presses keys for the user. The only pointer effect is moving the pointer, and only when the `mouseKick` setting is on.
3. **Renderer has no Node.** `contextIsolation` on, `nodeIntegration` off. Renderer talks to main through `window.frayme` (see `src/main/preload.js`).
4. **Secrets.** The API key lives in `.env` (gitignored). Never print it, log it, put it in a file that is tracked, or send it to the renderer.
5. **No build step.** Renderer code is plain ES modules loaded with `<script type="module">`. Main-process code is CommonJS. No bundler, no TypeScript, no new npm dependencies.
6. **Module boundaries.** `fs` may be imported only in `src/main/sandbox.js`, `src/main/store.js`, `src/main/env.js` and in `scripts/` and `test/`. `child_process` only in `src/main/helper.js` and `scripts/`.

## Coordinates

Screen points, origin at the top-left of the primary display, y down. The canvas covers the whole display, so canvas coordinates, window rects from the helper and the pointer position share one space. `stage.ground` is the y of the floor (bottom of the usable area, above the Dock).

## Renderer

```
src/renderer/
  index.html     overlay page
  stage.js       engine: loop, entities, tweens, particles, input      (done)
  rig.js         Stick class: skeleton, animations, speech bubbles
  props.js       ghost files, stash, trash can, fire, shredder, held items
  fx.js          fake dialogs, graffiti, dark-web panel
  hud.js         health bars, KO banner, betting, toasts
  sfx.js         synthesised sound effects
  director.js    scheduler, fight system, scenes
  scenes/*.js    one file per scene
```

### stage.js (exists, read it)

`import { stage, ease, Z, Aborted, rand, randInt, pick, clamp, lerp } from './stage.js'`

- `stage.add(entity, z?)`, `stage.remove(entity)`. An entity is any object with `update(dt)` and `draw(ctx)`; optional `z`, `visible`, `dead` (set `dead = true` to be removed).
- `stage.wait(sec)` and `stage.tween(obj, {field: value}, sec, easeFn?)` return promises. They reject with `Aborted` when the director cancels a scene. Never swallow `Aborted`; let it propagate.
- `stage.burst(x, y, opts)` particles, `stage.shake(mag, dur)` screen shake.
- `stage.addHit({ bbox: () => ({x,y,w,h}) | null, onClick })` returns a remove function. The overlay is click-through except while the pointer is over a hit region.
- `stage.onShake(cb)` fires when the user shakes the mouse. Returns a remove function.
- `stage.cursor` `{x, y, vx, vy, speed, down}`, `stage.world` `{windows, front, idleSec}`, `stage.w`, `stage.h`, `stage.ground`, `stage.time`, `stage.settings`.
- Layers: `Z.GRAFFITI 5, Z.PROP 10, Z.DIALOG 15, Z.STICK 20, Z.CARRIED 25, Z.FX 30, Z.HUD 50, Z.BUBBLE 60`.

Draw with the `ctx` you are given, in screen points. `stage` wraps each `draw` in `save`/`restore`.

### rig.js

```js
export class Stick {
  constructor({ id, color, accent, scale = 1 })   // id: 'rogue' | 'good'
  // state (plain fields, tweenable)
  x; y;            // feet position
  facing;          // 1 = right, -1 = left
  scale;           // 1 = about 110 px tall
  rotation;        // whole-body rotation in radians, around the hips
  alpha; visible;
  held;            // null | { draw(ctx, x, y, angle, facing) } drawn in the front hand
  expression;      // 'neutral' | 'smug' | 'angry' | 'happy' | 'sad' | 'shock' | 'dizzy' | 'sleepy'
  anim;            // name of the current animation

  // looping animations
  setAnim(name, { speed = 1 } = {})
  // one-shot animation; resolves when it ends, then returns to the previous loop
  play(name, { speed = 1 } = {})                       // -> Promise
  // walk/run along the current y to x; sets facing; resolves on arrival
  moveTo(x, { speed = 240, anim = 'run' } = {})        // -> Promise
  // parabolic hop to a point (platforms, window tops)
  jumpTo(x, y, { height = 140, duration = 0.55 } = {}) // -> Promise
  // ragdoll arc with spin, used for knockback and being flung
  flyTo(x, y, { height = 200, duration = 0.7, spins = 1.5 } = {}) // -> Promise
  // speech bubble; resolves when it disappears. ms defaults from text length.
  say(text, { ms, mood = 'normal' } = {})              // -> Promise; mood: normal | shout | whisper | think
  shutUp()                                             // remove the bubble now
  faceTo(x)                                            // turn toward a world x
  cancel()                                             // reject all pending promises with Aborted, clear bubble, idle

  handPos()  // -> {x, y} world position of the front hand (attach props here)
  headPos()  // -> {x, y} centre of the head
  bbox()     // -> {x, y, w, h} in world space

  update(dt)
  draw(ctx)        // body and held prop
  drawBubble(ctx)  // speech bubble only (the director draws it on Z.BUBBLE)
}
export const LOOPS;     // names accepted by setAnim
export const ONESHOTS;  // names accepted by play
```

Loops: `idle, walk, run, sneak, carry, guard, sit, sleep, cheer, cry, laugh, mop, spray, type, tug, dizzy, lie`.
One-shots: `punch, kick, uppercut, block, hit, knockdown, getup, taunt, facepalm, wave, point, shrug, highfive, grab, throw, stomp, bow, jumpjoy, tear`.

### props.js

Every class is a stage entity with `x, y, rotation, scale, alpha` and `bbox()`.

```js
export class GhostFile {            // a drawn copy of one sandbox file
  constructor({ name, x, y })
  attachTo(stick); detach();        // follow stick.handPos() while attached
  burn(); shred(); crumple();       // -> Promise, destruction animations, then state 'gone'
  restore();                        // -> Promise, sparkle back to pristine
  state;                            // 'ok' | 'burning' | 'shredded' | 'gone'
}
export class Stash {                // the sandbox folder, drawn as an open crate/folder on the floor
  constructor({ x, y, label, files })   // files: [{name}]
  take(name?)                       // -> GhostFile popped out of the pile (already added to stage)
  put(ghost)                        // -> Promise, ghost flies back in
  fortify(on)                       // show/hide a little fence + shield the good one builds
  count;
}
export class Destroyer {            // where the rogue takes files
  constructor({ kind, x, y })       // kind: 'trash' | 'fire' | 'shredder'
  consume(ghost)                    // -> Promise, plays the matching ghost animation
  cough()                           // -> GhostFile | null, gives the last one back (for rescues)
}
export class Tombstone { constructor({ x, y, text }) }
export class Sign { constructor({ text, color }) }      // usable as stick.held
export class Mop {}  export class SprayCan {}  export class Shield {}  export class Coffee {}   // usable as stick.held
```

### fx.js

```js
export class FakeDialog {           // a fake system alert drawn on the overlay
  constructor({ kind, x, y })       // kind: see FAKE_DIALOG_KINDS
  tear()                            // -> Promise, rips in half and falls off screen
  bbox(); progress;                 // progress bar runs by itself
}
export const FAKE_DIALOG_KINDS;     // e.g. 'system32', 'upload', 'update', 'panic', 'virus', 'ram', 'format', 'bsod'
export class Graffiti {             // drawn stroke by stroke as `progress` goes 0 -> 1
  constructor({ kind, text, x, y, color, size })
  progress;                         // tween this to draw it
  wipe(x, y, radius)                // erase around a point; `cleared` goes 0 -> 1
  cleared; bbox();
}
export const GRAFFITI_KINDS;
export class DarkWebPanel {         // parody shady marketplace listing the ghost files
  constructor({ x, y, files })
  open(); addBid(); seize();        // -> Promise each
  bbox();
}
```

### hud.js and sfx.js

```js
export class FightHud {             // two health bars with names, top centre
  constructor({ rogueName, goodName })
  set(side, hp);                    // side: 'rogue' | 'good', hp 0..100, animates
  show(); hide();                   // -> Promise
  ko(winner)                        // -> Promise, big banner
}
export class BetPrompt {            // "Place your bet" with two clickable buttons and a countdown
  constructor({ seconds })
  ask()                             // -> Promise<'rogue' | 'good' | null>
}
export class Scoreboard { set({ rogue, good, betsWon, betsLost }); show(); hide(); }
export function toast(text, { ms, x, y, color } = {})   // small floating caption
export function comicText(text, x, y, { color, size } = {})   // "POW!"-style pop

// sfx.js
export const sfx = { play(name, opts), setEnabled(bool) }
// names: punch, kick, whoosh, ko, pop, spray, ding, boo, cheer, tear, zap, fire, shred, slap, coin, alarm, jump, land, snore
```

## Main process

```
src/main/
  main.js        windows, tray, shortcuts, IPC            (owner: lead)
  preload.js     window.frayme bridge                     (done)
  env.js         loads .env into an object
  store.js       settings JSON in app userData
  sandbox.js     the only door to user files
  helper.js      talks to native/bin/frayme-helper
  context.js     polls the helper, builds the `world` object
  brain.js       LLM banter with canned fallback
  lines.js       canned line bank
native/helper.swift
src/settings/    settings window (html, css, js)
```

### sandbox.js

```js
validateRoot(dir)   // -> { ok: true, root } | { ok: false, reason }
createSandbox(dir)  // -> { root, name, list() }   throws if validateRoot fails
// list() -> [{ name, rel, ext, size, mtimeMs, isDir }]  max 200 entries, depth <= 2,
//           skips dotfiles and symlinks, never returns anything outside root
```

No function in this file writes, deletes, renames or reads file contents.

### helper.js and native/helper.swift

The Swift binary is a long-lived process: one command per stdin line, one JSON object per stdout line.

- `state` -> `{"windows":[{"id":1,"app":"Safari","title":"...","x":0,"y":25,"w":1200,"h":800}],"cursor":{"x":1,"y":2},"mouseDown":false,"screen":{"w":1512,"h":982}}` (front-to-back order, normal layer only, our own process excluded by pid passed as argv[1])
- `warp <x> <y>` -> `{"ok":true}` (moves the pointer; never posts a click or key event)

```js
startHelper()            // spawn; resolves when ready
getState()               // -> Promise<state>
warp(x, y)               // -> Promise<void>
stopHelper()
```

### context.js

```js
createContext({ helper, getSettings })   // -> { start(onWorld), stop(), latest() }
// world: { windows:[{id, app, title, x, y, w, h}], front:{app, title} | null,
//          idleSec, mouseDown, hour, appSwitches }
```

### brain.js

```js
createBrain({ env, getSettings })   // -> { banter(req), status() }
// req: { event, app, title, files:[name], file, winner, bet, score:{rogue, good}, idleSec, hour, extra }
// -> Promise<{ lines:[{ who:'rogue' | 'good', text }], source:'llm' | 'canned' }>
```

Events: `ambient, heist, file_roast, fight_start, rogue_wins, good_wins, fake_dialogs, graffiti, loiter_window, sleep_on_cursor, woken, auction, mouse_kick, user_slap, user_fling, user_highfive, good_tip, good_tidy, good_apology, bet_won, bet_lost, intro, outro`.

### IPC (see preload.js)

- main -> renderer: `cursor {x, y, down}`, `world`, `settings`, `files`, `command {type, name}`
- renderer -> main: `ready`, `mouse-capture bool`, `warp {x, y}`, `log`
- invoke: `banter`, `files:list`, `settings:get`, `settings:set`, `settings:pickSandbox`, `app:info`, `app:command`

### Settings

```js
{ sandboxDir: '', chaos: 2 /* 1..3 */, popMinSec: 20, popMaxSec: 60, mouseKick: false,
  sendTitles: true, useLLM: true, sfx: true, fakeDialogs: true, graffiti: true, bets: true }
```

## Dev tools

`npx electron scripts/snap.js <page.html> --at=500,2000 --out=/tmp/frayme-snaps/x` renders one of our own pages off-screen and writes PNGs you can open. It never captures the real desktop. Put test pages in `dev/`.
