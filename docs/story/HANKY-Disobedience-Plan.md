# HANKY — Disobedience & Gameplay Improvement Plan

**Revision:** 1.0 · **Status:** implementation specification, not implemented or playtested  
**Audience:** coding assistant and game developer  
**Baseline:** `dr-meaux/hanky`, commit `8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45` (main as inspected on 14 December 2026).  
**Language:** English game text and engineering instructions.

## 0. Read this first

Implement the player's new disobedience idea as the next HANKY development milestone, alongside the prioritized improvements from the independent review. This is an amendment to the existing story masterbriefing, not a replacement of the game or an instruction to rebuild the campaign. Where this plan explicitly changes Chapter 1 or 2, this plan takes precedence. Keep the existing `The Way Back` story, canon, characters, controls and chapter progression elsewhere. Inspect the current repository before editing; if it differs from the baseline, reconcile the actual code and report deviations.

**Core creative promise:** A documentary narrator tries to teach a tank to shoot. The tank repeatedly uses the world's other mechanics to defeat increasingly absurd restrictions. The narrator accidentally teaches far more than he intended. The player can obey, experiment, abandon the joke, or earn a genuinely difficult secret combat victory.

The player should be able to tell a friend: “I refused to shoot Gary. The narrator built a cage, then an indestructible wall, then took the ground away. I built a bridge anyway. Then he gave me a ridiculous wave.” This is a design target, not a measured player response.

**Do not implement the whole plan in one pass.** Work in the numbered milestones below. Each milestone must have a reviewable diff, actual tests and a playable result where relevant. Report failures and pause before advancing through a release gate. No global combat/physics/balance changes, no new game engine, no new companion AI, no live AI narration, no required voice production, no campaign rewrite. Do not push or deploy without the owner's authorization.

### Evidence and limitations

The baseline source was inspected using GitHub, but the game and its tests have not been executed in this review environment. No claim is made that the proposed geometry, difficulty, comedy, performance or audience appeal is already proven. In particular, dimensions and enemy counts below are prototype values; tune them in the running engine. The file names and existing functions cited below were observed, while new names and interfaces are proposals.

## 1. Baseline: reuse what exists

| Existing code | Confirmed from source | Required change |
|---|---|---|
| `game/story.js` | C01 yard/clearing, `buildC01`, `observe`, `Runner`, cumulative skill facts, epoch checks, normal four-Walker encounter, `handOff`, `Progress` | Branch state, guarded stage transitions, encounter config, alternate completion |
| `game/storyplay.js` | `start`, `afterStep`, `apply`, `restore`, `draw`, practice Gary, checkpoint voxel copies, result and normal WAVES handoff | Stage scene application, independent Gary invitation, branch-aware anchor/reset, challenge UI/results |
| `game/sim.js` | Existing materials, collision, shooting, slam, digging, construction, five enemy types | Prefer no changes; expose an existing value only if truly necessary |
| `game/presenter.js` | Existing cue sequencing, guards, skip/leave and text presentation | Use existing mechanisms, add only required branch guards |
| `game/c02.js` / `game/c02play.js` | Camp, ditch, fixed Scattergun loot, four Walkers, controlled encounter and checkpoint | Gary's clue, tactical variety, mixed roster adapter only if needed |
| `game/shaft.js` / `game/finale.js` | Technical prototypes for opening, descending, return route and epilogue | Later verify critical passage clearance, not full pathfinding |
| `docs/story/HANKY-Cues.csv` and `HANKY-Cue-Manifest.json` | Authoritative cue source and sequence/trigger inventory | Add new rows and gates; preserve old IDs; regenerate `game/cues.js` |
| `tools/cues.js` / `tests/run.js` | Cue validator/generator; Node runner discovers `*.test.js` | Reuse existing checks; add tests; update intentional behavior assertions |

