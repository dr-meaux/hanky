# STORY: audit and implementation plan

This document puts the story package in [`docs/story/`](story/) into effect
for HANKY. The package is *HANKY-Masterpakket v2*, "design lock 2.0".

It has three parts:

1. **T00, the audit.** It describes the real code, with file and line
   locations, and records the test baseline.
2. **What is built now.** That is T01–T04: chapter 01's trial, silent,
   behind a switch. T05's shaft prototype and T06's finale prototype are
   described with their plans in Part 3, as built, behind `?proto=shaft`
   and `?proto=finale`. So are T07 (the lines), T09 (chapter 02), T10
   (chapter 03), T11 (chapter 04) and T12 (chapters 05 and 06).
3. **The plan for T05–T13.** It covers every remaining step and the gates
   P1–P4, each mapped onto the code that exists.

The package's own instruction is: "T00 uitvoeren… daarna alleen P1/kleinste
noodzakelijke storyhooks in kleine toetsbare commits. Geen volledige campaign
implementeren voordat P2/P3 de haalbaarheid aantonen." This branch does
exactly that, and the prototypes passed: all six chapters are now built
(T01–T04, T09–T12), silent, text first. What is left is the voice (T08)
and the full-campaign pass (T13).

Line numbers refer to this branch. Locations marked *(new)* were added by
this work.

---

## Part 1: T00, the audit

### What the game is, technically

- **Plain scripts with no build step.** `index.html` loads the files in
  `game/` in order. Each one is a global, or a UMD module where Node also
  needs it. The only dependency is `ws`, used by the server.
- **One shared simulation.** `game/sim.js` runs unchanged in the browser
  (solo play, client prediction) and in Node (the authoritative server,
  `server/index.js`). It ticks at 60 Hz and sends 20 Hz snapshots.
- **The rest of the client:**
  - `game/render.js`: raw WebGL1 and the HUD canvas.
  - `game/mesh.js`: the greedy voxel mesher.
  - `game/input.js`: keyboard, mouse with pointer lock, and touch.
  - `game/sound.js`: procedural WebAudio, with no audio files.
  - `game/net.js`: websocket client plus the `store` helper around
    localStorage.
  - `game/main.js`: screens, solo/online loops and tools.
- **PWA.** `sw.js` caches a versioned list of files; play alone works
  offline.

### Modes and where they live

| Mode | Where it starts | What drives it |
|---|---|---|
| Solo WAVES | `startSolo` `game/main.js:124`, world `mode:'coop'` | `stepWaves` `sim.js:1066` → `spawnWave` `:1082` (automatic) |
| Solo FREE | same, `mode:'free'`, three `bot:true` dummies | `think` `sim.js:740` (wander/hop) |
| Online CO-OP / FREE / VERSUS | `server/index.js:156` `createWorld({mode})`, `startMatch` | the same `step` `sim.js:407` on the server |
| **STORY** *(new)* | `startSolo` → `StoryPlay.start` `game/storyplay.js` | `Story.Runner` `game/story.js`, `mode:'story'` |

STORY is solo only. The server never creates a story world, and the network
protocol is unchanged.

### The things the story needs, found in the code

**Spawning, movement and terrain**

- **Player spawn and position.**
  - `makePlayer` (`sim.js:230`) places players with `spawnPoint` (`:268`),
    using `p.home` and then `nearHome` (`:293`): a random spot within ±3
    blocks.
  - Positions can be set directly; `teleport++` makes a predicting client
    snap.
- **Movement limits** (`movePlayer` `:370`, `climb` `:343`):
  - A 1-block step is climbed automatically.
  - One jump rises ≈2.3 blocks and a double jump ≈4.
  - Walls 3 high stop walkers until they dig, after 4 s stuck (`stuck`
    `:999`).
  - Players are 0.7 wide and 1.6 tall.
- **Terrain geometry and occupancy.**
  - `w.vox` is 128×96×128, accessed through `voxAt`/`solidAt`/`setVoxel`
    (`:73–108`).
  - `solidAt` treats outside the map as solid, giving the invisible walls.
  - `raycast` is at `:1254` and `topAt` at `:260`.
  - A tank-sized clearance query is a handful of `solidAt` calls over a
    small box; nothing like it exists yet (see T05).

**Combat and knockouts**

- **Shots.** `shoot` `:489` and `stepBullets` `:534`. Bullets hit players
  outside co-op (`ff = w.mode !== 'coop'`) and enemies always.
- **Slam.** `slam` `:663` hits players outside co-op, hits enemies, and
  carves a crater of radius 1.45.
- **Damage and KO.** `hurt` `:617` → `knockOut` `:639` → `respawn`
  `:652`. Spawn protection `protT` makes hits bounce off for 1.5 s.
  - Until this work, nothing recorded *what* hit something; the `fx`
    stream says who, not with what.

**Building and digging**

- **Dig.** `dig` `:1369` credits one block (`inv+1`) per block dug.
- **Build.** `build` `:1390` costs one block per cell.
- **The four pieces** are BLOCK/WALL/FLOOR/STAIRS (`PIECES` `:1284`).
  The client works out placement in `planFor` `main.js:684`.
- **Failure reasons.** The client knows them: not enough blocks in
  `doBuild` `main.js:710`, and nowhere to put it when `planFor` returns
  null.

**Enemies and waves**

- **Enemies.** `makeEnemy` `:852` makes any of the five kinds at any spot,
  and `killEnemy` `:911` is the only real defeat. Falling below −8 sets
  `dead` without a kill (`stepEnemies` `:936`).
- **Targeting.** `nearestUp` `:893` makes every enemy go for the nearest
  standing player, Gary included if he were there.
- **Waves.** `stepWaves` runs only when `w.mode === 'coop'` (`:432`). Any
  other mode gets no automatic waves without a code change.

**Hazards and loot**

- **Moles and chests.** `buryChests` `:792` and `buryMoles` are called
  from `createWorld` only when the world is generated. A world created
  from given voxels (`opt.vox`) gets neither.
- **Vents.**
  - They open from `w.shafts`, which `setVoxel` fills when a dig reaches
    the bedrock.
  - `stepShafts` `:1146` rolls them, `openVent` `:1153` places one, and
    `stepVents` `:1177` runs them.
  - The five kinds include `bath` (a hot spring) and `palm`.
- **Hearts.** `stepHearts` `:711` drops random hearts in every mode except
  co-op. Killed enemies drop one 28% of the time.
- **Chests.** `openChest` `:817` picks a random gun or skin. There is no
  fixed-loot chest (see T09).

**Presentation and persistence**

- **Skins.** `crown` exists, so Tready's crown needs no new pipeline.
- **HUD.**
  - `Render.banner`, `setHint`, `pop` and `feed` are on the HUD canvas.
  - Name tags use `p.name` (`render.js:970`).
  - The wave card is `o.wave` (`:1045`).
  - There is no dialogue panel, no NPC system and no story mode.
- **Camera.** It is a third-person orbit and pulls in in front of walls
  (`placeCamera` `render.js:411`).
- **Persistence.** `Net.store` (`net.js:16`) wraps localStorage but
  swallows write failures, so the story needs its own store to know when a
  save failed.
- **Offline.** `sw.js` caches the file list under a version; new files must
  be added there.

### What exists and what had to be added

| Need from the package | In the engine | Added for T01–T04 |
|---|---|---|
| Isolated STORY mode | no | `mode:'story'` world built from authored voxels; started and stopped by `StoryPlay` |
| Confirmed events: hit with attack kind, KO, respawn, jump 1/2, dig credit, defeat, despawn | partly (`fx` without attack kind, no jump/dig/respawn) | an optional `w.log`, null except in a story world: `hurt`/`knockOut` take a `kind`; `respawn`, `movePlayer`, `dig`, `killEnemy` and the −8 cull each push one line when `w.log` is set. The network and normal modes are untouched. |
| No random hazards in the trial | moles and chests are skipped for `opt.vox` worlds | `w.shafts = null` (one guard line in `stepShafts`), `w.heartT = Infinity` |
| Practice dummy | `bot:true` players | Gary is a non-bot player: he stands still, faces Hanky, can be shot at once (`protT = 0`), and comes back near his anchor by the engine's own respawn |
| Encounter with roster | waves only | the runner's encounter plus `makeEnemy` at authored spawns |
| Checkpoint | no | a copy of `w.vox` (1.5 MB), items, and Hanky's place and stock |
| Progress | `Net.store` (silent on failure) | `Story.Progress` under its own key `hanky.story` |
| Story words by cue id | no | `game/cues.js`, generated from `HANKY-Cues.csv` by `tools/cues.js` |

### Controls in the cue sheet, checked against the real bindings

Every control line used in the trial matches the bindings in
`game/input.js:166–186` and the touch buttons in `index.html`:

- **Desktop:**
  - WASD moves; the mouse (with pointer lock) or the arrow keys look.
  - Space jumps, twice for a double jump.
  - Holding the left button or F shoots or digs.
  - The right button or R slams or builds.
  - 1–5 or the wheel pick a slot; Q switches between fight and build.
- **Touch:** the left stick, dragging the right side, JUMP, holding
  SHOOT/DIG, tapping SLAM/BUILD, and tapping a hotbar slot.
- **Slot names:** the hotbar names (FIGHT, BLOCK, WALL, FLOOR, STAIRS)
  match "Select FIGHT", "Select BLOCK" and "Choose a build piece".

Nothing needed to change in the CSV. One gap: the sheet has no label for
*cancelling* a confirmation. The game uses `BACK`, kept as `Story.EXTRA.BACK`;
the designer has decided it stays that way (question 1 at the end).

### Test baseline

**Before any story code** (commit `55533f3`, headless Chromium with
SwiftShader):

| Suite | Result |
|---|---|
| sim: co-op / fight / dig, mesher | 70 / 45 / 39 PASS, mesher PASS |
| sockets: lobby, dig, fight, co-op | 22 / 19 / 31 / 21 PASS |
| browser: dig, fight, co-op, polish, sound | 18 / 37 / 24 / 36 / 7 PASS, no console errors |

The sim and mesher suites are now in the repository under `tests/` and run
with `npm test`. The socket and browser suites need a running server and
Playwright, so they stay outside the repository and are run by hand.

**After T01–T04:** see Part 2.

**Performance.** The phase 5 numbers stand as the baseline. On an emulated
Pixel 5 with 4× CPU throttle: AUTO 40 fps, LOW 53, HIGH 23–25. The story
world has not been measured on real devices; see A34 below.

### Risks found by the audit

- **Enemies chase the nearest player, Gary included.** In the trial Gary
  leaves at READY, before any enemy exists. Later chapters with Gary or
  Tready on screen during combat need them out of `w.players`, or a
  "not a target" flag in `nearestUp`.
- **Craters.** A slam carves terrain, so repeated slams can dig Gary into a
  pit. The trial detects this and offers RESET PRACTICE TARGET.
- **Brutes take the floor with them.** A brute's death carves radius 1.9
  (`killEnemy`). This matters for C06's ledges (risk R-ledges in the
  package).
- **Full remesh on restore.** A checkpoint restore remeshes the whole world
  through `Render.setWorld`: tens of milliseconds, acceptable for a retry.
- **Pointer lock.** Desktop buttons can only be clicked once the pointer is
  free. The main action has a key (ENTER), and modals free the pointer
  themselves.

---

## Part 2: what is built now (T01–T04)

### Files

**New files:**

- `game/story.js`: chapter 01, with no DOM, so it also runs in Node.
  - `buildC01(S)` authors the arena.
  - `observe()` turns one sim step's log into runner events.
  - `Runner` is the state machine, including the encounter.
  - `Progress` and the `dwell()` text timing are here too.
  - `handOff()` turns the trial's world into normal solo WAVES from wave 2.
