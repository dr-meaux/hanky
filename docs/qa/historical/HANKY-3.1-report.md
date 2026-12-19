# HANKY · Story 3.1 — Explain the wall standoff

**Evidence record · 19 December 2026**  
**Recommendation: KEEP the shared simulation for now; test encounter placement and clearer recovery in 3.2.**  
**Handoff status: in-review (technical investigation delivered; owner acceptance and real-browser input check pending).**

## Decision

The immediate WALL reproduces a long, repeatable loss of pressure in both ordinary four-Walker encounters. It is not a demonstrated progression failure. Movement, digging, fire and both checkpoint recovery paths remain available, and actual simulated kills still complete both chapters.

The two stalls are mechanically distinct:
- **C01:** enemies stop flush against all nine intact bricks.
- **C02:** enemies start by tunnelling through the old ditch. Their tunnel removes the bottom three bricks and some of the knoll; they then stop at a one-block earth step underneath the remaining two rows of brick.

This is strong evidence for an encounter-level comparison, not for shipping a global AI change. The existing delay can be useful breathing room. Its duration may be undesirable if a newcomer cannot tell how to proceed. No human preference or comprehension result was measured.

## Provenance and scope

- Target: [c437d0e6ea370c6879aa187431284fbcbfd4d7cf](https://github.com/dr-meaux/hanky/commit/c437d0e6ea370c6879aa187431284fbcbfd4d7cf). GitHub compare reported `main` identical (zero commits ahead/behind).
- Source: unchanged `1.2-control/hanky` in the supplied HANKY 1.1–1.3 ZIP. Seven core source/test/lockfile Git blob hashes were compared with the pinned GitHub revision and matched; see `evidence/source-hashes.txt`.
- Independent assignment: 3.1 requires no previous story. The silent ledge HTML and 1.3 narrator candidate were deliberately **not** folded in; those are separate experiments. No game files, audio, cues, cache version, levels or production branch were edited.
- The live `hanky-bmad` branch / sprint-status file returned 404, and the supplied archive contains no runnable board. The supplied plan is the last available board snapshot. This is a local handoff for review, not an update to a live board or a claim that the owner accepted 3.1.

## Experiment 1 · Compare the walls

The fixture loads the actual C01/C02 terrain, simulation, standard WALL planner, building rules, and authored spawn coordinates. It starts at the same locations as Experiment B in the supplied plan. All players begin at full health with protection disabled, 30 stock and the chapter weapon: C01 pea-shooter, C02 scattergun with 22 shells. Preparation and C02's chest collection are skipped in this matrix (the checkpoint probe exercises the chest separately); the original chest remains in the world.

Each row represents ten seeded runs, seeds 1–10, a fixed 1/60 s step and a 45 s deadline, ending early only on genuine KO or four logged kills. All idle outcomes in a row were identical, so these repeats are determinism checks, not independent samples of human difficulty. No physics, enemy, damage, HP, or cooldown is modified after setup.

Coordinates are (x, y, z) in blocks. Standard WALL uses the existing 3×3 piece, one voxel thick, facing +z. It is placed once through `anchorOf`, `plan` and `build`. The two farther-back fixtures move the initial player position only, leaving the wall fixed. The offset wall is built from x=66.5, then the player starts at x=64.5, leaving a lane around the west end. All nine cells are placed legally in each wall case.

| Chapter | Player at wall-near | Wall cells (inclusive) | Back 1 / back 3 | Offset wall |
| --- | --- | --- | --- | --- |
| C01 | (64.5, 40, 66.5) | x=63–65, y=40–42, z=67 | z=65.5 / 63.5 | x=65–67, y=40–42, z=67 |
| C02 | (64.5, 42, 62.5) | x=63–65, y=42–44, z=63 | z=61.5 / 59.5 | x=65–67, y=42–44, z=63 |

These are initial test placements, not a reconstruction of a human walking to the fort. All subsequent motion is handled by the real input-to-physics simulation. Exact nine-cell lists, spawns and per-run details are in `runs.json`.

### Results: idle, 10 seeds per row

Times in simulated seconds from spawn, rounded to two decimals. A dash means not observed in the 45-second window. All rows have zero kills.

| Chapter | Setup | First damage (s) | KO (s) | KO / 10 | HP at stop | Brick cells removed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| C01 | No wall | 7.20 | 16.80 | 10 | 0 | – |
| C01 | No wall, back 1 | 7.43 | 17.03 | 10 | 0 | – |
| C01 | No wall, back 3 | 7.90 | 17.50 | 10 | 0 | – |
| C01 | WALL, immediate | – | – | 0 | 100 | 0/9 |
| C01 | WALL, back 1 | 11.50 | 21.10 | 10 | 0 | 4/9 |
| C01 | WALL, back 3 | 11.93 | 21.53 | 10 | 0 | 2/9 |
| C01 | WALL, west side open | 7.20 | 16.80 | 10 | 0 | 0/9 |
| C02 | No wall | 15.40 | 25.00 | 10 | 0 | – |
| C02 | No wall, back 1 | 15.58 | 25.18 | 10 | 0 | – |
| C02 | No wall, back 3 | 15.95 | 25.55 | 10 | 0 | – |
| C02 | WALL, immediate | – | – | 0 | 100 | 3/9 |
| C02 | WALL, back 1 | 15.58 | 25.18 | 10 | 0 | 3/9 |
| C02 | WALL, back 3 | 15.95 | 25.55 | 10 | 0 | 0/9 |
| C02 | WALL, west side open | 15.40 | 25.00 | 10 | 0 | 1/9 |

The no-wall controls reproduce the original plan's first-damage and KO times exactly. The near-wall result reproduces 100 HP at 45 s in both chapters. One additional seed-1 run per chapter extends the immediate-wall wait to **120 s**: 100 HP, four live enemies, no kills in each. C01 still has 9/9 bricks, C02 has 6/9. This establishes repeatable stalling over the tested duration; it does not prove indefinite safety at every wall position.

C01's back-1 wall buys 4.07 s over its matched no-wall control; back-3 buys 4.03 s. C02's back-1/back-3 and open-side configurations show no corresponding first-damage advantage over their matched no-wall controls. The original C02 ditch is already delaying the enemy and its burrowing can bypass a conventional wall.

## Diagnosis · Why pressure stops

### C01: a proximity exemption behind a solid wall

At t=45 s all four Walkers lie at approximately (64.5, 40, 68.32), feet on the ground, outside the wall's +z face. Hanky is (64.5, 40, 66.5). Enemy half-width is 0.32 blocks; wall surface is z=68. Wall clearance is zero, but horizontal target separation is 1.82. The `touch()` z-overlap threshold is 0.35 + 0.32 + 0.08 = 0.75. No player-body overlap: no damage.

`stuck()` resets its timer whenever 3D target distance is below 2.5. At the wall, measured target separation is about 1.82–1.85 and `stuckT` stays 0, even while the nearest wall contact lasts 38.07 s (113.07 s in the extended run). No Walker starts a normal jump at the immediate wall in the trace. Once collision kills the forward velocity, the next grounded acceleration from rest is about 4.2 × 10/60 = 0.7 blocks/s, or 0.0117 blocks per tick; that alone does not meet `walkStep`'s 0.02 intended-travel jump trigger. This explains the observed no-jump state more precisely than the initial suspicion of perpetual jumping. Advancing or one-block stepping a test collision box is blocked.

**Counterexample:** moving the player back one block raises settled separation to 2.82. At 10.717 s (seed 1, enemy 2), `stuckT` has crossed the four-second threshold, the enemy begins burrowing; the center bottom brick disappears at 10.733 s; damage begins at 11.50 s. This isolates the distance exemption without altering enemy rules or the wall. The offset wall gives the straight lane back and matches no-wall idle timing.

### C02: the old ditch creates a different obstruction

In the baseline knoll the first air is y=42; the ditch floor is y=37 at z=72–74. The Walkers drop in and accumulate stuck time because Hanky is far away. The first central burrow begins at 12.967 s, enemy 2 at roughly (64.424,37,72.32), target separation 11.02. A second pair begins near the ditch's front lip later. Digging is real: the no-wall and near-wall cases remove four distinct authored cells near the ditch lip (zone defined as x=46–82, z=71–75). They also tunnel through the approach/knoll.

At 15.10 s the three bottom WALL cells (63–65, 42, 63) are removed when the burrow ends near the target; the upper six bricks remain. At t=45 s all four reach roughly (64.5,41,63.32), Hanky stays (64.5,42,62.5). Their remaining-wall clearance is 0.60, so they are not standing flush against the brick as in C01. The body cannot advance and the one-block-up body also collides. The center slice shows why.

| y / z at x=64, post-stall | 61 | 62 | 63 | 64 | 65 | 66 |
| --- | --- | --- | --- | --- | --- | --- |
| 44 | air | air | brick | air | air | air |
| 43 | air | air | brick | air | air | air |
| 42 | air | air | air | air | air | air |
| 41 | soil | soil | air | air | air | air |
| 40 | dirt | dirt | dirt | dirt | air | air |

A normal Walker is 1.4 blocks high: it cannot step onto the y=42 surface alongside the hanging brick at y=43. Horizontal target separation is 0.82, just outside the 0.75 touch bound; full 3D separation is 1.293. Again `stuckT=0`, no new burrow, no jumps at the settled obstruction, and no contact damage. The first ditch burrow is not the wall-stuck event; the wall participates in the later tunnel-created lip and overhang.

**Counterexample:** same ditch and wall, Hanky just one block farther back. The burrow still takes out the bottom wall row, but the tunnel ends outside the near-wall trap, reaches Hanky and yields first damage at 15.58 s. Identical damage timing with and without that wall. With three blocks of separation, the Walkers bypass the wall without removing any of its nine bricks. The wall is not generally impenetrable.

## Experiment 2 · Recovery after 45 seconds

The near-wall fixture was repeated for each recovery tactic across seeds 1–10 per chapter, with the exact same 45 s idle wait. At the deadline the player inputs are changed, not the enemy state:
- Side + fire: 48 ticks (0.8 s) of +x movement, then fire at the nearest living body. The player crossed clear of the wall's right edge in all runs at t=45.317 s.
- Dig + fire: issue real, in-reach `S.dig` requests at a simulated .367 s interval (built material requires .35 s in the client); remove the center y+1 and y brick, if present, then fire. In C02 the bottom cell was already open, so the second request is skipped and logged as already-open. This is a legal-action test, not a camera or timed hold-to-dig test.
- Shoot through: hold level fire at the center brick until the shot breaks it, then target the nearest Walker. Projectiles actually hit and chip bricks; a button alone is not counted as a kill.

The 75 s deadline allows 30 s for recovery. Scripted aiming uses `p.in.fire` and aim vectors; no direct calls to `hurtEnemy` or `killEnemy`. Clear requires genuine four kills and no KO.

| Chapter | Recovery | Clears / 10 | Finish after wait (s) | Final HP | Scatter shells left |
| --- | --- | ---: | ---: | ---: | ---: |
| C01 | Step aside + fire | 10 | 4.62 | 68–100 | – |
| C01 | Dig + fire | 10 | 4.55 | 60–92 | – |
| C01 | Shoot through | 10 | 5.82 | 60–100 | – |
| C02 | Step aside + fire | 10 | 2.98–3.52 | 76–100 | 16–17 |
| C02 | Dig + fire | 10 | 2.37 | 76–100 | 18 |
| C02 | Shoot through | 10 | 2.17 | 76–100 | 17 |

All 60 recovery runs cleared. HP ranges can include heart pickups, so final HP is not pure damage. The exact damage log, projectile hits, terrain removals and kill times are included. These timings are properties of scripted direct aim and should not be used to estimate human success.

## Experiment 3 · Checkpoint and campaign truth

Used the shipping C01 `StoryPlay` adapter in Node VM with stubbed rendering/audio/DOM and C02's shipping `Stage` / `Runner`. No gameplay implementation copied or replaced. Story UI commands were sent through the real command adapter rather than fake success events. C02's actual chest was dug up and opened by walking into it; ammunition was awarded by Sim. Both chapters use pre-attack staging to reach the exact wall fixture.

For each chapter:
1. Build the WALL, start the real registered encounter and idle for 45 s. Four enemies remain; 100 HP; existing hint M01_H13 appears (Restart checkpoint if an enemy is stuck).
2. Walk aside via the real movement input, fire, and make a real in-reach terrain dig. Confirm checkpoint restart. The complete voxel snapshot SHA-256, player position, stock, weapon/ammo and HP are restored. Bullets and enemies clear, epoch increases.
3. Relaunch; allow the stall again. Move into the open (C02 also walks off the knoll); stop and let real contact cause KO. No injected damage, KO or kills. The campaign adapter holds the player down. RETRY restores the same checkpoint and a new epoch.
4. Launch a third time, wait, step aside, then shoot using the real input. All four enemies are defeated; C01 reaches RESULT, C02 DONE, each with `chapterComplete=true`. No fabricated progression.

| Item | C01 | C02 |
| --- | --- | --- |
| Intentional restart | COUNTDOWN, epoch 2 | PREPARE, epoch 2 |
| After actual KO retry | COUNTDOWN, epoch 3 | PREPARE, epoch 3 |
| Restored stock | 21 | 23 (30 + two dirt − nine bricks) |
| Restored ammo | Pea-shooter / 0 | Scattergun / 22 |
| Relaunched roster | 9–12 | 9–12 |
| Clear after retry | RESULT, 100 HP | DONE, 92 HP, 16 shells |

The chest in C02 is open in this checkpoint test, unlike the controlled combat matrix. Voxel hashes are recorded in `checkpoint.jsonl`. This is a headless simulation/adapter test. It is not proof of DOM focus, WebGL, camera, keyboard or touch behavior.

## Acceptance and residual gaps

| Acceptance check | Result |
| --- | --- |
| C01 and C02 separately: no wall, immediate, 1 and 3 blocks back, open side, exact cells | **Pass (simulation)** — 140 idle runs plus two 120-second near-wall runs. Baseline reproduced. |
| Separate old ditch and wall; trace distance, clearance, contact, jump, stuck, digging, damage and kill events | **Pass (simulation)** — two distinct obstructions, trace and center slices provided. |
| Route out with real input and checkpoint retry | **Pass at the Sim input and shipping adapter level** — 60 recovering combat runs plus both restart and natural KO retry paths, including completing the chapter afterward. **Real browser keyboard/touch verification still open.** |
| Determine pause, stall or progression failure; counterexample; smallest mitigation | **Pass as QA finding** — repeatable loss of pressure over 120 s, not a locked encounter. Back-one/open-side counterexamples. Keep rules and test encounter-level cue/placement. |

Existing source tests were rerun: `npm test` reported **1,220 PASS, 1 FAIL**. All 16 non-music test files and the cue check passed. The music test's HTTP request could not connect because the original server cannot load missing `ws`; `npm ci --offline` also failed because locked ws 8.21.3 is not in the local cache. No music or server regression is inferred from this environment failure. Relevant existing tests include 70 co-op, 45 fight, 86 C02, 43 story-sim and 103 runner checks. The latter includes unmodified co-op, Free and Versus checks. No network-play claim.

Browser checks could not run locally: the Chromium launcher points to a missing executable. No physical phone, rendered camera/aim, hearing, human enjoyment or multiplayer integration trial was performed. Reproduce in a browser before closing the real-input criterion. The 40-second restart hint is present, but may be misleading if the player needs to move rather than reset. That is a playtest question, not a proven UX defect.

## Handoff to 3.2

1. **Keep the baseline rules** in `sim.js`. An unconditional removal of the distance exemption can make close-range enemies dig even when they are already near enough to fight, and affects all modes. A global change needs a separate reproduced progression problem plus co-op, Free and Versus comparisons.
2. **Smallest mitigation to trial if waiting causes confusion:** retain the existing safe pause and make the escape/firing-lane tradeoff legible in C02; compare a contextual hint such as “Open a firing lane” against the existing restart hint. Do not ship the new text from this probe.
3. In 3.2 run the proposed intact strip/step and removed-strip setups, adding this near-wall/back-one/open-side regression to each. In particular, changing the ditch may change whether tunnelling creates the hanging-wall obstruction. Keep the four-Walker roster and unchanged global weapon rules; verify no-build is viable.
4. 3.2 also requires accepted 2.4 and 3.1. Do not mark the dependency cleared or deploy without the owner/reviewer decision. Suggested decision: accept the mechanical evidence once reviewed; hold any remaining browser/human criterion open explicitly.

## Reproduction

See `START.md`. `wall-probe.cjs` generates `runs.json`, `summary.json` and `trace.jsonl`; `--check` asserts the observed baseline characterisation. Those assertions are intentionally about this revision, not immutable AI design rules. A second run reproduced identical SHA-256 digests for runs.json, summary.json and trace.jsonl. `checkpoint-probe.cjs` exercises the shipping adapters. All new code is diagnostic and outside the game.

Trace samples are post-tick at 0.25 s and on jump/burrow/contact transitions for seed 1; events and per-enemy aggregate metrics exist for **all** seeds. Wall clearance is minimum AABB distance from enemy body to remaining wall voxels, contact threshold .001. The `touchGeometry` field uses the game's player-overlap predicate before protection/cooldown; it is not itself a damage event. `aheadBodySolid` and `stepUpBodySolid` test a cloned collision box .1 blocks toward the player at the current or +1 foot height, without moving the real body. `zone=ditch` for removed cells covers the authored trench and one-block lip; the remainder is labelled other. `firstDitchExit` is the first enemy on the near side at foot y≥40, whether airborne or not. Full voxel integrity for checkpoint recovery is checked by SHA-256.