Source references (pinned baseline): [C01 runner](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/game/story.js), [C01 session](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/game/storyplay.js), [simulation](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/game/sim.js), [C02](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/game/c02.js), [cue generator](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/tools/cues.js), [finale](https://github.com/dr-meaux/hanky/blob/8dba0f63a15f9e52bb2b8b6dbd8008bce8aedd45/game/finale.js).

Important verified constraints:

- World: 128 × 96 × 128 voxels; surface Y40, existing C01 yard floor Y37. A full voxel array is 1,572,864 bytes (1.5 MiB). Build stage variants on demand; do not keep six full active worlds or allocate per frame.
- Tank width 0.7, height 1.6 blocks. A one-wide, two-high doorway is walkable. Use a one-voxel-high firing slit at a tested muzzle/aim height, not a one-wide full-height doorway.
- Existing jump code comments describe clearing two-block walls with one jump and needing five blocks to stop a double jump. Actual trajectories/clearance must be measured, including angled jumps, elevation and camera.
- Slam range is 2.6 blocks for an equally sized tank, with a vertical check of 1.8 and forward cone. **`slam()` does not currently test line of sight against walls.** Keep Gary far enough from any initial legal Hanky position that slamming through the barrier is not trivial. Do not fix this globally just for a joke; if a player discovers a legitimate through-wall slam after movement, accept the escape.
- `ROCK` (bedrock, material 5) has `dig: 0`, `hp: 0`; `SLAB` and `PILLAR` are destructible, despite gray color. Reuse ROCK for the 'metal' wall in STORY; do not introduce metal physics or change material semantics.
- FLOOR is a 3×3 piece at foot level extending forward; costs one inventory block per placed voxel, up to 9. `nearFeet` checks the anchor, and the engine does not require support beneath every placed voxel. Existing BLOCK/FLOOR/STAIRS are sufficient candidates for a bridge, but actual placement through the input/UI must be tested. Starting stock is 30, maximum 999.
- C01's current `spawn` path is homogeneous and limited to four authored spawn positions; victory also uses `C01.encounter.n`. A mixed, larger encounter cannot be implemented just by changing a count. C02 has a similar restriction.
- `Story.observe` drains the story log after the simulation step, emits real Hanky→Gary hits and KO causes, and currently measures Gary against the original C01 yard anchor. Branch geometry must supply its own anchor, including expected Y. `storyplay.js` currently places actors using top-of-column height, which can put them on a cage roof instead of inside it. Use explicit validated XYZ anchors for enclosed scenes.

## 2. Milestone sequence and gates

| ID | Deliverable | Gate before moving on |
|---|---|---|
| D00 | Baseline audit, reproduction and local test environment | Existing tests/build status recorded; no silent regressions |
| D01 | Improve normal opening and Gary invitation | First encounter and normal tutorial remain playable |
| D02 | Branch controller, warning, safe reset and escape UI | Pure logic tests pass; no irreversible detour |
| D03 | Destructible cage | Shoot route and escape route work through real controls |
| D04 | Indestructible wall and tunnel | Bedrock behaves correctly; tunneling is playable |
| D05 | Floating platforms and bridge | Tested build route, sufficient material, recovery |
| D06 | Advanced Tutorial encounter | Mixed roster, retries, honest victory and normal fallback |
| D07 | Dialogue polish, HUD, progression, regression tests | Complete both routes on desktop and touch; no spoilers |
| D08 | Target audience playtest and balance | Decide what to ship or revise |
| D09 | Chapter 2 tactical redesign and Gary's contribution | Distinct from C01; no forced fort or weapon balance changes |
| D10 | Small voice prototype | Compare text-only vs voice; no progression dependence |
| D11 | Chapter 3 exploration and later campaign integration | Validate finale route and retain coherent lore |

**Release priority:** D00–D08 before expanding the campaign. D09–D11 are follow-up work, not prerequisites to a first playable secret tutorial. Use a development-only feature switch for the branch until D07–D08 pass. Then enable it in normal STORY, not a visible menu labeled 'secret rebellion'. Keep a way to disable it for regression and A/B tests.

## 3. D00 — Reproduce the baseline

1. Record `git status`, HEAD, branch, Node version, supported device/browser targets. Avoid overwriting existing changes. Create a separate feature branch in the developer's repo.
2. Install project dependencies using the existing lockfile/workflow (inspect first). Node ≥18 is declared. Run `npm test`; run `node tools/cues.js --check`. Run the repository's documented browser tests (inspect README and test scripts for actual invocation; do not invent npm scripts). Record failing tests as baseline failures, not new ones.
3. Run `npm start` according to README. Play C01 and C02 using input only, on desktop and touch or touch emulation. Record first actionable frame, time to first shot and first real encounter, controls/hints, KO/retry, FPS/frametime and confusion points. Distinguish real devices from emulation.
4. Capture a normal tutorial and a deliberate early slam. Verify `hit.real > 0`, `ko.kind`, `up`, `epoch`, and behavior of one slam vs repeated hit. Inspect `SLAM_DMG` (30 at baseline), Gary's HP, respawn delay, `makeEnemy`, renderer world refresh and input release. Confirm how existing browser tests start sessions and how offline assets are listed.
5. Do not proceed if baseline won't run locally without first documenting why and resolving or isolating it.

## 4. D01 — Improve the ordinary tutorial first

- Keep immediate movement/aiming and FIGHT. Keep the opening pair, `C01_N01` / `C01_N02`: “In the beginning, there was nothing.” / “Which, in retrospect, was going rather well.” Present remaining upright-tank history as a short introduction/recap rather than a mandatory long text sequence competing with controls. Preserve the final callback and the fact Hanky stood first and Gary second.
- Show Gary's “Try it on me.” independently from the narrator queue near his label or in a small reserved character text area. Visible as soon as the shooting instruction is relevant; no delay to shooting. Hide after the first real hit, stage exit or skip. If the player acts immediately, do not claim they saw the offer. Keep the existing essential recap on skip.
- Keep normal cumulative facts (`shotKoGary`, `slamHitGary`, `reachedClearing`, `digCollected`), optional builds, READY, four Walkers and current checkpoint/hand-off. Do not conflate early slamming with disobedience after the ordinary shooting goal is achieved.
- Playtest the existing sunken yard before replacing it. Arrange a small optional destructible block obstacle and visible useful building opportunity if the original route feels like a testing facility. Avoid adding mandatory camera turns, a timed lesson, or more tasks. Do not make a normal player's first encounter harder.
- Test an optional compact/practice-skip path for experienced players; the skip remains available, doesn't forge skill flags, and keeps required story knowledge. Normal path may continue with contextual hints rather than a forced action if playtests justify that change; make it a separate tested adjustment, not part of the branch logic.

Acceptance: Gary's offer visible while narrator is speaking; no input gate; early real actions count as before; SKIP PRACTICE remains a real skip; standard 4-Walker victory and wave-2 continuation unchanged.

## 5. D02 — Branching state machine and reset contract

### 5.1 Branch rules

The narrator asks the player to shoot Gary. A **confirmed positive-damage slam by Hanky on Gary before the first shot KO** gives one warning. A second distinct valid slam after that warning triggers the cage. A single mistaken button press, environmental damage, Gary hitting terrain, an invulnerable hit, or a shot KO before the second slam must not trigger the secret route. If the player has already landed some shots but has not achieved a shot KO, a deliberate second slam may still count. Never branch after ordinary shooting practice is completed.

Use the existing real-hit event, not KO only: one slam may not knock Gary out. The first hit can trigger the warning even while Gary remains standing; if he is KO'd, his “Hello again” is allowed only after a real respawn. No forced KO just for a joke. Count distinct successful attacks, at most one per simulation attack/batch; enforce the existing cooldown, don't invent additional input delays. If a slam and shot KO arrive in the same event batch, normal shot completion wins before a branch advance is committed. A Hanky KO or explicit exit invalidates pending stage transitions.

```text
MEET / SHOOT (normal)
  real slam #1 before shot KO -> WARN (still normal practice)
  real slam #2 before shot KO -> CAGE
CAGE -> real slam Gary -> WALL
WALL -> real slam Gary -> GAP
GAP  -> real slam Gary -> ADV_PREPARE
  at any CAGE/WALL/GAP: shot KO -> ordinary practice flow (see return rule)
  at any branch stage: RETURN TO PRACTICE -> ordinary scene
ADV_PREPARE -> READY -> ADV_COUNTDOWN -> ADV_WAVE
ADV_WAVE -> all roster resolved, Hanky alive -> ADV_RESULT
ADV_WAVE -> Hanky KO -> RETRY / NORMAL TUTORIAL / MENU
```

**Return rule:** a genuine shot KO in a branch stage ends the escalation with “Finally.” Rebuild the normal yard/clearing and let the existing normal runner settle using already confirmed facts. Since some practice flags may be incomplete, present only genuinely missing actions or allow the existing skip. Do not teleport straight to PREPARE unless prerequisites have been met or the player chooses SKIP PRACTICE. A voluntary return before a shot KO rebuilds the normal practice scene, disables further escalation for this run, preserves only actually earned skill facts, and offers the ordinary instructions. An explicit full chapter replay re-enables discovery. This prevents accidental loop re-entry.

**Advance by outcome, not solution:** every valid new slam in a special stage advances once. Tunneling, double jumping, building over, breaking a wall or a surprising route are all acceptable. Never require a particular number of blocks destroyed, nor disqualify an unexpected legitimate escape. Geometry should *invite* the proposed solution, not force it with invisible walls.

### 5.2 Implementation

Prefer extending `Story.Runner` and `storyplay.js`, not creating a parallel tutorial engine. Keep normal `step` logic intact; add a small explicit detour state and one guarded transition entry point. New state fields below are suggested, not current APIs:

```js
// Per C01 run; separate from actual ability facts.
rebellion = {
  stage: 'none', // none | warned | cage | wall | gap | advPrepare | advWave | done
  disabledForRun: false,
  preShotSlams: 0,
  transitionPending: false,
  advancedAttempts: 0,
  advancedOutcome: null // null | won | returned
};
```

Handle an entire `Runner.batch` before applying one advance (avoid an early hit causing a scene swap before a same-batch KO is observed). Increment epoch on every stage change, not just retry. Prevent events from old actors, bullets, callbacks and cues from changing the current stage. Keep the existing `Progress` key and normal chapter unlock logic; do not store a secret win as a new required chapter. An optional completion badge can be local metadata only, backward-compatible; no new persistence is required to ship.

`loadRebellionStage(stage)` (proposed effect): hush presenter, temporarily block action dispatch, rebuild deterministic scene voxels using existing builder/helper, clear bullets/FX/log/items/old enemies/old actors/old timers, reset damage map, increment/validate epoch, create or reposition Hanky and Gary at explicit collision-checked XYZ anchors, set HP and stage stock, clear velocity/stun/down/cooldowns and stale input, update Gary's home and observation/reset anchor, refresh renderer once, restore controls and show stage dialogue. Keep actual learned facts, one-time cue receipts and branch stage. If the swap fails, keep or restore a known safe normal scene and show a useful recovery message. Never run two scene rebuilds in one physics step. Prefer an in-place world reset compatible with `ctx.play`/renderer ownership; verify actual lifecycle rather than calling a full menu start. No permanent changes to normal mode or shared physics.

Comic transition: reuse existing burst/brief fade if available, target under ~0.5–1s on reference devices; don't fake a crash or browser restart. Immediate control afterward. Use short stage-entry text; no forced reading delay. Reset stage terrain intentionally and warn via a small persistent `RETURN TO PRACTICE` / `RESET STAGE` option; no loss of normal campaign progress. If player self-traps, falls or spends all blocks, reset current stage (not all earlier escapes); return remains available. Pause/tab hiding freezes timers. `RESET PRACTICE TARGET` should use current Gary anchor, not original yard.

Acceptance: one warning, exactly one transition for repeated hits, shot completion priority, no premature scene reset, no false facts, no stale cue/events, branch can be exited from every stage, normal mode unchanged when feature off.

## 6. D03–D05 — Design and build the three escalation arenas

### Shared geometry rules

Use the same visual language as the current yard. Put both tanks in view at the start; face Hanky toward Gary and preserve working camera/aim controls. Every layout has a clear firing lane, a playable non-shoot solution and recoverable terrain. No new graphics or materials are expected to be required. Draw simple top/side debug diagrams with measured coordinates in the actual PR. Confirm `solidAt` for spawn body volumes and projectile path; test line of fire with actual camera aim. Use existing terrain materials and authored geometry, not a custom collision override. Starting measurements below are local offsets/targets, not guaranteed final coordinates.

### D03: Cage — teach destruction

- Narrator: “There. I've made it simpler.” HUD remains `SHOOT GARY`.
- Place Hanky inside a modest destructible enclosure (e.g. roughly 7×7 interior, 6 blocks high, open top if height is sufficient; roof only if needed and camera remains usable). Use existing built/stone material and an obvious one-block-high horizontal shooting slit facing Gary. Use existing palette contrast. Avoid projectile-blocking bars in the only firing lane.
- Gary starts outside, at least ~4–5 blocks beyond the accessible front interior boundary (measure from tank center and test against slam cone). Standard gun can hit him through slit. Shooting or slamming the destructible blocks creates a way out. Jumping/building over is accepted.
- Player slams Gary again -> D04. The optional intended-escape reaction “That was not the part you were supposed to shoot.” is only valid if a shot actually broke a designated cage voxel; otherwise use “That wasn't the idea.” or no extra line. Do not build a global terrain provenance tracker for this joke. Prefer generic version if detection is not already cheap.
- Restore full health on deliberate scene change; use the normal 30 stock for this stage. Reset stage if stuck, no forced restart chain.

Acceptance: normal shooting solution works without damaging cage; cage is actually destructible; tank cannot walk through firing slit; camera remains useful; actual input can escape and slam Gary; unexpected escape advances; no assumptions about which block was destroyed.

### D04: Wall — teach tunneling

- Narrator: “I've used something a little more permanent.”
- Swap cage for a tall ROCK barrier with a firing slit and side geometry that makes the shortest path under it. A bedrock enclosure or sufficiently broad wall is fine; use at least 6 blocks height initially and avoid an easy walk around unless that is an intentional accepted shortcut. ROCK must stop above diggable soil; do not extend it to bottom bedrock. Leave enough accessible surface on both sides to descend and emerge. Make underground clearance at least two blocks tall and comfortably wide for camera and tank. Prefer a small wall/foundation cross-section rather than a long excavation.
- Gary starts far enough behind the barrier to avoid trivial through-wall slam. Same aiming lane as previous stage. Shoot wall -> no damage (use existing behavior); DIG soil below -> material and route. No new material named metal is needed. A creative stairs/bridge/overhead escape remains valid.
- On escape and real slam: “I really must start making the ground out of that.” This is appropriate only after a confirmed under-wall route if cheap to distinguish (e.g. Hanky entered an authored below-wall region during this stage). For any other route, use “I hadn't allowed for that.” Do not block progress based on this classification. If digging hint needed, show `DIG UNDER THE WALL` only as optional contextual help after experimentation, not as the main objective.

Acceptance: ROCK survives shot/slam/dig; ordinary soil is removable; shooting Gary remains possible; tunnel is achievable using existing DIG and jump; no camera/respawn softlock; alternative route accepted.

### D05: Floating platforms — teach construction

- Narrator: “No walls. No ground. Nothing to interfere with the shooting.”
- Put Hanky and Gary on two visually simple floating pads, aligned for a shot. Make pad surfaces wide enough to stand and build; use existing slab/stone voxels. Put a meaningful gap between them, above a lower recovery floor. Clear intervening terrain and nearby accidental shortcut structures, but do not prevent creativity. If “No ground” is misleading because the recovery floor is visible, use “No ground between you.”
- Measure actual maximum double-jump travel on equal-height pads. Choose gap slightly greater than reliable maximum (initial test 12–15 blocks, then tune). Do not rely on guesswork. Ensure a legal FLOOR or BLOCK route and safe stepping onto each next piece. Provide at least the number of blocks needed by the tested full-width FLOOR path plus spare; suggested 60–72 stock rather than 30 (a 15-block gap needs about 45 blocks at 3-wide coverage, before overlaps/mistakes). Keep a diggable spare pile on the home platform or a `RESET STAGE` restoring stock. Do not make floor pieces free globally.
- If falling to the recovery floor, offer `RESET STAGE` or a quick return to current start; no repeated mandatory narration. A player who builds from below or makes another legitimate route still advances upon the real slam.
- Optional line when Hanky actually reaches Gary's side, before another slam: “No.” Only once per stage. On final real slam: “Fine.” (short pause) “You can do the rest of the tutorial yourself.” Then ADV_PREPARE, never a forced wave while the player is still falling or trapped.

Acceptance: no ordinary double jump across intended gap in measured tests; enough material for proven bridge and some mistakes; floor placement works through normal input on mobile and desktop; falling, destruction and empty stock recoverable; no extra puzzle UI; both shooting and slamming paths work.

## 7. D06 — Secret advanced wave

### 7.1 Player experience

After the bridge escape, rebuild a standard open combat arena (use existing C01 clearing/base world, not a void-platform fight). Gary takes cover as usual. Preserve the secret branch outcome and learned facts; intentionally do not retain all puzzle terrain. Give full HP, normal default gun, 30–60 blocks (start at 45, tune), optional preparation and no compulsory new controls. A visible READY/START NOW keeps the joke fair. Main HUD remains reliable:

```text
ADVANCED TUTORIAL
Apparently, you know what you're doing.
PREPARE YOUR DEFENCE
READY / RETURN TO NORMAL TUTORIAL
```

On READY: existing countdown/checkpoint pattern, then `SURVIVE` with actual remaining enemies. This is an optional genuinely hard challenge, not punishment or an unbeatable gag. Start from **5 Walkers + 2 Hoppers + 1 Flyer + 1 Brute** (9 enemies, proposed). Consider two nearby arrival groups if simultaneous pressure is excessive; for MVP prefer one registered roster spawned at once from safe positions with varying distance/angles. Tune after input-only tests. Keep all normal enemy stats unchanged. No special weapon required; if test players cannot reasonably win, first tune composition, distance, stock and terrain. A very difficult optional branch is intentional, but an experienced player should be able to beat it reliably with skill.

### 7.2 Engineering

Replace or generalize only the narrow C01 encounter configuration: use a stage-specific list of `{kind, x, z, [y]}` authored spawn descriptors; normal config remains exactly four existing Walkers. Validate safe body volume and Flyer placement using the actual engine. Copy roster counts from the active config, not `C01.encounter.n`. `spawned` must confirm complete unique roster; partial spawn cleanup and bounded retry must not leave enemies from the failed batch. Deduplicate resolutions, honor KO-before-clear semantics, ignore unrelated enemies and stale epochs, do not treat disappearance as a kill. Keep one scheduler; ordinary simulation waves disabled throughout STORY. If later adding staggered waves, require explicit final spawn confirmation and don't let a temporary empty roster win. Reuse existing `S.makeEnemy`, encounter logic, `restore`, snapshot and presenter. No new AI.

Checkpoint before countdown includes normal terrain edits, items and actual player loadout; advanced config/branch stage restored as well as facts. Ordinary retry semantics remain unchanged. Preserve one-time reactions over retries, but a short retry cue may play once per retry with cooldown. `RETRY ADVANCED TUTORIAL`, `NORMAL TUTORIAL`, `MAIN MENU` always available after KO. `NORMAL TUTORIAL` returns to the ordinary preparation with a fresh normal combat arena/loadout; classify unperformed training as skipped rather than completed. Also offer a nonpunitive return during preparation and pause. No loss of unlocked chapters, no mandatory hard-wave victory to continue via the normal path.

### 7.3 Result and handoff

- Advanced victory only after all designated enemies resolved and Hanky alive. Play “Right.” then “Today, Hanky learned absolutely nothing that he was supposed to.” / “He appears to have learned everything else.” Only if the player never completed the shooting exercise; otherwise use “That wasn't the tutorial I had in mind.” / “It seems to have worked.” (Avoid claiming all skills if not actually used; the line is deliberately comic, not a skill receipt.) Gary returns safely and says “Can I have a go?” if actor actually present.
- Title `FAILED SUCCESSFULLY`; optional subtext `ADVANCED TUTORIAL COMPLETE`. Save C01 via existing `Progress.complete('C01')` once. Optional branch badge separately; no required extra chapter. `CONTINUE STORY` if C02 installed; `MAIN MENU` always.
- Normal victory continues same-world WAVES at wave 2 as before. For advanced victory, default to **same-world WAVES from wave 2, explicitly treating secret challenge as a substitute for tutorial wave 1**, only if handoff cleanup and bonus behavior pass tests (do not pretend 9 enemies match the normal roster). Label `CONTINUE SURVIVING · WAVE 2`. If compatibility or balance fails, offer `START WAVES` from standard wave 1 with clearly announced fresh arena. Never silently mislabel the transition or grant duplicate bonuses. This is a design choice for the developer to validate.

## 8. D07 — Script and presentation implementation

### New cue candidates

IDs below are proposed stable IDs following the existing generator's regex; check collision before adding. Update source CSV and manifest (feature defaults, trigger inventory, sequences and predecessor fields) and regenerate via `node tools/cues.js`. Do not hand-edit `game/cues.js`. Use existing timing/dwell, speaker labeling and presentation guard patterns. Add only lines used by the implemented path; gated extras remain off until tested. `P0` = HUD, `P1` = essential recap, `P2` = scripted exchange, `P3` = optional reaction. Narrator remains the pre-reveal label `NARRATOR`.

| ID | Speaker | Exact English | Trigger / priority / guard |
|---|---|---|---|
| RB_N01 | NARRATOR | Shoot, Hanky. Not hit. | first real early slam; P2; while Gary practice |
| RB_N02 | NARRATOR | Right. I can fix this. | second real early slam; P2; before/at cage swap, not required for transition |
| RB_N03 | NARRATOR | There. I've made it simpler. | cage committed; P2 |
| RB_N04 | NARRATOR | That wasn't the idea. | cage escape; P3; drop if stale |
| RB_N05 | NARRATOR | That was not the part you were supposed to shoot. | alternative RB_N04; P3; actual shot-broken cage voxel only |
| RB_N06 | NARRATOR | I've used something a little more permanent. | wall committed; P2 |
| RB_N07 | NARRATOR | I really must start making the ground out of that. | wall escape via confirmed under-wall region; P2 |
| RB_N08 | NARRATOR | I hadn't allowed for that. | wall escape without route evidence; P2; mutually exclusive with RB_N07 |
| RB_N09 | NARRATOR | No walls. No ground between you. Nothing to interfere with the shooting. | gap committed; P2 |
| RB_N10 | NARRATOR | No. | first actual arrival at Gary's side of gap; P3; optional |
| RB_N11 | NARRATOR | Fine. | final slam; P2 |
| RB_N12 | NARRATOR | You can do the rest of the tutorial yourself. | after RB_N11, 0.7–1.2s initial pause; P2; same transition scene |
| RB_N13 | NARRATOR | Finally. | shot KO ends a secret puzzle; P2 |
| RB_N14 | NARRATOR | I'm sure you'll work it out. | advanced wave starts; P2 |
| RB_N15 | NARRATOR | Oh, look. A bigger one. | first actual visible Brute; P3; off if no cheap visibility event |
| RB_N16 | NARRATOR | Don't let me interrupt. | successful building during challenge; P3, once |
| RB_N17 | NARRATOR | An interesting decision. | optional verified fall, P3; default OFF (may irritate) |
| RB_N18 | NARRATOR | Still enjoying the freedom? | optional low HP threshold, P3; default OFF (may irritate) |
| RB_N19 | NARRATOR | Shall we try shooting Gary? | first advanced KO; P2; only while failure screen active |
| RB_N20 | NARRATOR | Of course. | first retry; P3; not every retry |
| RB_N21 | NARRATOR | Right. | advanced victory; P2 |
| RB_N22 | NARRATOR | Today, Hanky learned absolutely nothing that he was supposed to. | advanced win without shot KO; P2; comic exaggeration |
| RB_N23 | NARRATOR | He appears to have learned everything else. | after RB_N22; P2 |
| RB_N24 | NARRATOR | That wasn't the tutorial I had in mind. | alternate win sequence if RB_N22 unsuitable; P2 |
| RB_N25 | NARRATOR | It seems to have worked. | after RB_N24; P2 |
| RB_G01 | GARY | Can I have a go? | after victory dialogue, actor present; P2 |
| RB_H01 | HUD | ADVANCED TUTORIAL | advanced prep; P0 |
| RB_H02 | HUD | Apparently, you know what you're doing. | advanced prep subtitle; P0 |
| RB_H03 | HUD | RETURN TO PRACTICE | puzzle stages; P0 |
| RB_H04 | HUD | RESET STAGE | puzzle stages/recovery; P0 |
| RB_H05 | HUD | RETRY ADVANCED TUTORIAL | after challenge KO; P0 |
| RB_H06 | HUD | NORMAL TUTORIAL | challenge exit; P0 |
| RB_H07 | HUD | FAILED SUCCESSFULLY | advanced victory only; P0 |
| RB_H08 | HUD | ADVANCED TUTORIAL COMPLETE | advanced victory only; P0 |
| RB_H09 | HUD | DIG UNDER THE WALL | delayed optional hint; P0 |
| RB_H10 | HUD | FLOOR builds a bridge from your feet. | delayed optional hint; P0 |
| RB_H11 | HUD | Reset this stage to get your blocks back. | insufficient inventory / failed build; P0 |
| RB_H12 | HUD | SURVIVE | active challenge; P0 |
| RB_H13 | HUD | CONTINUE SURVIVING · WAVE 2 | only validated advanced handoff; P0 |

Reuse existing Gary invitation and “Hello again” cues with correct real-respawn guards; if current cue is restricted to shot KO, add branch-specific equivalent or change guard carefully. Never show “Hello again” merely because a slam occurred. Essential progression and choices must not depend on reading/voice, including muted, skipped or missing audio. Optional reactions expire after about 3s and use global cooldown around 8s as starting values. At most one short combat reaction at a time; no overlapping narrator/Gary text. Do not insist on a wisecrack during a difficult fight. Group sequential punchlines, don't allow second line without first. Scene transitions should not accidentally drop setup *and* payoff: stage-entry lines may be combined with preceding reaction in a guarded short sequence for the new epoch, but progress never waits for it. Avoid repeated "No." spam on jumping in and out of a region.

### Character and lore guardrails

The narrator is frustrated, not cruel. Gary enjoys experimenting and offers consent. Do not turn the ordinary tutorial into a prison by default. Keep the optional escalation outside later critical story beats. GOD's ability to rearrange the training environment could contradict his later inability to teleport Gary to safety: treat these quick resets as a **local prepared demonstration / comic scene edit**, not proof of unlimited in-world power. Don't add a story claim that he can remotely reshape arbitrary locations or transport anyone at will. If playtests interpret it as omnipotence, use quick scene transitions to visibly new prepared arenas rather than instantaneous magic on a live world. No new explanation monologue needed. Preserve the later opening-history twist and GOD's limited knowledge.

## 9. D07–D08 — Validation and playtesting

### Required automated tests (add to existing suite)

Suggested files `tests/story-rebellion.test.js` and browser test following existing conventions; adapt names to actual repository. Test pure runner transitions separately from world geometry and real inputs. No direct state manipulation in the tests that are intended to prove ordinary playability.

| ID | Case | Expected |
|---|---|---|
| R01 | Normal shot KO first | Original normal path, no secret |
| R02 | Single valid early slam then shoot | Warning at most; normal path |
| R03 | Miss, zero damage, wrong actor, terrain damage | No branch count |
| R04 | Two distinct real slams before shot KO | One cage load |
| R05 | Duplicate hit/KO events, same attack | No duplicate advance |
| R06 | Real slam and shot KO same batch | Shot completion wins |
| R07 | Old epoch after reset | Ignored |
| R08 | Shot KO in each special stage | Return to ordinary flow; true facts only |
| R09 | Valid escape by unexpected route | Advance; no forced dig/build condition |
| R10 | All three stages via real input | Advanced prep available |
| R11 | One-block-high slit | Bullet path valid; tank cannot pass |
| R12 | Normal legal starting positions | No immediate through-wall slam bypass |
| R13 | ROCK vs built blocks | Correct existing material behavior |
| R14 | Cage roof/explicit actor anchors | Actors spawn inside clear volume; reset uses proper home |
| R15 | Wall tunnel | Diggable path and exit; no required new physics |
| R16 | Gap bridge / alternative | Feasible with supplied stock and normal placement |
| R17 | Fall/KO/out of stock in gap | Current stage reset or normal return works |
| R18 | SKIP/return at every stage | Safe normal scene, no re-entry loop |
| R19 | Advanced READY repeated / START NOW race | Exactly one complete roster |
| R20 | Partial spawn / unrelated kill / lost enemy | No fake victory, bounded recovery |
| R21 | Advanced KO and final kill simultaneous | KO takes precedence |
| R22 | Advanced retry | Terrain, stock, roster config and facts restored; old events ignored |
| R23 | Advanced victory | C01 saved once, valid epilogue/next chapter |
| R24 | Normal/advanced handoff | Correct wave number, no extra actors, timers or bonus |
| R25 | Feature disabled | Original branch behavior and test expectations |
| R26 | Missing audio, skipped text, background tab | No progress gate; no stale reactions |
| R27 | Storage unavailable | Play continues, honest save warning |
| R28 | Replay/menu/mode switch | No leaked world changes, timers, dialogue or flags |
| R29 | Cue IDs and manifest references | Generator and npm test pass |
| R30 | Desktop/touch actual controls | Both routes playable without teleport or direct `Sim.killEnemy` |

Run `node tools/cues.js --check` and `npm test` for every milestone. Run existing browser story, C02, shaft/finale and normal mode regressions where available. Browser integration can inject state to cover edge cases, but separately exercise actual aiming, shooting, jumping, digging, building and fighting using normal inputs. Document device/browser and evidence, not merely “passed”. Measure reset time and frame pacing relative to baseline, avoid global regressions. Confirm pointer/touch release during scene resets and mobile HUD readability. Test offline using existing cache mechanism; no new dependency on network for STORY.

### Formative playtest (before full release)

Recruit approximately 6–10 players aged 11–13 across gaming/English experience, with appropriate guardian consent; additionally test a few experienced older players and both device types. This is a small usability sample, not proof of universal age preference. Begin unprompted; never tell them a secret exists. After free play, a separate directed pass can ask them to try slamming instead of shooting to test the branch. Compare normal opening vs improved opening where feasible; avoid confounding voice and level changes. Note: a small number of spontaneous discoverers is not automatically failure for an Easter egg.

Record first shot time, first normal encounter time, whether Gary's offer is noticed, number who discover the warning/branch spontaneously, whether each barrier solution is understood, time/attempts per stage, genuine laughs/surprises, frustrating resets, whether the hard wave is attempted voluntarily, whether players can find the normal fallback and which event they retell. Ask neutral questions: “What happened?”, “What did Gary do?”, “What did you try next?”, “Which part would you show a friend?”, “Where did you want the game to stop talking?” Don't treat self-report as the only metric. Avoid collecting unnecessary personal data.

Release gate: no known reproducible blocker/softlock in tested routes; normal progression not materially worse than baseline; beginners can recover; experienced testers can win advanced wave using actual controls; branch feels like a discovery rather than a punishment. Proposed normal-route target 3–5 min, first shot within ~20s (not enforced timers), puzzles short enough that each reveal feels new, not repeated long excavation. If a stage is funny but unpleasant to play, shorten or cut it; if everyone finds the branch accidentally, refine warning/trigger; if it is never discovered, make the first warning more legible. No fabricated test success.

## 10. D09 — Improve Chapter 2 (after the tutorial gate)

The independent review found C01/C02 both end in four Walkers. C02's guaranteed Scattergun (22 shells) can theoretically deliver 45 damage per blast if all five pellets land; Walker HP is 45. This is a balance hypothesis, not proof the encounter is trivial.

1. Give Gary a real useful discovery: place his existing stationary actor near the marked buried chest and add a short early cue `C02_G90` (check unique): “There's something under here.” Show objective marker/loose dirt at the location of `C02_CHEST`. The actual reward is the existing guaranteed Scattergun. If player already collected it, use no stale instruction. Keep Tready's practical plan and crown joke, Gary's second-exit question and old-opening fact.
2. Prototype C02 with the existing knoll/ditch and a second approach angle. Test a single mixed encounter (initially 3 Walkers + 1 Hopper; vary spawn locations, not enemy stats). If this is too easy or indistinguishable, tune counts/spacing/terrain. Do not automatically add the disabled second wave.
3. Generalize the existing homogeneous C02 spawn descriptor only as needed; reuse proven D06 roster pattern. Ensure enemies can navigate ditch, aren't permanently inaccessible and present a meaningful tactical reason to build. Keep no-build, trench and high-ground alternatives valid.
4. Test no building vs a reasonable wall/fort vs creative trench. Look for actual benefits (less damage, time, positioning, player enjoyment) rather than mandate a structure. Test Scattergun effectiveness via real shots. If necessary tune chapter-specific guaranteed ammo only after evidence; no global weapon nerf.
5. Optional reaction after verified trench/alternate strategy: “Well. That's the opposite of a wall.” Do not implement expensive terrain classifier; only use if a cheap local region check supports it. Leave disabled otherwise.

Acceptance: new chest discovery useful and not merely dialogue, one encounter with distinct tactical feel, no required fort, checkpoint retains actual special ammo, normal completion unlock and Gary's exit-plan facts intact.

## 11. D10 — Tiny narrator voice prototype

Only after gameplay timings settle. Keep text as baseline and source of truth. Audition 5–6 lines, not full campaign: opening pair, warning “Shoot, Hanky. Not hit.”, cage entry, wall entry or “Fine.”, and victory/“Apparently it is.” double-jump callback as space permits. Prioritize a warm, dry original British documentary voice, no imitation of a particular actor. Record a few takes, compare in actual game with text-only and subtitles; use audio only if it improves comprehension and humor. Do not generate any paid voice assets without approval of cost/voice. Existing audio/cache policy, single active narrator clip, user-gesture playback and text fallback. Verify timings on real audio rather than assuming fixed reading delay. No voice-dependent progress.

## 12. D11 — Carry the philosophy into remaining chapters

Don't repeat the cage→wall→gap formula in every chapter. The player should be free to surprise the narrator through normal mechanics, but later deviations should be occasional, earned acknowledgments rather than an endless punishment route. Preserve story logic and the reliable HUD.

| Chapter | Opportunity | Implementation boundary |
|---|---|---|
| C03 A Hole New World | Explore another path, discover older chest, dangerous mole and harmless hot spring if existing spawn allows | No ordinary wave defense; optional hazards, guaranteed story facts, compact open chamber and recoverable return |
| C04 Upper Management | Make a shortcut instead of prescribed platforms | Destination region matters, not route; GOD gives necessary information immediately |
| C05 The Way In | Open old entrance from an unexpected direction | Confirm opening and chamber reach, not tool used |
| C06 The Way Out | Climb/build own exit route | Final combat resolved, route truly usable, Gary's authored return remains honest |

Before producing C03–C06, run the existing shaft/finale prototypes with real input on desktop and touch. Check camera, route geometry, and the return with zero building blocks. The current finale requires `n.open` near the cap, player surface, Gary found and exit combat cleared; this doesn't prove the entire corridor is open. Test deliberate deeper blockages. Prefer short authored checkpoints/explicit section transitions or a few bounded critical passage-volume checks that cover the agreed designed route. A free cap alone is not evidence that Gary can return. If the authored reset restores a canonical traversable route, make that transition clear. Don't introduce full NPC pathfinding; if route cannot be honestly guaranteed, adjust level layout or story abstraction. No new permanent world, physics, boss or dynamic lore system. Keep `The Way Back` emotional payoff, including Gary's “Hello again” and GOD's corrected opening. If playtests show Gary's bond fails, revisit his contribution and motivation before committing to the rescue campaign.

## 13. Developer handover and reporting template

Begin with D00 only. Before each subsequent milestone, summarize what actually exists, what changed and why; note any deviation from this plan; provide changed paths, test commands, observed results, remaining risks, and a short input-only verification procedure. Include screenshots/video where available. Keep the earlier masterbriefing and source cues synchronized, but don't modify archived design history. Prefer small patches over broad refactors.

```text
Milestone: Dxx
Baseline commit / new commit:
Scope completed:
Files changed:
Design deviations and rationale:
Automated tests run (command, output):
Hands-on input tests (device, scenario, result):
Known blockers / unverified assumptions:
Regression status:
Gate: PASS / FAIL / NOT TESTED
Next smallest step:
```

### Final definition of done for the new feature

The normal tutorial still works. A player can discover the hidden route by deliberately slamming Gary before shooting him. Each scene is a funny, playable response to the preceding escape using existing mechanics. The player can shoot, escape creatively, reset or leave. The hard wave is optional, winnable and satisfying, and a real victory advances the story. All text is synchronized with actual events, Gary remains a willing character, and the narrator is an increasingly exasperated but ultimately impressed observer. Existing modes, save data, controls and performance are preserved. Tests are actually run and the target audience experience is explicitly evaluated before committing to the rest of the campaign.