- `game/storyplay.js`: the browser session.
  - Starts and stops STORY and carries out the runner's effects: spawn,
    checkpoint, restore, reset Gary, result.
  - Draws the story card and modal; ENTER presses the main button.
- `game/cues.js`: generated from the CSV, with all 213 cues and 20
  sequences.
- `tools/cues.js`: the generator and validator (`npm run cues`, and
  `--check` in tests).
- `docs/story/`: the package itself, as the source of truth. One designer
  decision has changed it since delivery: C01_H29 (see the wave 2 handoff
  below), recorded in `HANKY-Cue-Wijzigingen.json`.
- `tests/`: the runner (`run.js`), the sim baseline suites, and two story
  suites. Also the browser test of the trial (`browser-story.js`), run by
  hand.

**Changed files:**

- `game/sim.js`: the optional story log (seven one-line hooks), the
  `stepShafts` guard, and `log: null` on every world.
- `game/main.js`:
  - STORY joins the solo modes as the first button, hidden when
    `Story.FEATURES.story` is false or the URL has `?story=0`.
  - The step loop calls `StoryPlay.afterStep` after each sim step, only
    when the world has a log.
  - Build success and failure are reported.
  - `carryOn(w)` is the wave 2 handoff: the same world, the camera left
    where it is.
  - Any menu screen ends a story session.
- `index.html`, `game/style.css`: the STORY button, the story card and the
  modal.
- `sw.js`: v18-story, with the three new files cached; v19-wave2 for the
  wave 2 handoff.

### The trial as played

**The arena** is authored block by block and is the same every time:

- **The yard:** 21×24 blocks, sunk three below the ground at Y40.
- **Gary:** eleven blocks ahead of Hanky.
- **The ledge:** two high on the far side. One jump gets onto it, and the
  open ground is one auto-climbed step above. A double jump, stairs, or a
  dug step also work: any way up counts.
- **Beyond it:** the open ground, where four walkers come from the far
  side.
- **Turned off:** chests, moles, hearts from the sky and vents. A beaten
  walker can still drop a heart, which is the existing feature.

| State | Done when | On screen (cue ids) |
|---|---|---|
| MEET | walk within 5 blocks of Gary, or land a real hit on him | C01_H01, C01_H02/03 until moving or looking; "GARY · PRACTICE PARTNER" (M01_H18) over him and "Try it on me." (C01_G02) until the first shot knockout |
| SHOOT | Gary knocked out by Hanky's **shot** (not a slam, not anyone else) | C01_H04, C01_H05/06 |
| SLAM | a slam hit that does real damage to Gary | C01_H07, C01_H08/09 |
| TERRAIN | standing on the open ground **and** one block credited by DIG, in any order | C01_H10 with C01_H11/12 (hidden after a double jump), then C01_H13 with C01_H14/15 |
| PREPARE | READY (button or ENTER) | C01_H16, C01_H17/18, C01_H22 after 8 s with nothing built, M01_H05/H06 on a failed build |
| COUNTDOWN | READY, once: Gary leaves, HP to 100 once, a checkpoint is taken, *then* 10 s; START NOW cuts it short | C01_H23 `WAVE 1 IN {seconds}`, C01_H24 |
| WAVE_1 | exactly the four registered walkers beaten, Hanky standing | C01_H25 with the count left, C01_H26 |
| RESULT | committed once; progress saved | banner C01_H27; 1 s quiet (S04), "Is that all of them?" (G07), "That's all of those." (N16); modal with C01_H29, CONTINUE SURVIVING (C01_H28), MAIN MENU (M00_H14) |

Actions done early count, in any order:

- A slam before the shot keeps the slam.
- Open ground or a dig before the terrain step is kept.

There are three hints:

- "Need help?" (M01_H02) after 15 s of practice without progress.
- The FIGHT hint (M01_H03/04) after 6 s with a build piece in hand.
- The in-wave FIGHT hint (C01_H26), cleared by any hit.

**Practice controls:**

- **SKIP PRACTICE** asks first (M01_H12), then goes to PREPARE with no
  practice facts made up, and says the recap (M01_H15).
- **RESET PRACTICE TARGET** (M01_H07) appears when Gary is more than 7
  blocks from his anchor or more than 2.5 off the yard floor.
- **CONTROLS** lists the control lines for the device.

**Knockout, retry and restart:**

- A knockout in the wave holds Hanky down and shows KNOCKED OUT
  (M00_H11) with RETRY (M00_H12) and MAIN MENU.
- RETRY restores the checkpoint: the terrain *as it was at READY*, the fort
  included, with Hanky's place and stock.
- The restore bumps the epoch and goes back to the countdown.
- RESTART CHECKPOINT (M00_H09) asks first, with the warning text M00_H10.

**Rules that guard the result:**

- A knockout in the same sim step as the last kill is a retry, never a
  result. The runner judges each step as one batch.
- A partial spawn is cleared and tried once more.
- A kill that arrives before the spawn is acknowledged is kept.
- Kills of enemies not on the roster, duplicate kills, and enemies gone
  without a kill never count. A missing enemy brings up M01_H13.

**Wave 2 handoff: the same world.** This is the designer's decision, and it
is the package's own first choice: "same arena if reliable" (§5, the rules
for READY/START NOW). CONTINUE SURVIVING carries the trial's world on as
normal solo WAVES. C01_H29 now says so: "Continue from wave 2 in this
arena. Your fort stays."

- **What stays:**
  - the ground as it is: the fort, the holes, the craters;
  - Hanky where he stands, with the blocks he has left, and the score.
- **What goes:**
  - Gary, with the same burst as at READY;
  - the story session, its card and its log.
- **What comes back** (`Story.handOff`), exactly as WAVES has it:
  - The sim's own wave scheduler, and only that one; the story never ran
    one of its own.
  - Wave 1 counts as cleared. That means its +250, the heal, and chests and
    moles buried for the break.
  - The usual 8 s break, then wave 2: five enemies for one player, hoppers
    possible.
  - A shaft to the bedrock can open a vent again.
- **After the run:** AGAIN is a fresh WAVES, as from the menu.

**Progress.** It is stored as `{schemaVersion, campaignRevision,
completedChapterIds}` under `hanky.story`.

- A corrupt or blocked store is never fatal. If saving fails, the result
  says M01_H16.
- When C01 is done, the menu button reads REPLAY CHAPTER (M00_H15) for
  it. Since T09, the front screen then offers chapter 02 first.
- CONTINUE STORY (M00_H13) is only offered when C02 is installed. It is,
  since T09.

**Presentation is text only, which is T04's "silent" trial.** No voice and
no narrator sequences yet; that is T07. The only lines shown are those the
§5 contract makes part of the states:

- Gary's consent and name.
- The skip recap.
- The result exchange, shown without any audio gate.

### Test results after T01–T04

| Suite | Result |
|---|---|
| `npm test`: cue sheet check, mesher, sim co-op/dig/fight | 1 + 1 + 70 + 39 + 45 PASS, unchanged |
| `tests/story-runner.test.js` | 91 PASS |
| `tests/story-sim.test.js` (real sim + runner) | 35 PASS; 43 with the same-world handoff |
| sockets: lobby, dig, fight, co-op | 22 / 19 / 31 / 21 PASS, unchanged, against the changed sim |
| browser: dig, fight, co-op, polish, sound | 18 / 37 / 24 / 36 / 7 PASS, no console errors. In polish, one check was pinned to the old cache name `v17-polish`; it now accepts any newer version, and the cache is now `v18-story`. |
| browser: STORY trial, `tests/browser-story.js` (by hand) | 64 PASS, desktop and Pixel 5, no console errors; 69 with the same-world handoff, the other browser suites unchanged (18 / 37 / 24 / 36 / 7) |

### Acceptance tests touched by the trial

The package says a unit or mock test proves only the reducer and its
guards, not fun or devices. So nothing below is marked PASS in the
package's sense. These are automated headless results that make the
playtest worth running.

| Test | Covered by | Not covered yet |
|---|---|---|
| A01 enter/exit STORY | browser: Esc and menu end the session; the next WAVES and FREE start clean | 10× cycles, exit mid-countdown, leak measurement |
| A02 normal modes | sim and socket suites unchanged; browser: WAVES/FREE have no story log | VERSUS online after a story session |
| A03 partial spawn | runner: a partial spawn is cleared and retried | a bad level config |
| A05/A06 Gary shots and slams | runner and sim: slam-KO and stranger-KO don't count; slam before shot is kept; real respawn near the anchor | the greeting after respawn (T07) |
| A07 dig/build credit | sim: only `dig()` credits; runner: build success and failure | shooting terrain vs digging in the browser |
| A08 jumps | sim: one jump up the ledge; a double jump up a side wall | all four shapes placed in the yard |
| A09 skip | runner and browser: from MEET, no fake facts, recap | skip from each practice phase on a device |
| A10 READY/START NOW | runner: once each, a single spawn | spamming on a device |
| A11/A12 roster, ack, lost | runner | an enemy really stuck in the browser |
| A13 tie | runner: both orders in one step give a retry | |
| A14 retry | sim and browser: the fort survives; no enemies left; HP and stock restored | zero stock; a wall destroyed during the wave |
| A15 wave 2 | sim and browser: the same world goes on to wave 2 after the usual break; the fort, the blocks in hand and the score are kept; one scheduler; vents back | a long run past wave 2 on a device |
| A31 layout | browser: desktop and Pixel 5 portrait, the card under the hotbar | landscape, a real touch device |
| A33 storage | runner: corrupt, unknown schema, denied, none; other keys untouched | a real browser with storage blocked |
| A35/A45 data | `tools/cues.js --check`: ids, priorities, delays, gates, sequences, and the generated file matches the sheet; tests: every id used exists, none behind an off feature | recording list and audio assets (T08) |
| A41 skip and identity | runner and browser: M01_H15 after skip | intro skip (T07) |
| A44 all features off | runner: every optional feature is false, no gated cue used | |
| A04, A28–A30, A32, A34 | — | audio, sequences, pause/background, offline, performance: NOT_RUN |

**Gate P1** is technically ready for the playtest the package describes. That
playtest checks practice frustration, softlocks, a double wave, and whether
it is fun at all. It has not happened, and nothing here claims the trial is
fun or well paced.

---

## Part 3: the plan for everything else

Each step below names the code it touches. They are in the package's order;
nothing after T05 starts before its gate.

### T05: P2 prototype, a short real shaft with a cap (can run in parallel now)

- **The opening predicate.** Add `clearVolume(w, box)` to `story.js`: a
  loop of `S.solidAt` over a small authored box, about tank-sized. Players
  are 0.7×1.6, so a 1×2 cross-section works, with an entry depth of 2–3.
  - The check is against the *current* voxels, so blocks the player builds
    count as obstruction.
  - There is no world scan: only the box, rechecked at the gate and before
    the exit commit.
  - Edits come through `setVoxel`, so a cheap dirty flag is possible: mark
    the predicate dirty when an edit lands inside the box.
- **Facts.** `shaftReached` is a region test like `onOpenGround`.
  `openingClearNow` is derived and never stored as true.
- **Cap material.** Use an existing breakable material, `SLAB` or
  `PILLAR`, marked on the HUD. Record its cells in the level config only
  for marking, never as the test for "open".
- **Camera.** `placeCamera` already pulls in in front of walls. Test a
  2-wide shaft and widen it if the camera feels cramped.
- **Zero-stock return.** Author the shaft with ledges ≤2 apart (one jump)
  or 1-block steps (walkable), so it works with 0 blocks and the pea
  shooter.
- **Retry.** Reuse the checkpoint approach.
- **Tests.** Sim tests for A21/A36–A39, then a browser prototype.
  - Gate P2 fails if the camera, the zero-stock return or the cap check is
    unreliable. If it fails, shorten or widen the route, or redesign
    before any underground content.

#### T05 as built: `?proto=shaft`

