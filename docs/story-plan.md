# STORY: audit and implementation plan

This document puts the story package in [`docs/story/`](story/) into effect
for HANKY. The package is *HANKY-Masterpakket v2*, "design lock 2.0".

It has three parts:

1. **T00, the audit.** It describes the real code, with file and line
   locations, and records the test baseline.
2. **What is built now.** That is T01–T04: chapter 01's trial, silent,
   behind a switch.
3. **The plan for T05–T13.** It covers every remaining step and the gates
   P1–P4, each mapped onto the code that exists.

The package's own instruction is: "T00 uitvoeren… daarna alleen P1/kleinste
noodzakelijke storyhooks in kleine toetsbare commits. Geen volledige campaign
implementeren voordat P2/P3 de haalbaarheid aantonen." This branch does
exactly that. Chapters 02–06 are planned here, not built.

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
- When C01 is done, the menu button reads REPLAY CHAPTER (M00_H15).
- CONTINUE STORY (M00_H13) is only offered when C02 is installed, which
  it is not yet.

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

### T10: C03, *A Hole New World*

- **Exploration.** An authored descent to a designated old chest, using the
  same fixed-loot adapter. A random chest never triggers the lore.
- **Optional hazards.** A mole (`makeEnemy('mole', …, hidden)` at an
  authored spot) and a hot spring (`openVent(w, x, z, 'bath')`) exist in
  the engine. Both stay off until a playtest shows they add something.
- **Separation scene.** Text, Gary absent, with the danger at A shown.

### T11: C04, *Upper Management*

- **Route.** The GOD reveal (R1) as a text sequence, then the platform route
  to B, built from T06.
- **Flyers.** `makeEnemy('flyer')` with the switch off by default. If
  enabled, they spawn only on a wide platform.

### T12: C05/C06, *The Way In* / *The Way Out*

- **Built from T05/T06.** The B opening (`shaftReached` +
  `openingClearNow`), the encounter, the reunion and the exit.
- **No escort AI.** "A little later..." is an authored epilogue with Gary
  and Tready at anchors.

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

Only the ones the code could not decide. All four are answered, so the
next open item for chapter 01 is the playtest of gate P1.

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