Add `?proto=shaft` to the address and STORY becomes **SHAFT TEST**.
`&w=2`, `&w=3` (the default) or `&w=4` picks the shaft's width. It is a test
rig, not a chapter: GOD's two C05 lines, the C05/C06 objectives, and a few
words of its own (`Shaft.PROTO`). Without the flag, STORY is chapter 01 as
before.

**The level.** One fixed arena, authored block by block in `Shaft.build`:

- the ground everywhere, with two stone pillars far off to steer by;
- a W×W shaft in the middle, from y 32 up to the cap at y 39 (the top
  layer of the ground). The cap is SLAB, breakable by any means. It is
  old and gives way as one: once anything takes a block out of it, the
  rest falls in;
- under the shaft, an old chamber 13×13 and four high, with its floor at
  y 28. Gary's anchor is in the chamber, three blocks off the shaft's
  south side;
- up the inside, a spiral of five ledges, standing at 30, 32, 34, 36 and
  38. Each ledge runs along one wall, starting in a corner and stopping
  one short of the next. Each is two above the last: one jump each. The
  same wall comes round again eight higher, so every jump has head room.
  From the top ledge, one jump goes out over the north lip.

**The flow.** OPEN → DESCEND → RETURN → DONE.

- **OPEN.** The card says C05_H01 (OPEN THE OLD ENTRANCE), with C05_H02
  under it. A red ▼ over the cap shows what to take away.
  - One block out of the cap, by a dig, a slam or a shot, and the runner
    asks for the rest to fall in. `Shaft.crumble` removes every SLAB block
    of the cap that is left, with dust and a small shake. It never removes
    a block someone put there.
  - Standing on the cap and digging under your feet is the natural way
    in: Hanky falls in with it.
  - Once the opening is clear but Hanky is not in yet, it says C05_H07
    (ENTER THE OLD PASSAGE).
  - The commit needs Hanky in the shaft and the opening clear in the same
    step, in either order. Then GOD says C05_D02 and a checkpoint is
    taken.
- **DESCEND.** The card says C05_H03 (FOLLOW THE OLD PASSAGE).
- **RETURN.** This starts when he stands on the chamber floor.
  - The blocks in hand are set to 0, because the package says Gary's way
    out has to work with none. The card says C06_H03 with C06_H04.
  - If anything is in the passage, the card says C06_H08 (CLEAR THE EXIT
    OPENING) and the ▼ moves to the blocks in the way.
- **DONE.** He stands up top and the opening is clear, both in the same
  step.
  - The result shows the times, the climb (jumps, double jumps, blocks
    built and dug, blocks in hand at the start) and the camera while he
    was below the cap.
  - Its buttons are AGAIN, the other two widths and MAIN MENU.
- **RESTART CHECKPOINT.** It asks first (M00_H10, BACK).
  - After the opening, it restores the blocks, the pickups and Hanky as
    they were at the commit: on the way down, with the blocks he had then.
  - Before the opening, it rebuilds the arena as authored.
  - Either way the epoch moves on, so nothing from before counts after.

**Changes from the plan above:**

- **Where the predicate lives.** It is `Shaft.blockers(S, w, box, max)`
  and `Shaft.openNow` in `game/shaft.js`, not `clearVolume` in
  `story.js`. It stays with the prototype until T12 decides where B lives.
  - There is no dirty flag. The box is at most 4×4×4, so checking it is a
    few dozen reads a step.
- **The box, decided after the playtest.** It is the plan's 1×2
  cross-section: the passage the way out uses, and nothing more.
  - It is in the north-west corner, one block across and two along the
    west wall, over the end of the fourth ledge and the start of the top
    one, where the last two jumps go. It runs from the layer under the cap
    to two layers of air above it (y 38–41).
  - The sim tests climb out with only this passage open and the rest of
    the cap still on. They also show that with either half still capped,
    the climb does not get out. So it is exactly what the way out needs.
  - A block anywhere else in the hole is in nobody's way and does not
    count. A block in the passage does count, and the ▼ shows it.
  - Why not "all of the cap": a stray block in a corner would hold up the
    way out for nothing. Why not "any clear column": a hole away from the
    corner lets Hanky in, but the climb out can still be capped over.
- **The cap gives way as one.** This is not in the plan. With only the
  passage counting, a player who opened just those two blocks would leave
  the rest of the cap on. The camera then has much less room: looking down
  at width 3, the median is 1.7 instead of 2.5. It would also be a chore
  to dig the right two blocks. So any break into the cap brings the whole
  slab down: one action opens the entrance, and the shaft is as open as it
  was when the camera and the climb were judged good.

**Files:**

- `game/shaft.js` *(new)* holds the level, the build, the predicate and
  the runner. It runs in the browser and in Node, like `story.js`.
- `game/shaftplay.js` *(new)* is the browser session. It has the same
  interface as `StoryPlay`, so `main.js` picks one and calls it.
- `game/main.js` reads `?proto=shaft&w=N` and picks the session; the
  STORY button and note read from `Shaft.PROTO`.
- `index.html` and `sw.js` (`v21-cap`) are updated.
- `game/render.js` leaves your own block out when the camera is pushed
  into it, in every mode (see the camera, below).
- `tests/story-shaft.test.js` *(new)* has 65 checks and is in `npm test`.
- `tests/browser-shaft.js` *(new)* is run by hand, like
  `browser-story.js`.

#### Gate P2: the evidence so far

| Package item | Covered by | Result |
|---|---|---|
| A21/A36 a side tunnel with B still covered | sim | Hanky is in the shaft, so `shaftReached` is set. But the opening is not done: the objective stays OPEN THE OLD ENTRANCE, with the cap marked. |
| A37 the cap removed, then a block put back | sim and browser | A block built back off the way out changes nothing. One built into the passage brings up C06_H08 at once, and the ▼ marks it. Once it is dug out from the lip, the exit commits; not before. No stale success. |
| A38 either order, any means | sim and browser | The opening is made from above or from below, with exactly one commit and no repeat. One dig breaks into the cap, and so do a slam (3 of the 9 blocks) or shots; the rest gives way each time. No DIG is required. Only SLAB gives way; a brick put there stays. |
| A39 the zero-stock way back from Gary's anchor | sim, a bot with single jumps only | 0 blocks, no digging, 6 jumps at every width. Width 2 takes 3.5 s, width 3 takes 4.2 s and width 4 takes 5.0 s. The same works with only the passage open, and not with half of it capped. In the browser, the jump out over the lip uses the real keys. |
| A39 the camera | browser: a sweep plus screenshots | See the next table. |
| Retry | sim and browser | The checkpoint after the opening restores the blocks, the stock and the step. Before the opening, RESTART CHECKPOINT rebuilds the arena. Events from before are dropped. |
| Quiet | sim | No chests when the level is built. After 30 s: no wave, no enemies, no vents, no hearts. |

**The camera.** The browser test sweeps it like this:

- from both ends of every ledge, with the cap off;
- in 16 directions all round;
- at the starting pitch (0.42) and looking down (1.0).

It uses the same ray as `placeCamera`, without the shoulder offset. The
camera wants to be 9 blocks back. The last column is the best direction at
the most cramped spot, which is the most a player gets by turning the
camera.

| Width | Level: median | Level: share under 1.5 | Level: best at the worst spot | Down: median | Down: share under 1.5 | Down: best at the worst spot |
|---|---|---|---|---|---|---|
| 2 | 0.6 | 89% | 2.0 | 2.1 | 45% | 2.5 |
| 3 | 1.1 | 71% | 2.7 | 2.5 | 35% | 4.0 |
| 4 | 1.1 | 66% | 3.7 | 3.6 | 35% | 6.7 |

What the numbers and the screenshots show:

- **Turned well, looking down the shaft, the camera works.** At widths 3
  and 4 it sits above Hanky and sees him and the next ledge.
- **Turned towards a wall, the camera ends up at 0.6, right against
  Hanky's own box, and the screen went red.** This is not special to the
  shaft: it happens with your back to any wall. But in the shaft most
  directions are towards a wall.
  - **Fixed, in every mode, at the designer's go-ahead.** `render.js`
    leaves out the block the camera follows when the camera is within 0.3
    of it, and draws it again past 0.4, so it does not flicker on the
    edge. Its shadow stays, to land by.
  - The browser test checks the fix at every width. Turned well, Hanky is
    drawn; turned into the wall, he is left out. At the usual camera
    distance, he is drawn.
- **Width 2 is cramped.** Looking level, the camera is at its minimum in
  the median direction.

The recommendation is width 3 for the canonical shaft. Use width 4 if the
playtest finds width 3 cramped.

#### Gate P2: the verdict

The designer played the prototype and found the camera and the climb back
good. They also made two decisions:

- **The camera fix.** Your own block is left out when the camera is in
  it, in every mode. This is built.
- **How strict "open" is.** This was left to the code. It is the 1×2
  passage, with the cap giving way as one, as described above. This is
  built.

So gate P2 is passed on camera and climb. The two changes made after that
playtest are tested headless, but they have not been played yet. The next
step in the package's order is T06, the P3 prototype.

### T06: P3 prototype, the finale

- **Route to B.** Platform route to B using the jump numbers above:
  2.3 for one jump, ≈4 for a double.
- **Gary and Tready.** Both are non-bot players with `protT = Infinity`, as
  the result scene's Gary already is.
  - Keep them out of `w.players` during any fight, or add a one-line
    "untargetable" check in `nearestUp`.
- **Exit encounter.** 2 walkers + 1 hopper + 1 brute, with a roster like
  the trial's.
  - A brute's 1.9 death crater can break ledges. Replace the brute if the
    route depends on them.
- **Exit check.** Recheck `openingClearNow`, reach the surface, then the
  safe epilogue.
- **Live world vs authored baseline.** Compare keeping the same live world
  against reloading an authored section with an honest reset notice.
- **Merge rule.** Merge C05 and C06 if the two missions feel the same.
  Gate P3.

#### T06 as built: `?proto=finale`

Add `?proto=finale` to the address and STORY becomes **FINALE TEST**. It is
a test rig for gate P3, like the shaft prototype: the C04 route lines, the
C05 and C06 objectives, lines and sequences from the cue sheet, plus a few
words of its own (`Finale.PROTO`). Without the flag, STORY is chapter 01 as
before.

- `&c06=live` plays chapter 06 in the same live world, instead of the
  default "reset" (see below).
- `&from=c06` starts at chapter 06's own section, next to Gary, so it can
  be played on its own.
- **TEST VERSIONS** on the front screen sets the same flags without typing
  an address, which an installed app cannot do. It offers STORY (chapter 01),
  SHAFT, FINALE, FINALE FROM C06 and FINALE C06 LIVE. Picking one reloads
  the page with that flag, and keeps the rest of the address.

**The level.** One fixed arena, authored block by block in `Finale.build`:

- **The surface.** Ground at y 40. A plateau 25×25, four higher at 44, with
  B in the middle of it. In front of it, to the north, two ways up:
  - a pillar three high: one double jump, then a step onto the plateau;
  - a stair two high: one jump, another, and you are up.
- **B.** The P2 shaft: a 3×3 cap of SLAB that gives way as one, and the
  1×2 way-out passage as the test for "open". Nothing about B is new.
- **Under it, the junction.** A room 17×17 and five high (y 32–36) where
  the shaft comes out. A short tunnel runs off it to the north; the exit
  fight comes from there.
- **The ledges.** The P2 spiral, standing at 34, 36, 38, 40 and 42, two
  apart. The two lowest stand on posts from the junction floor. From the
  top one, a jump goes out over the lip.
- **The stair down.** From the junction's south side, one block a step,
  five steps: you walk it, there is no jumping.
- **The old chamber.** 21×17 and five high, its floor at 26: C05's fight.
  Off its west wall is a niche, closed at the far end. Gary's anchor is
  in it.
- **Old stone.** The junction floor, the posts, the ledges, the stair and
  the chamber floor are ROCK, which nothing breaks: not a dig, not a shot,
  not a brute's crater. Everything else (the ground, the walls, the cap)
  can be dug as usual.

**The flow.** ROUTE → OPEN → DESCEND → FIGHT05 → FIND → REUNION → (BREAK) →
TO_EXIT → FIGHT06 → ASCENT → EPILOGUE → ENDING → RESULT.

- **ROUTE.** C04_H02 (REACH THE OLD ENTRANCE), with the jump hint (C04_H03,
  or C04_H04 on a phone) until a double jump has been seen. After 25 s it
  says C04_H05. The ▼ is over B.
- **OPEN.** On the plateau, GOD says C04_D05 and C04_D06, then C05_D01.
  From here it is P2: C05_H01, the cap marked; one block out and the rest
  gives way; in and open in the same look, in either order. Then C05_D02,
  and a checkpoint.
- **DESCEND.** C05_H03, down the ledges, across the junction and down the
  stair.
- **FIGHT05.** In the chamber: C05_H04 (CLEAR THE AREA), with the count
  left. A checkpoint first, then 3 walkers and a hopper, registered like
  the trial's four.
- **FIND.** Only now is Gary put at his anchor, and only now is he marked
  (C05_H05). He is found when Hanky stands next to him, now.
- **REUNION.** The reunion sequence from the cue sheet, with SKIP DIALOGUE.
- **BREAK** (reset only). A modal: C05_H06 (GARY FOUND · RETURN TO THE
  SURFACE) and M01_H10, with the prototype's reset notice under it, and
  CONTINUE. Then chapter 06's section is loaded.
- **TO_EXIT.** Gary says C06_G01 ("I'll head up when it's clear."), and he
  stays where he is. C06_H01, and a checkpoint at the section's start.
- **FIGHT06.** In the junction: C06_H02, a checkpoint first, then 2
  walkers, a hopper and a brute.
- **ASCENT.** GOD says C06_D01. C06_H03 with C06_H04, and a checkpoint
  before the climb. If the passage is blocked, C06_H08 takes over, and the
  ▼ marks the blocks in the way.
- **EPILOGUE.** The way out commits only when, in the same step, Hanky is
  standing up top, the passage is clear, the exit fight is over and Gary
  was found. Then the epilogue is staged on the plateau: Hanky, Gary and
  Tready (blue, wearing the crown), their spots checked before anything
  counts. CAMPAIGN is committed once.
- **ENDING.** "A little later..." (C06_S02, brackets off) as a banner, then
  E1 and E2, with SKIP DIALOGUE. No new goal, no wave.
- **RESULT.** C06_H05 (CAMPAIGN COMPLETE · STILL STANDING), M01_H11, and
  the numbers: the time per step, the fights and knockouts, restarts and
  resets, how chapter 06 began (health and blocks), jumps, double jumps,
  built and dug. Its buttons are KEEP EXPLORING, MAIN MENU, AGAIN, the
  other C06 mode, and START AT C06.

**Chapter 06: reset or live.** This is the package's "live world vs
authored baseline", built both ways so they can be compared.

- **Reset**, the default, is the authored baseline. At the BREAK the world
  is put back as authored with B open, Gary at his anchor, Hanky next to
  him with 100 health, 30 blocks and the pea shooter. The notice says so
  out loud: what changed in chapter 05 is not kept.
- **Live** (`&c06=live`) has no break. After the reunion the banner and
  M01_H10 show, and the same world goes on, as it is: health and blocks
  are not topped up, and B is as Hanky left it. The prototype says so in
  a line of its own. This is what a merged finale would feel like.

**Retry.** A knockout, as in the trial, is a modal (M00_H11) with RETRY
and MAIN MENU. RETRY puts back the last checkpoint: a new attempt and
epoch, so nothing from before it counts. A fight's checkpoint is taken
before anything spawns, so a retry brings the whole fight again. In
chapter 06, **RESET SECTION** reloads the section as it started, after a
question that says what is lost.

**Changes from the plan above:**

- **The brute stays.** The plan said to replace it if the route depends on
  the ledges. Instead, the route is made of old stone (ROCK), which a
  brute's crater skips. The crater still takes out the walls round it, but
  the way out cannot go with it.
- **Untargetable.** Gary and Tready are players with `protT = Infinity`
  and a new `untargetable` flag. `nearestUp` in `sim.js` skips them, so an
  enemy next to Gary still goes for Hanky.
- **Standing about does not blink.** `render.js` blinks a player who is
  protected because they just came back. It blinked Gary and Tready
  forever, and so made them hard to see. It now leaves out `protT =
  Infinity`. This also fixes Gary in the trial's result scene, who had the
  same blink.
- **More checkpoints.** The plan had the checkpoint approach in general.
  This has five: after the opening, before each fight, at the start of
  chapter 06's section and before the climb. Each is taken only once
  Hanky stands on something, never in mid-air.
- **RESET SECTION.** This is not in the plan. It is A40's recovery: if the
  way out is ruined in a way a checkpoint does not fix, the section comes
  back as authored.
- **Where the code lives.** Like P2, it all stays in the prototype's own
  files until T12 decides where C05/C06 live.

**Files:**

- `game/finale.js` *(new)* holds the level, the build, the runner and the
  `Stage` (the world's side of the effects). It runs in the browser and in
  Node.
- `game/finaleplay.js` *(new)* is the browser session, with the same
  interface as `StoryPlay` and `ShaftPlay`. It also plays the cue sheet's
  sequences (reunion, E1, E2).
- `game/main.js` reads `?proto=finale`, `&c06=live` and `&from=c06`, and
  picks the session.
- `game/sim.js` (`untargetable` in `nearestUp`) and `game/render.js` (no
  blink for `protT = Infinity`).
- `index.html` and `sw.js` (`v22-finale`, then `v23-tests` for the menu)
  are updated.
- `tests/story-finale.test.js` *(new)* has 70 checks and is in `npm test`.
- `tests/browser-finale.js` *(new)* is run by hand, like the other
  browser tests.

#### Gate P3: the evidence so far

| Package item | Covered by | Result |
|---|---|---|
| The route up to B | sim and browser | Both ways work: one double jump onto the pillar, or two single jumps up the stair. In the browser, the double jump uses the real keys. |
| A21/A36 into the shaft by another way, B still covered | sim | A tunnel of his own into the junction sets `shaftReached`, but not "opened". The goal stays OPEN THE OLD ENTRANCE, with the cap marked. Dug from below afterwards, it opens: either order. |
| A22 at Gary's anchor with the enemies alive | sim | No Gary and no reunion while they live. After the fight, having been there before counts for nothing: he is found only when Hanky stands next to him now. |
| A23 reset to C06 with no blocks and the pea shooter | sim and browser | The section is the authored voxels exactly, with B open. Hanky has 100 health and 30 blocks, Gary is at his anchor, B's facts are carried, and the notice is shown. The way out with **0** blocks: see A39. |
| A24 the brute breaks ledges, B sealed, a fall into the hole | sim | A brute dying on ledge 2 leaves every ledge and post as it was, and the climb out still works with 0 blocks. A fall down the shaft lands on the junction floor, which is where that climb starts. B sealed: see A40. |
| A25 up top too soon, or with B blocked | sim and browser | Up top before the exit fight: nothing. Up top during it: nothing. Up top with a block in the passage: nothing. Only all four together commit. |
| A26 the epilogue fails to load | sim, with a fault | M01_H17 with RETRY and MAIN MENU. Gary is not "returned" and nothing is complete until it loads. RETRY loads it, and CAMPAIGN is committed once. |
| A27 one ending | sim and browser | E1 and E2, one ending, no new goal, no waves, no enemies. The palm variant stays off. |
| A37 B blocked again after the fight | sim and browser | A brick built into the passage: C06_H08, the block marked, no exit. Dug out from the lip, the exit commits. |
| A38 either order | sim | As in P2, with the same predicate. |
| A39 the zero-stock way out from Gary's anchor | sim, a bot | From the anchor with **0** blocks: along the chamber, up the stair, across the junction, up the ledges and out in **9.3 s**, with 6 jump presses, no double jumps, nothing dug or built. In the browser, the climb out over the lip uses the real keys. |
| A40 ledges broken or the passage sealed after the fight | sim and browser | The ledges cannot break. A sealed passage is marked and can be dug out, or RESTART CHECKPOINT puts B back as it was after the fight, or RESET SECTION brings back chapter 06 as authored. Each asks first. |
| Retry | sim and browser | A knockout and the last kill in the same step: the knockout wins, nothing is cleared. RETRY brings the fight again with new enemies; a kill from before does not count. |
| Live | sim and browser | The same voxels, the same health (41) and blocks (7), nothing topped up. The checkpoint at the start of the section is of that world. |
| Gary and Tready are never targets | sim | A walker two blocks from Gary and ten from Hanky goes for Hanky. Gary keeps his health. |
| Quiet | sim | No chests. After 30 s: no wave, no enemies, no vents, no hearts. |

**The fights.** A bot stands still, aims at the nearest enemy, holds fire
and slams when one comes close. It ran 20 times for each fight, with the
pea shooter:

| Fight | Enemies | Won | Knockouts | Time (median) | Lowest health (median) |
|---|---|---|---|---|---|
| C05, the chamber | 3 walkers, a hopper | 20/20 | 0 | 3.1 s | 100 |
| C06, the junction | 2 walkers, a hopper, a brute | 20/20 | 0 | 10.9 s | 100 |

So for a player who aims well, both fights are easy. The numbers of enemies
are first test values, to be set after the playtest.

**The camera.** In the junction it has room, and the fight there reads well.
Just after landing at the foot of the shaft, turned towards the posts, it
is cramped, as it is in any corner. The P2 fix (your own block left out)
covers it.

**What the designer decides at gate P3.** The package says P3 fails on
dull double missions, an unclear return for Gary, or a softlock by
sabotage. The last one is what A24, A37 and A40 test above. The rest is for
the playtest:

1. **Merge or not.** Do C05 and C06 feel like the same mission twice? The
   package's rule: merge them into one finale with two clear beats if they
   do, and update the design, the IDs and the acceptance tests first.
2. **Gary.** Is it clear that Gary waits ("I'll head up when it's clear.")
   and is up top in the epilogue, without being seen to walk?
3. **Reset or live.** Which one should chapter 06 be? Play both: the
   result offers the other mode. The package leans to the authored reset
   ("authored section reset eerst"), which is why it is the default.
4. **The fights.** Too easy? The counts and kinds are easy to change.

#### Gate P3: the verdict

The designer played the finale prototype and found it good, and asked to
go on to the next part. The four questions above were not answered one by
one, so what is built stands for now:

- **C05 and C06 stay two chapters.** They are not merged.
- **Chapter 06 is reloaded as its own section** (reset), with live
  available to compare.
- **The fights stay as they are.**

Each of these can still change when T12 builds the real chapters. So gate
P3 is passed, and the next step is T07.

### T07: bind the trial's cues (text first)

- **A presenter.** A sequence player in `storyplay.js` that reads
  `Cues.sequences`, replacing the trial's simple line list:
  - one active exchange, at most one optional waiting;
  - a 3 s time-to-live and 8 s cooldown for optional lines;
  - the DJ pair with its 6 s window and 1.1 s pause;
  - P1 lines cancelled into recaps on scene exit.
- **Sequences.**
  - Intro I1, with SKIP INTRO (M00_H04).
  - G1 (N06/G01/N07).
  - G_respawn: "Hello again." only after a real respawn, at least 650 ms
    after the first shot KO (the runner already sees the `up` log line).
  - DJ on the first double jump; N11 on the first dig; N13 on the first
    stairs; N08 after the slam; and the rest of the C01 rows.
- **Feature-gated rows.** Rows behind a feature switch stay off. The
  rumble sequence needs a real rumble, which does not exist, so it stays
  off.
- **History.** Per-attempt history kept apart from facts, so a retry does
  not repeat jokes.
- **Validation.** `tools/cues.js` also validates the manifest's
  `trigger_inventory`. A46-style tests for the sequences.

#### T07 as built

Chapter 01's lines now play as the cue sheet's exchanges, by the
package's rules, as text. STORY plays them; nothing else changes.

**The presenter** is `game/presenter.js`. It has no DOM, so it runs in Node
too. It works like this:

- **One exchange at a time.** A new one never cuts into one that is
  playing.
- **Essential exchanges** (P0/P1) wait their turn in order.
- **Optional exchanges** (P2/P3): only one may wait, and only for 3 s from
  its event. After one ends, the next optional one must wait 8 s.
- **Priorities choose between exchanges**, never inside one: once it
  starts, its rows play in their order.
- **Rows behind a switch that is off are left out.** An exchange with
  nothing left to say is not played.
- **Each exchange has a guard.** It is checked when the exchange is asked
  for and on every frame it plays. When its context has gone, the rest of
  it goes.
- **A row can wait for something real**, such as Gary being back on his
  feet, for up to 8 s.
- **A SILENCE row is a pause** of its own length, with nothing on screen.
- **A line is presented** after its reading time (`Story.dwell`) or a
  deliberate NEXT, never on its first frame. Only presented lines count as
  heard.
- **Once per chapter run.** An exchange plays once in a run. A retry from
  the checkpoint repeats nothing; a whole new run (REPLAY CHAPTER) hears it
  all again.
- **Skip** drops the rest of an exchange. **Leaving the scene** drops
  everything, queued or not, and hands back the essential lines that were
  lost, for a recap.
- **Going into the background** drops what is optional. What is
  essential waits.

**What chapter 01 says, and when.** The runner asks for each exchange once
per run, and gives each one a typed guard (`Runner.cueOk`, `cueReady`) in
place of the sheet's free-text conditions:

| Exchange | When | Guard |
|---|---|---|
| I1, the intro (N01–N05) | at the start, over the arena; Hanky can move from the first frame | the practice is on |
| SKIP INTRO (M00_H04, ENTER) | while I1 plays | drops the rest; says the recap M00_H03, "The first upright tank. His name was Hanky." |
| G1 (N06, G01, N07) | after the intro | the practice is on, and Gary has not been knocked out yet |
| "Try it on me." (G02) | Gary's standing offer when nothing is being said, until the first knockout | as before |
| G_respawn (S01, G03) | the first knockout by a shot | "Hello again." waits for Gary's real respawn (the sim's `up`), at least 650 ms after the knockout. A newer knockout cancels it. |
| N08, the slam | the first slam that hits | practice or preparing |
| DJ (N09, S02, N10) | the first double jump | the practice is on; every line within 6 s of the first |
| N11, the dig | the first dig | practice or preparing |
| N13, the stairs | the first STAIRS built | practice or preparing |
| trial_result (S04, G07, N16) | the wave cleared | the result scene; without Gary there, no question and no answer |
| M01_H15, the recap | SKIP PRACTICE | after dropping whatever was being said |

Behind switches that are off, and so never said: G04 and G05
(`extra_reactions`), S03, G06 and N12 (`rumble`), N14 (`wall_breach`)
and N15 (`extra_reactions`). A test checks that all 20 other spoken rows
of chapter 01 are bound to something above.

**Decisions the package left open:**

- **No 8 s after the intro.** The intro is P2, but it is the scene's
  opening, not a reaction to anything. With the 8 s after it, a greeting
  or a joke in the first moments would always be lost. The 8 s still
  follows every optional reaction.
- **The DJ exception.** I read "max 6 s from the first line" as: all of
  DJ must start within 6 s of its first line, or the rest goes. Its start
  still has the usual 3 s.
- **The jokes are rationed.** With 3 s to wait and 8 s between, a slam
  right after "Hello again." loses its line. That is the rule as written;
  the playtest says if it is too strict.
- **Gary's name, when G1 is lost.** If Gary is shot during the intro, G1
  no longer fits and is not said. His name tag already says GARY by then,
  which is the recap the package asks for (A41).
- **N13 "once per campaign"** was once per chapter run at first. Since
  T09 it is a receipt in the saved progress, written when the line has
  really been shown, so chapter 02 does not say it again.
- **The prototypes** (`?proto=shaft`, `?proto=finale`) keep their own
  simple line queues. They move onto the presenter with T12.

**Validation.** `tools/cues.js --check` now also checks the manifest's
`trigger_inventory`:

- every trigger a row uses is listed, once;
- every listed one is used;
- each owner is one the package names;
- a follow-up (`X_presented`, `X_end`) follows cue X, as a sequence step;
- no sequence names a cue twice.

`--sheet=` and `--manifest=` check a copy and never write `game/cues.js`.
The tests break copies on purpose (A45) and see each one rejected.

**Files:**

- `game/presenter.js` *(new)*.
- `game/story.js`: the triggers, guards and waits; `talk()`, which turns a
  runner request into presenter options; and the `up` event from the sim's
  log.
- `game/storyplay.js`: the presenter in place of the line list, SKIP
  INTRO, and the background pause.
- `game/main.js` reports which piece was built, so stairs can be told
  apart.
- `index.html` and `sw.js` (`v24-talk`).
- `tools/cues.js`: the trigger checks.
- `tests/story-talk.test.js` *(new)*: 72 checks. They cover the presenter,
  chapter 01's exchanges, A44 with every switch off, the greeting after a
  real respawn in the sim, binding coverage and A45.
- `tests/browser-story.js`: the intro, SKIP INTRO and its recap, G1, and
  "Hello again." after the real respawn.

**For the trial text playtest** (the package's step after T07):

- Is the intro (about 14.5 s, over play, skippable) the right length?
- Is the rhythm of the jokes right, with some of them lost to the 3 s and
  8 s rules?
- Does Gary feel like more than a target? The package says to revise him
  if he is only a shooting target.

### T08: trial audio

- **Recordings.** Record the selected trial lines from
  `HANKY-Opnamelijst.csv` only.
- **Playback.** Add a small clip player next to `game/sound.js`: decode on
  first use, one voice at a time, ducking the effects. Missing, blocked or
  muted audio falls back to text with the same timing rules.
- **Offline.** Add the clips to `sw.js` under the version; audio stays
  optional in the cache check.
- **Volume.** VOICE VOLUME (M00_H08) and SUBTITLES (M00_H07) appear only
  once there is a voice to control.
- **Release gate.** The trial release gate comes after the playtest.

### T09: C02, *The King of Somewhere*

- **Fixed loot.** Add a tiny sim adapter so a chest can carry a fixed item:
  - a `w.chests` entry with `item`;
  - `openChest` (`sim.js:817`) uses it when present;
  - the scatter gun exists (22 ammo), and the fallback is the pea
    shooter.
- **Defence.** 4 walkers from one side. The optional second attack is
  `second_attack`, off by default.
- **Tready.** A blue player wearing the `crown` skin, which exists.
- **Facts.** Commit `exitPlanKnown` and `oldOpeningKnown`, then unlock C03.
  `Progress` already derives unlocks from completion plus `INSTALLED`.

#### T09 as built

Chapter 02 is playable from STORY: CONTINUE STORY on chapter 01's result,
the chapter row on the front screen once chapter 01 is done, or TEST
VERSIONS · CHAPTER 02 (`?chapter=c02`) without chapter 01.

**The fixed loot** (`sim.js`, `openChest`). A `w.chests` entry may carry
an `id` and an `item`, a gun or a skin by name. Such a chest gives exactly
that item, whatever the dice say. Every chest opened in a story world puts
`['loot', player, chestId, item]` in the story log; an ordinary chest has
id 0 and still rolls. The last shell of a special gun logs `['empty',
player]`. Worlds without a story log (WAVES, FREE, online) are untouched.

**The camp** (`game/c02.js`, built block by block):

| Part | Where | What it is for |
|---|---|---|
| Open ground | Y40 | The arena; mounds frame the sides and back |
| The knoll | x 54–74, z 50–66, two up | The camp: Tready (61.5, 56.5) and Gary (67.5, 56.5) stand on it |
| The step | one up, round its back and sides | A walk up from behind; the front is a jump of two |
| The ditch | x 46–82, z 72–74, three deep | The defence the level shows before anybody builds: a walker that drops in cannot jump out, and is held until it digs (about 6 s in the sim) |
| Behind the camp | z below 48 | Open all the way back: a way out, with or without a wall |
| The chest | (58, 39, 61), two under the knoll | Under a 3×3 patch of loose dirt, with a ▼ over it while it is the goal |
| Spawns | z 108–110 | Four walkers from the far side |

Hanky starts at (64.5, 47.5), behind the knoll and looking at it, with 30
blocks and the pea-shooter.

**The chapter** (`C02.Runner`, the same shape as chapter 01's):

| Step | Done when | Shown |
|---|---|---|
| CHEST | The designated chest is opened by Hanky, and the scattergun is really in hand (22 shells) | DIG UP THE CHEST (C02_H01) from the first frame, the dig hint for the hands in use, K1 |
| PREPARE | START ATTACK (C02_H06): Tready and Gary take cover, Hanky is mended, a checkpoint is taken, four walkers spawn | PREPARE YOUR DEFENCE (H04); SPECIAL AMMO IS LIMITED (H02) for a few seconds, then "Leave yourself a way out." (H05); W1 and chest_question |
| ATTACK | All four of the roster beaten for real, Hanky standing | DEFEAT THE ATTACKERS (H07), "n LEFT", RESTART CHECKPOINT |
| DONE | (the end) | "Well done." (N04), Tready back with the crown and K2, then K3; the result |

- **Only that chest counts** (A16). Another chest, or a loot event with
  another id, does nothing; the same chest twice counts once. If the
  designated chest ever gave something else, the scene says it could not
  load (M01_H17) rather than pretend.
- **The special ammo** runs out to the pea-shooter: STANDARD WEAPON READY
  (H03), and the pea-shooter fires. A knockout takes the gun, as anywhere
  else; the retry gives back what was in hand at the checkpoint, no more.
- **The checkpoint** is taken at every START ATTACK: the ground (the fort,
  the opened chest), and Hanky with his blocks, gun and shells. A retry
  (after a knockout, or RESTART CHECKPOINT) goes back to preparing, with a
  new epoch; START ATTACK takes a fresh checkpoint. A knockout in the same
  step as the last kill is a retry.
- **The plan's facts** (`exitPlanKnown`, `oldOpeningKnown`,
  `chapterComplete`) are set in the step the attack is beaten, before a
  word is said, and the progress is saved then.
- **Tready and Gary** are players that are never hurt and never targeted
  (`untargetable`, as in the finale). They leave at START ATTACK, as Gary
  did at READY in chapter 01, so they are not in the line of fire. After
  the clear they come back where there is room near their places; Tready
  comes back wearing the crown (the existing `crown` skin). Whoever cannot
  be placed is not there, and the lines that need them are not said.
- **The second attack (2b)** is not built. `second_attack` stays off, and
  C02_H08–H10 cannot show (A44).

**The lines.** The presenter (T07) plays them by the same rules:

| Exchange | Asked for | Guard |
|---|---|---|
| K1 (T01, G01, T02, T08) | At the start | A safe camp, Tready and Gary there |
| W1 (N01, N02) | The scattergun really in hand | Preparing, no fight yet; optional (P3) |
| chest_question (G02, N03) | After the chest, when nothing else is being said and Hanky is in the camp | Preparing, Gary there |
| C01_N13 | The first stairs, while preparing | Only if the campaign has not heard it (a receipt in the progress) |
| C02_N04 | The clear | Optional (P2); after W1's 8 s pause, so it can be dropped when the attack is very quick |
| K2 (T03, G03, T04) | Tready back, crowned | Tready wearing the crown |
| K3 (G04 … T07) | Both back | Both there |

SKIP DIALOGUE (M01_H01) is on the card while anybody talks. It takes ENTER
when nothing else wants it; in PREPARE, ENTER stays START ATTACK.

**The result** waits for the lines, or SKIP DIALOGUE, or ENTER. It shows:

- CHAPTER 02 COMPLETE · FIND A SECOND WAY OUT (C02_H11);
- the plan in one line, M01_H08, whatever was heard of it;
- "More chapters are not available yet." (M01_H14), since C03 is not
  installed;
- MAIN MENU, and REPLAY CHAPTER (M00_H15).

Since T10 installed chapter 03, the line about more chapters is gone from
this result, and CONTINUE STORY into chapter 03 comes first (ENTER).

The title is the result's, not a banner at the clear, so it does not tell
the way-out plan before Gary asks for it.

**The front screen.**

- With chapter 01 done, STORY shows a row of the chapters that are open:
  01 · THE FIRST DAY and 02 · THE KING OF SOMEWHERE. The next one not
  done is picked unless another is.
- The button reads PLAY for chapter 01 not done, CONTINUE STORY (M00_H13)
  for a later chapter not done, and REPLAY CHAPTER for one that is done.
- On chapter 01's result, CONTINUE STORY now comes first (ENTER), then
  CONTINUE SURVIVING and MAIN MENU.

**Progress.** The key, the schema and the rules are unchanged. Two things
were added, and progress saved before them still loads:

- `receipts`, the lines said once per campaign;
- `unlocked(id)` and `offer()`: a chapter is open when it is installed
  and the one before it is done.

`INSTALLED` is `['C01', 'C02']`.

**Validation.**

- `tests/story-c02.test.js` *(new)*: 86 checks, in the real sim through
  `C02.Stage`, the same code the browser runs. They cover:
  - the fixed loot, its log, and that ordinary chests still roll;
  - the camp as built;
  - the chest dug up and stepped onto;
  - A16: wrong chest, the same chest twice, the ammo fallback;
  - START ATTACK three times making one attack;
  - the ditch holding them, and them still coming on;
  - the retry with the loadout and the fort, and the knockout in the
    same step as the last kill;
  - the facts at the clear, the crown, and the order of every line;
  - a wrecked camp: no actors, no lines, the plan still known;
  - the stairs receipt;
  - A44, and every C02 cue bound or gated (A35);
  - progress and unlocks.
- `tests/browser-c02.js` *(new)*: 54 checks in Chromium. They cover the
  menu row and labels, the camp, the chest, chest_question, START ATTACK,
  a knockout and RETRY, the clear and its lines in order, SKIP DIALOGUE,
  the result, REPLAY CHAPTER, CONTINUE STORY from chapter 01, TEST
  VERSIONS · CHAPTER 02, and a phone.
- `tests/browser-story.js` now checks the chapter row and the CONTINUE
  STORY offer.

**Files:**

- `game/sim.js`: the fixed loot, and the `loot` and `empty` log lines.
- `game/c02.js` *(new)* and `game/c02play.js` *(new)*.
- `game/story.js`: `INSTALLED`, `CHAPTERS`, receipts and unlocks.
- `game/storyplay.js`: CONTINUE STORY, and the N13 receipt.
- `game/main.js`: the chapter row, `?chapter=c02`, and starting a chapter.
- `index.html`, `game/style.css`, and `sw.js` (`v25-king`).

**For the playtest:**

- Does the ditch read as a defence, and is a knoll with a ditch enough of
  a strategy to show, or should the level show a wall as well?
- Is 22 shells right for four walkers, with the pea-shooter after?
- Do Tready and Gary leaving at START ATTACK, and coming back after, feel
  right? Or should they stay at the back of the camp?
- Does the crown land, appearing on Tready's return?

### T10: C03, *A Hole New World*

- **Exploration.** An authored descent to a designated old chest, using the
  same fixed-loot adapter. A random chest never triggers the lore.
- **Optional hazards.** A mole (`makeEnemy('mole', …, hidden)` at an
  authored spot) and a hot spring (`openVent(w, x, z, 'bath')`) exist in
  the engine. Both stay off until a playtest shows they add something.
- **Separation scene.** Text, Gary absent, with the danger at A shown.

#### T10 as built

Chapter 03 is playable from STORY: CONTINUE STORY on chapter 02's result,
the chapter row on the front screen once chapter 02 is done, or TEST
VERSIONS · CHAPTER 03 (`?chapter=c03`) with nothing done.

**The ground** (`game/c03.js`, built block by block). Corners are
inclusive; "top" is the first air.

| Part | Where | What it is for |
|---|---|---|
| Open ground | Y40 | Mounds frame it, well away from the play area |
| The camp | around (64.5, 40.5), radius 8 | The head of passage A: Tready (60.5, 41.5) and Gary (68.5, 41.5) |
| Passage A | x 61–67, z 44–70, open to the sky | The open route: a step down every three blocks, from top 39 to top 31 |
| The fall | x 62–66, z 71–72 | Loose earth up to y 33, a one-high gap above to see through: four blocks to dig for a way in |
| The chamber | x 54–74, z 73–89, floor 31, six high | Two stone columns; the "lower region" |
| The old chest | (64, 29, 86) | Under one block of loose earth (a 3×3 patch), between two pillar-stone stubs two high; gives DRILL BITS (20, through three blocks) |
| West | x 46–53, z 79–81 | Up two, into the cave |
| The cave | x 30–45, z 76–89, floor 33, five high | The "next open area" |
| The ramp | x 34–37, z 76–87 | Rubble up one every two blocks from top 34 to the ground at z 75; where the roof leaves no head room it runs through a slot open to the sky |
| East | x 75–88, z 81–83 | A dark passage on and down: where Gary goes |

Hanky starts at (64.5, 35.5), looking down passage A between Tready and
Gary, with 10 blocks and the pea-shooter. Nothing else is buried: no
other chest, no mole.

Two things changed after the first screenshots:

- **The slope.** Passage A first went down a step every two blocks, twelve
  deep. Walking down it, the camera (behind and above Hanky) ended up
  inside the steps behind him. A step every three blocks, nine deep, keeps
  the camera above them at the default pitch.
- **The walkers in A.** At the bottom of a twelve-deep cutting they could
  not be seen from its head. They now stand three to five down, in plain
  sight.

**The chapter** (`C03.Runner`):

| Step | Done when | Shown |
|---|---|---|
| EXPLORE | The chamber reached, the designated chest opened with the drill really in hand, and the cave reached, in any order | EXPLORE BELOW THE SURFACE (C03_H01); OPEN THE BURIED CHEST (H02) once the chamber or the cave is reached and the chest is not open; EXPLORE THE LOWER AREA (H03) once it is; the dig hint at the fall and in the chamber; a ▼ over the fall, the chest, or the way west |
| RETURN | Hanky back on the ground at the camp | RETURN TO THE SURFACE (H06), ▼ over Gary |
| REVEAL | The talk with Gary over, skipped or refused, or 40 s at most | O1, then Gary's departure (G04) |
| DONE | (the end) | "A little later..." as a card; Gary's can't-get-back goal (H07) and the chest recap (M01_H09); O2; the result |

- **Any order** (A17, A42). The three exploration facts are separate. The
  way back is asked for only when all three hold; going back to the camp
  before that changes nothing, and the goal stays the one still open.
  Nothing has to be dug twice.
- **Only that chest counts.** It is the same fixed-loot adapter as in
  chapter 02. Another chest does nothing, the same chest counts once, and
  a wrong item shows M01_H17 and stops the reveal.
- **The reveal** is set when Hanky gets back to the camp with all three
  facts: `returned`, `olderWorldRevealed`, and `garyStatus`
  `investigating`. That happens before a word is said.
- **"A little later..."** is a step of its own, after the talk with Gary,
  not at the same moment as his departure. It waits for the talk to end
  (or for SKIP DIALOGUE), and never more than 40 s. Then:
  - Gary is taken out of the world: he is simply gone, with no walk off
    and no departure AI;
  - three walkers are placed in passage A, in sight of its head;
  - Hanky is put at the head of A with Tready, looking down it;
  - `garyStatus` becomes `separated`, and the chapter is complete and
    saved.
- **The scene is safe.** From "a little later" on, Hanky is untargetable
  and cannot be hurt, like Tready and Gary. With nobody to go after, the
  walkers stand where they were put. They never come up the passage.
- **No hazards.** The mole and the hot spring stay off (`mole` and
  `hot_spring` are false). Nothing of them spawns or is said:
  C03_N02, N03, H04 and H05 cannot show (A44).
- **No checkpoint.** With no encounter, there is nothing to retry; a
  knockout cannot happen. The package's "before the C03 lower encounter"
  applies only if the mole is ever switched on.

**The lines.**

| Exchange | Asked for | Guard |
|---|---|---|
| C03_G01 | At the start | Exploring, Gary there |
| C03_N01 | The first time in the chamber | Exploring, Hanky in the chamber; optional (P3) |
| O1 (G02, N04, G03, N05) | Back at the camp with all three facts | Revealing, Gary there, the chest open |
| departure (G04, S01) | Right after O1 | Revealing, Gary there |
| O2 (T01, N06, T02, S02, N07) | "A little later" | Done, Tready there, Gary gone |

C03_S01, "[A little later...]", is a silent row in the sheet's
departure exchange. The card for it is the session's, at the moment the
world changes: `Render.banner`, without the brackets.

**The result** waits for O2, or SKIP DIALOGUE, or ENTER. It shows:

- CHAPTER 03 COMPLETE (C03_H08);
- Gary can't get back through the open passage; reach the old entrance
  higher up (C03_H07), whatever was heard;
- the chest recap, M01_H09;
- "More chapters are not available yet." (M01_H14), since C04 is not
  installed;
- MAIN MENU, and REPLAY CHAPTER.

**Front screen and progress.**

- The chapter row now holds every open chapter: 01, 02 and 03 · A HOLE
  NEW WORLD. The title comes from the briefing's chapter list, kept in
  `Story.EXTRA` like chapter 02's.
- Chapter 02's result offers CONTINUE STORY first.
- `INSTALLED` is `['C01', 'C02', 'C03']`.

**Validation.**

- `tests/story-c03.test.js` *(new)*: 73 checks, in the real sim through
  `C03.Stage`. They cover:
  - the ground as built, the same every time;
  - the whole way walked with the stick: no jump down A or up the ramp,
    four blocks dug through the fall, the chest dug to and stepped on;
  - the reveal, "a little later" and every line in order;
  - the walkers standing still and nobody hurt;
  - A17 and A42, in the sim and in all six orders as events;
  - the designated chest only, and the drill running out;
  - A18 (everything skipped) and the 40 s cap;
  - A44, and every C03 cue bound or gated (A35);
  - progress.
- `tests/browser-c03.js` *(new)*: 49 checks in Chromium. They cover:
  - the menu row and the play button's label;
  - the way down, the chest and the cave;
  - every line in order, with "a little later" between them;
  - the card, the result and the save;
  - REPLAY CHAPTER with SKIP DIALOGUE all the way;
  - CONTINUE STORY from chapter 02;
  - TEST VERSIONS · CHAPTER 03;
  - a phone, through to the long goal at the end.
- `tests/browser-c02.js`: the result now offers CONTINUE STORY, and the
  menu goes on to chapter 03.

**Files:**

- `game/c03.js` *(new)* and `game/c03play.js` *(new)*.
- `game/story.js`: `INSTALLED`, `CHAPTERS`, `EXTRA.C03`.
- `game/c02play.js`: CONTINUE STORY.
- `game/main.js`: `?chapter=c03`, and starting chapter 03.
- `index.html` and `sw.js` (`v26-hole`).

**For the playtest:**

- Is the way down clear without the ▼ marks, or do they make it too easy?
- Is the drill a good find for a chapter with nothing to fight, or would
  a skin (something to wear) suit an old chest better?
- Does the walk back from the top of the ramp to the camp feel long?
- Does "a little later" read: Gary gone, the walkers in A? Or should the
  scene show more, for instance Tready looking at the passage before
  speaking?
- Is a chapter without a hazard enough, or should the mole be tried
  (`mole` on)?

### T11: C04, *Upper Management*

- **Route.** The GOD reveal (R1) as a text sequence, then the platform route
  to B, built from T06.
- **Flyers.** `makeEnemy('flyer')` with the switch off by default. If
  enabled, they spawn only on a wide platform.

#### T11 as built

Chapter 04 is playable from STORY: CONTINUE STORY on chapter 03's result,
the chapter row on the front screen once chapter 03 is done, or TEST
VERSIONS · CHAPTER 04 (`?chapter=c04`) with nothing done. TEST VERSIONS ·
CHAPTER 04 FLYERS (`?chapter=c04&flyers=on`) is the same chapter with the
package's `flyers` switch on, for that playtest only.

**The ground** (`game/c04.js`, built block by block). Corners are
inclusive; "stand" is the first air.

| Part | Where | What it is for |
|---|---|---|
| Open ground | Y40 | Mounds frame it, well away from the play area |
| The base | within 10 of Tready (60.5, 40.5), on the ground | Where R1 is said; Hanky starts at (64.5, 38.5) with 10 blocks |
| The shelf | x 51–78, z 50–57, stand 43 | Three up from the ground: one good double jump, 28 wide, so not a precise one |
| The walk round | x 79–82, z 50–57 | Off the shelf's east end, down one every two blocks to the ground: the way up with no jump at all |
| Platform one | x 43–49, z 50–56, stand 45 | Floating, one slab thick; a block of air from the shelf's west end, two up |
| The wide platform | x 42–50, z 58–65, stand 47 | Floating; a block of air from platform one, two up again; where flyers may come |
| The terraces | x 77–80, z 58–69 | Off the shelf to the north, up one every two blocks to the top: the other route, a walk |
| The top | x 52–76, z 58–84, stand 49 | Six over the shelf; a block of air from the wide platform, two up |
| B | x 63–65, z 72–74 | A 3×3 of old slab flush with the top, solid under it here (chapter 05 opens it), with a worn stub two high at each corner |

Measured in the sim: a single jump rises 2.2 to 2.3, so it does not make
the shelf (the test's best is 42.22); a double jump rises about 4.45. A
running single jump makes each two-up gap with about 3.4 blocks of
take-off to spare; with two blocks of air it was about 2.8, too tight, so
the gaps are one block.

**The chapter** (`C04.Runner`):

| Step | Done when | Shown |
|---|---|---|
| ROUTE | Hanky stands at B now, within 3.5 of its middle on the top, and no flyer encounter is open | REACH THE OLD ENTRANCE (C04_H02) and a ▼ over B from the first frame; the recap (H01) when the reveal was cut short; the hints below |
| DONE | (the end) | GOD's two lines (D05, D06), then the result |

- **The reveal** (A19, A43). As the chapter starts, what R1 tells is
  committed: `routeKnown`, `surfaceMadeKnown`, `godIdentityKnown`. What
  is *shown* waits: `godPublic` is set when C04_D01 ("Yes.") is
  presented, or at once when R1 is skipped, cut off (Hanky walks off the
  base), or refused by the presenter. In the last three cases the recap,
  "GOD made the surface. The old entrance is higher up." (H01), stands on
  the card for 6 s, and no note replaces it. Heard in full, there is no
  recap.
- **The label.** NARRATOR is on the narrator's lines until "You're GOD?";
  GOD from "Yes." on. Nothing optional from GOD comes before that.
- **One good double jump, then a choice.** The shelf is the double jump.
  From it: the platforms (three running jumps) or the terraces (a walk).
  The walk round from the ground needs no jump at all, so a player who
  cannot double jump still gets up. Neither FLOOR nor STAIRS is ever
  needed; STAIRS from the 10 blocks in hand does make the shelf.
- **Hints, as the cue sheet times them.** Nothing during the reveal. From
  "Yes." on, the count runs while Hanky is below the shelf, jumping or
  not (a jump that comes back down is no progress):
  - after 8 s, with no double jump seen yet: "Space · Press again in the
    air" (C04_H03), or "Tap JUMP again in the air." on a phone (H04);
  - after 15 s: "Try STAIRS or FLOOR, or find another route." (H05);
  - up on anything three high, the count stops and the hint goes; back on
    the ground, it starts again.
- **B is reached** only while Hanky stands there, not down, and with no
  encounter open. Then `bReached` and `chapterComplete`, saved, and GOD's
  two lines.
- **No checkpoint without flyers.** Nothing can hurt Hanky on the route.
  A fall is only a fall.

**Flyers** (`flyers`, off; A20).

- Off: nothing spawns, waits or is said about them. C04_H06 and H07 cannot
  show (A44).
- On: when Hanky stands on the wide platform, feet down (never in the
  middle of a jump), with B not reached, the session takes a checkpoint,
  then two flyers come over the platform. The goal becomes CLEAR THE
  PLATFORM with how many are left, and B does not count until both are
  beaten. Then REACH THE OLD ENTRANCE again (H07).
- A knockout while they are there is the usual modal: RETRY puts the
  checkpoint back as one piece (the ground, Hanky on the wide platform with
  what he had, no flyers), with a new epoch, so events from before are
  ignored; the flyers come again when he stands there.
- Reach the top another way first (the terraces, a tower), and they never
  come, then or later.
- If the checkpoint cannot be taken, or two flyers cannot be placed, the
  encounter is skipped rather than half made.

**The lines.**

| Exchange | Asked for | Guard |
|---|---|---|
| R1 (T01, N01, T02, N02, T03, N03, T04, D01, T05, D02) | At the start | Route, Tready there, Hanky at the base |
| C04_D03 "Oh. That works too." | The first climb three up without a double jump | After "Yes."; `extra_reactions` (off); not if D04 was said |
| C04_D04 "Upstairs." | The first floating platform | After "Yes."; only if C01_N13, "The invention of upstairs.", was said in this campaign; not if D03 was said |
| responsibility (D05, D06) | B reached | Done |

The callback is the cue sheet's: on reaching a high platform, as a nod to
chapter 01's line. The receipt is the one the campaign already keeps.

**The result** waits for GOD's two lines, or SKIP DIALOGUE, or ENTER. It
shows:

- CHAPTER 04 COMPLETE · THE OLD ENTRANCE (C04_H08);
- the recap (C04_H01), whatever was heard;
- "More chapters are not available yet." (M01_H14), since C05 is not
  installed (since T12: CONTINUE STORY first, into chapter 05);
- MAIN MENU, and REPLAY CHAPTER.

**Front screen and progress.**

- The chapter row holds every open chapter: 01 to 04 · UPPER MANAGEMENT.
  With more than three, a phone shows it as two by two.
- Chapter 03's result offers CONTINUE STORY first.
- `INSTALLED` is `['C01', 'C02', 'C03', 'C04']`.
- The camera opens looking north and level, so the ▼ over B shows under
  the card, above the high ground.

**Validation.**

- `tests/story-c04.test.js` *(new)*: 89 checks, in the real sim through
  `C04.Stage`. They cover:
  - the ground as built;
  - R1 in full, with its labels; skipped at each of its ten lines; cut off
    by walking away; refused (A19, A43);
  - "Upstairs." and "Oh. That works too." with and without their setup
    and switch, and never both;
  - the platforms with real sim jumps: one jump fails, a double makes the
    shelf, three running jumps, B;
  - the walk round and the terraces with no jump and no block; STAIRS from
    ten blocks;
  - the hints and their timing;
  - A44 with every switch off;
  - A20 with flyers on: on landing only, not done at B while they are
    there, H07 after, a knockout and RETRY with stale events ignored, and
    the bypass;
  - every C04 cue bound or gated; progress.
- `tests/browser-c04.js` *(new)*: 55 checks in Chromium. They cover:
  - the menu row of four and CONTINUE STORY;
  - R1 line by line, with no GOD label, no recap and no hint early;
  - the hint 8 s after "Yes.";
  - the real keys: W, SPACE, SPACE onto the shelf, three running jumps;
  - B, GOD's lines, the result and the save;
  - REPLAY CHAPTER with SKIP DIALOGUE: the recap at once, the same result;
  - CONTINUE STORY from chapter 03;
  - TEST VERSIONS · CHAPTER 04, and CHAPTER 04 FLYERS through to the
    flyers beaten;
  - a phone: the row, the card, the recap, the touch hint, the result.
- `tests/browser-c03.js`: the result now offers CONTINUE STORY, and the
  menu goes on to chapter 04.

**Files:**

- `game/c04.js` *(new)* and `game/c04play.js` *(new)*.
- `game/story.js`: `INSTALLED`, `CHAPTERS`, `EXTRA.C04`.
- `game/c03play.js`: CONTINUE STORY.
- `game/main.js`: `?chapter=c04` and `&flyers=on`, and starting chapter 04.
- `game/style.css`: the chapter row two by two on a phone.
- `index.html` and `sw.js` (`v27-upper`).

**For the playtest:**

- Is the double jump onto the shelf clear once the hint comes, or should
  the hint come sooner than the sheet's 8 s?
- Are the platforms fun, or too easy? Is the walk round too obvious?
- Does the reveal read: the narrator becoming GOD at "Yes."?
- The recap says "The old entrance is higher up." On the result, at B,
  does that read oddly?
- Should the flyers be on? Try CHAPTER 04 FLYERS.
- Is the two-by-two chapter row good on a phone?

### T12: C05/C06, *The Way In* / *The Way Out*

- **Built from T05/T06.** The B opening (`shaftReached` +
  `openingClearNow`), the encounter, the reunion and the exit.
- **No escort AI.** "A little later..." is an authored epilogue with Gary
  and Tready at anchors.

#### T12 as built

Both chapters are playable from STORY: CONTINUE STORY on the result before
each, the chapter row once the one before is done, or TEST VERSIONS ·
CHAPTER 05 / CHAPTER 06 (`?chapter=c05`, `?chapter=c06`) with nothing
done. They follow gate P3's verdict: two chapters, chapter 06 reloaded as
its own section, the fights as the prototype had them.

**The ground** (`game/c05.js`). Chapter 04's ground exactly
(`C04.voxels`), with the old passage dug under its B; a test checks that
nothing else differs (4230 blocks do, all inside the passage). The layout
is the P3 prototype's, set five higher. Floors, posts, ledges and stair
are old stone (`ROCK`), which nothing breaks.

| Part | Where | What it is for |
|---|---|---|
| B, the cap | x 63–65, z 72–74, Y48 | Chapter 04's 3×3 of old slab, flush with the top (stand 49), between its stubs |
| The way out | x 63, z 72–73, Y47–50 | P2's 1×2 passage: what has to be clear *now* |
| The shaft | under the cap, Y42–47 | Three wide; five ledges round its walls, stand 39 to 47, two apart; the two lowest are posts |
| The junction | x 56–72, z 65–81, Y37–41 | Under the shaft, five high: chapter 06's fight |
| The tunnel | x 63–65, z 56–64 | Off the junction to the north: where that fight comes from |
| The stair | x 63–65, z 82–87 | Down south from the junction, a block a step: walked |
| The old chamber | x 54–74, z 88–104, Y31–35 | Chapter 05's fight |
| The niche | x 47–53, z 97–99 | Off the chamber's west wall, closed: Gary's anchor (50.5, 98.5) |
| The epilogue | Y49, north of B | Hanky (67.5, 66.5), Gary (64.5, 65.5), Tready (61.5, 66.5) |

**Chapter 05** (`C05.Runner`, OPEN → DESCEND → FIGHT → FIND → DONE):

| Step | Done when | Shown |
|---|---|---|
| OPEN | Hanky has been inside AND the way out is clear now, in either order (A21, A36, A38) | OPEN THE OLD ENTRANCE (C05_H01), ▼ over B; "Remove the ground covering…" (H02) after 15 s with B covered; ENTER THE OLD PASSAGE (H07) when open and not yet in |
| DESCEND | In the old chamber, a step past the stair's foot | FOLLOW THE OLD PASSAGE (H03), ▼ at the head of the stair; checkpoint `opened` when he lands |
| FIGHT | Exactly its four beaten (3 walkers, a hopper) | CLEAR THE AREA (H04) · n LEFT; checkpoint `fight` before anything spawns |
| FIND | Next to Gary now (A22) | FIND GARY (H05), ▼ over him. He is put at his anchor only now |
| DONE | (the end) | The reunion, then GARY FOUND · RETURN TO THE SURFACE (H06) with M01_H10 |

- **One block, then the rest.** Digging any block of the cap takes the
  rest of the old slab with it (`Shaft.crumble`), as in P2, with a shake.
- **The lines.** "Try underneath that." (D01) at the start, while B is
  shut; "Yes. That's the one." (D02) on opening, only while still on the
  way down; the reunion (S01, G01, S02, G02, G03, D03, G04) when found.
  Every C05 cue is bound; none is behind a switch.
- **Retry.** A knockout is KNOCKED OUT with RETRY: the checkpoint back as
  one piece, a new epoch, the fight again with new enemies. A spawn or
  Gary that cannot be placed is M01_H17 with RETRY, never half counted.

**Chapter 06** (`C06.Runner`, LOAD → TO_EXIT → FIGHT → ASCENT → EPILOGUE
→ ENDING):

| Step | Done when | Shown |
|---|---|---|
| LOAD | The section stands (else M01_H17, RETRY) | — |
| TO_EXIT | Into the junction | REACH THE EXIT PASSAGE (C06_H01), ▼ at the head of the stair, the reset notice for 10 s; "I'll head up when it's clear." (G01); checkpoint `start` |
| FIGHT | Exactly its four beaten (2 walkers, a hopper, a brute) | CLEAR THE EXIT AREA (H02) · n LEFT; checkpoint `fight` first; nothing said (S01) |
| ASCENT | Up top now AND B clear now AND the exit fight over AND Gary found | REACH THE SURFACE (H03), ▼ over B; "You know the way now." (D01); "Use the ledges, double jump or build a way up." (H04) after 15 s without getting a block higher; CLEAR THE EXIT OPENING (H08) with what is in the way marked, while B is blocked; checkpoint `ascent` |
| EPILOGUE | The three anchors check out (else M01_H17, RETRY) | "A little later..." (S02) as a banner |
| ENDING | (the end) | E1, then E2 if E1 was heard to its end; then the result |

- **The section** (A23). B open as authored, Gary at his anchor, Hanky
  next to him with chapter 05's loadout: full health, 10 blocks (C05's
  stock, not the prototype's 30), the pea-shooter. The cue sheet has no
  row for the briefing's reset notice, so it is the game's own words, in
  `Story.EXTRA.C06_RESET`: "This chapter starts from its own section: B
  is open and Gary is waiting. Hanky has full health, 10 blocks and the
  pea-shooter. Changes made before it are not kept."
- **Gary waits.** He stays in the niche: no escort, no timer, and no
  claim that he walked. The epilogue puts him up top.
- **The way out** (A25, A37). Up top before the fight, during it, or with
  a block in the passage: nothing. Only all four together commit. The
  check is of the passage now, not of the old slab.
- **Recovery** (A24, A40). The ledges cannot break: a brute going down in
  the shaft takes none of them. A sealed passage is marked and can be dug
  out. RESTART CHECKPOINT puts B back as it was after the fight. RESET
  SECTION (`EXTRA.C06_RESET_BTN`, with `C06_RESET_ASK` as its question)
  loads the section again as a new attempt, with the notice; Gary's line
  is not said twice.
- **The end** (A26, A27). Gary returned and the campaign complete are
  committed once, only when the epilogue stands; chapter 06 is saved then.
  E1: TREADY "Who found the way out?", GARY "I did." "Hanky helped.", GOD
  "Well done, Gary.", a silence. E2: GOD "In the beginning, there was
  nothing.", GARY "There was.", GOD "Yes." "In the beginning of this
  particular bit...". The palm coda stays behind its switch, off. No
  wave, no enemy, no new goal.
- **The result.** CAMPAIGN COMPLETE · STILL STANDING (H05) and "Hanky and
  Gary made it back to the surface." (M01_H11), whatever was heard. KEEP
  EXPLORING (H06) leaves Hanky in the quiet epilogue world with only MAIN
  MENU on the card. REPLAY CHAPTERS (H07) is the menu at the chapter row,
  offered only when there is a row (more than one chapter open). MAIN
  MENU always.

**Front screen.** The chapter row holds all six; from five on it is two to
a line on any screen (three lines), not only on a phone. Chapter 04's
result offers CONTINUE STORY into chapter 05, and chapter 05's into
chapter 06. `INSTALLED` is all six; `CHAPTERS` has 05 THE WAY IN and 06
THE WAY OUT, from the briefing's list (`Story.EXTRA`, question 5).

**Validation.**

- `tests/story-c05.test.js` *(new)*: 68 checks in the real sim through
  `C05.Stage`: the ground; the start and its hint; opening from the top,
  from beside it, and by a tunnel of his own (A21, A36, A38); a block put
  back (A37); down on foot; the fight and Gary (A22); the reunion with
  its labels, and skipped; D02 not mid-fight; a knockout and RETRY with
  stale events ignored; RESTART CHECKPOINT; spawn and Gary faults; A39
  from Gary's anchor with no blocks (8.5 s, 6 jump presses, no double
  jump); every C05 cue bound; progress.
- `tests/story-c06.test.js` *(new)*: 78 checks: the section and its
  notice (A23); A39 on foot with no blocks, fight and all (the climb 4.8
  s, 6 jump presses); the fight, G01 cut by it, nothing said in it; D01,
  H03, the H04 timing; A25 twice; A37; A24; the epilogue and E1/E2 in
  order with their labels, no palm, no wave (A27); A26; E1 skipped; a
  knockout; RESTART CHECKPOINT; RESET SECTION with B sealed and the stair
  walled (A40); load and spawn faults; every C06 cue outside the palm
  coda bound; progress.
- `tests/browser-c05.js` *(new)*: 48 checks in Chromium: the row of five,
  the start, one dig, W held across the junction and down the stair, the
  fight, a knockout, Gary, W to him, the reunion line by line, the
  result, REPLAY with skip, CONTINUE STORY from chapter 04, TEST VERSIONS,
  a phone.
- `tests/browser-c06.js` *(new)*: 57 checks: the row of six two to a
  line, the start with its notice, W up the stair, the fight, a knockout,
  D01, a block in B, RESET SECTION, the ending line by line, the result,
  KEEP EXPLORING, REPLAY CHAPTERS, CONTINUE STORY from chapter 05, TEST
  VERSIONS (no REPLAY CHAPTERS there), a phone.
- `tests/browser-c04.js`: the result offers CONTINUE STORY into chapter
  05. `tests/browser-story.js`: "holding F knocks Gary out" waits 10 s,
  not 6: Gary is a fair target about 4 s after his offer first shows, and
  6 s was too tight on a loaded machine (it failed on T11's commit too).
- `npm test`: 891 checks. Every browser suite passes.

**Files:**

- `game/c05.js`, `game/c05play.js`, `game/c06.js`, `game/c06play.js`
  *(new)*.
- `game/c04.js`: `voxels(S)` split out of `build`, so chapter 05 can dig
  into the same ground. `game/c04play.js`: CONTINUE STORY.
- `game/story.js`: `INSTALLED`, `CHAPTERS`, `EXTRA.C05`, `EXTRA.C06` and
  the three `C06_RESET` words.
- `game/main.js`: `?chapter=c05` and `c06`, starting both, and REPLAY
  CHAPTERS (`ctx.chapters`).
- `game/style.css`: the chapter row two to a line from five chapters.
- `game/render.js`: a world swap clears the floating words (a ▼ or a
  "+120" from the shaft no longer fades over the epilogue).
- `index.html` and `sw.js` (`v29-way-out`).

**For the playtest:**

- Do 05 and 06 feel like the same mission twice (gate P3's first
  question, again, now with the real chapters)?
- Is the reset notice clear, and is starting chapter 06 next to Gary in
  the chamber right? It is the section the briefing asks for.
- Is it clear that Gary waits and is up top "a little later"?
- The ending: does E2 land after E1, and is the result's KEEP EXPLORING
  worth having?
- The fights: still too easy?

### T13: P4, the full silent campaign, then audio

- End-to-end mute, skip and replay.
- Regression: every suite above plus the A-tests for enabled features.
- Target-group validation per §11 of the package (ages 11–13, with
  consent), before the final audio and content freeze.

### Cross-cutting work that comes up along the way

- **Level config per chapter.** Follow the `C01` shape: anchors, regions,
  spawns, encounters, countdown, stock, and a builder per chapter. No
  general quest DSL.
- **Dutch localisation.** Add an `nl` column to the sheet. The generator
  emits it, and `Story.say` picks the language. `Story.EXTRA` (BACK) gets
  its Dutch word next to it.
- **Performance.** Run the A34 protocol on real devices before T08: 10
  retries plus mode cycles, frame-time median/p95 against the phase 5
  numbers.
- **Debug trace.** The bounded event trace the package asks for is a
  ring buffer of `{epoch, type}` in `storyplay.js`, shown through
  `HANKY.story`.

## Questions for the designer

Only the ones the code could not decide. The first four are answered, so
the next open item for chapter 01 is the playtest of gate P1. The fifth
came with chapter 02, and the sixth with chapter 06. Gate P2's
questions (the camera fix, how strict "open" is) are answered under T05,
"Gate P2: the verdict". Gate P3's four questions (merge or not, Gary's
return, reset or live, the fights) are under T06, "Gate P3: the evidence
so far", and are for its playtest.

1. ~~**A cancel label.**~~ **Decided:** **BACK** stays, as the game's own
   label for cancelling a confirmation (skip practice, restart checkpoint).
   It needs no cue; a Dutch version comes with the localisation.
2. ~~**The yard.**~~ **Decided:** the sunken yard with the two-high ledge
   stays as built. The "optional low ledge" and the 3×3×1 practice pit
   from §5 stay out.
3. ~~**Wave 2 handoff.**~~ **Decided:** wave 2 goes on in the same world.
   C01_H29 was changed to match, and the handoff is built and tested.
4. ~~**Gary.**~~ **Decided, for now:** Gary stays the grey dummy block with
   a name tag. A look of his own can come with later model work, and
   nothing in T05–T13 depends on it.
5. **Chapter titles.** The cue sheet has chapter 01's title (M00_H02,
   THE FIRST DAY) and no title for the others. The menu's chapter row
   needs them, so chapters 02 to 06 take theirs from the briefing's
   chapter list (§6): THE KING OF SOMEWHERE, A HOLE NEW WORLD, UPPER
   MANAGEMENT, THE WAY IN and THE WAY OUT, kept in `Story.EXTRA` until the
   sheet has cues for them. Should M00 get a title cue per chapter?
6. **Chapter 06's reset notice.** The briefing asks for an explicit
   notice when chapter 06 starts from its own section, and the sheet has
   no row for it. The game says "This chapter starts from its own section:
   B is open and Gary is waiting. Hanky has full health, 10 blocks and the
   pea-shooter. Changes made before it are not kept.", with RESET SECTION
   and its question beside it, all in `Story.EXTRA`. Should these become
   cues?
