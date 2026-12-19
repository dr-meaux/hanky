# HANKY · Story 6.2 — Make the next wave invite a new plan
**2026-12-19 · Systems design / multiplayer QA · R7, R8**

**Recommendation: KEEP the existing wave rules and rest interval for now.** This is a technical probe, not a shipping feature or an accepted field decision. Ready for review and human coordination testing. No new gameplay code, wave scheduler, UI cue, enemy roster, reward, chapter flag, audio asset, or service-worker version was changed by 6.2.

## Target and scope

- The supplied BMAD plan specifies comparison of fresh Waves, C01-to-Wave-2 continuation, and two-person co-op. The actual question is whether a player notices a reason to adapt and freely tries it, not simply whether an automated policy survives.
- GitHub `dr-meaux/hanky` latest reported commit is `c437d0e6ea370c6879aa187431284fbcbfd4d7cf` (menu theme song); the supplied `1.2-control/hanky` source is the corresponding local snapshot. Tested the independent **6.1 result-choice candidate** derived from it, not a merged build of earlier story variants. Online and simulation behavior are unchanged from that control; 6.2 adds four test-only files.
- A branch search found no BMAD branch and `docs/bmad/sprint-status.yaml` was not present on main (404); no live board is available in this package. 3.4 field acceptance and 6.1 owner acceptance are not established. The probe is preliminary, not authorization to close the card or integrate/deploy. No GitHub writes were made.
- Control: unchanged 6.1 candidate code and standalone silent HTML (included in the ZIP). The source is required for online tests: a hosted static page alone cannot host a lobby.

## Paired simulation evidence

**36 runs, 18 pairs:** six deterministic seeds per route, each replayed with fixed and adaptive scripted policies. Both policies build the same nine-cell wall at the start; for C01 an actual dig and wall build occur with assisted starting position. A real four-Walker trial is won using scripted aimed shots, not instant kills; the seven cells surviving it and the dug opening are checked through `Story.handOff`. Script then either fires along +z from a fixed position, or switches to tracking the nearest threat and stepping away inside three blocks when a Hopper is near or an enemy approaches outside the preset firing lane (within 12 blocks). The paired starts, first trigger and Wave 2 rosters are asserted equal. Real Sim stepping and damage run throughout. The policy changes two behaviors (aim and movement); it does not isolate a causal contribution from each or from the wall. It is intentionally not an ordinary player or proof of difficulty.

| Route (6 seeds each) | Fixed: Wave 2 cleared | Adaptive: Wave 2 cleared | Fixed: team defeat | Fixed: ≥1 player KO | Wave 2 contains ≥1 Hopper (paired seeds) |
|---|---:|---:|---:|---:|---:|
| Fresh solo Waves | 2/6 | 6/6 | 4/6 | 4/6 | 4/6 |
| Continue from C01 | 5/6 | 6/6 | 1/6 | 1/6 | 3/6 |
| Two-player co-op simulation | 6/6 | 6/6 | 0/6 | 3/6 | 6/6 |
| Total | 13/18 | 18/18 | 5/18 | 8/18 | 13/18 |

No adaptive run recorded a KO. All 36 reached Wave 2. Results are small, seeded scripted samples, not rates of human success or a representative estimate. The strongest contrary case is the **C01 route's fixed policy already cleared 5 of 6**, and the two-player fixed policy cleared 6 of 6 despite three individual KO runs. An enforced novelty mechanic would risk solving a problem that has not been demonstrated. A team may find a fort sufficient, and a fair easy victory is not a failure. The evidence supports keeping room for adaptation, not demanding it on every wave.

### Route entry, persistence and differences

| Route | Start in probe | First normal threats | First script trigger (sim seconds from probe start) | Terrain and inventory |
|---|---|---|---|---|
| Fresh solo Waves | 1 player, 100 HP, 0 points/kills; Wave 0, 4s countdown; 10 chests, 4 sleeping Moles | Wave 1: four Walkers at 4.02s. Wave 2: five active enemies. | 5.42–6.12s; out-of-lane Walker | 9 wall cells; 21 stock after building. Terrain erodes naturally. No prior chapter. |
| C01 continuation | 1 player, 100 HP, 480 points, 4 kills; Wave 1 cleared; seven surviving wall blocks, open dug cell, 22 stock. No Gary or story log. No chests before the first normal clear tick. | Normal Wave 2: five active enemies at 8.02s; 3/6 seeds include a Hopper. The clear tick replenishes chests and sleeping Moles under normal rules. | 9.13–12.77s (1.11–4.75s after Wave 2); one seed's first trigger Hopper, five out-of-lane Walkers | All 12 paired handoff runs retained seven wall cells at Wave 2 start, with dug cell open at end. A few cells were lost later in normal combat, not at transition. |
| Two-player co-op | 2 players, 100 HP each, 0 points/kills; Wave 0, 4s countdown; 10 chests; sleeping Moles | Wave 1: six Walkers at 4.02s. Wave 2: seven active enemies. | 5.17–7.95s; out-of-lane Walker | A 9-cell wall, A stock 21, B stock 30; the independent authoritative network test verifies shared edits. |

All 36 measured clear-to-Wave-2 intervals were 8.00 sim seconds (fixed tick, rounded); all 36 had 10 chests at Wave 2 spawn. No run sought a chest, and none picked one up: weapon discovery **not observed**, not evidence that chests are unhelpful. Each adaptive run changed policy at the first predefined trigger, whereas fixed runs deliberately did not. The fresh/coop triggers occurred in Wave 1, so only the handoff results directly compare a forced policy change during the first normal wave after Story. No human plan changes or voluntary retries were observed; the script stops at its declared outcome.

KO cause is recorded conservatively: all eight fixed-policy runs with a KO had uncredited hits, 7 or 8 damage on the last recorded hit, and nearby Walkers and/or Hoppers. The KO wire event does not uniquely identify the responsible NPC or environment; no exact enemy attribution is claimed. Full per-run timings, roster, health, last hit, nearby enemies, wall survival, progress and end reason are in `evidence/paired-runs.json` and `evidence/paired-runs.csv`.

## Actual multiplayer integration

The Node WebSocket server (`server/index.js`) and two independent VM-hosted `game/net.js` clients were tested with actual packed terrain, inputs, and snapshot messages. **21 assertions passed.** Fresh lobby with distinct IDs/host; host starts before Wave 1; B late joins; authoritative A build then B dig of the same cell. The recorded test trace shows A build at 0.08s (stock 30→29), B dig at 0.18s (stock 30→31), both cell `10,56,15` and before Wave 1. This is a scripted joint edit, not spontaneous coordination. Wave 1 had six Walkers. Test-only preload injects damage using the real damage routine and briefly protects the upright teammate: one down did not end the run, recovery occurred near the surviving teammate, and both down produced one identical team result per Net adapter and a return to lobby. No automatic restart. Free and Versus retained their own lives and no scheduled Wave after the normal first-wave delay, and no chapter/voice fields were in the snapshots. A second fresh co-op starts with both ready. No server/client errors. The test fixture is loaded only by the test process and exposes no network test commands; there is no production server change.

**Browser presentation:** Headless Chromium 158.0.8127.0 (desktop emulation, 1000×700, two independent contexts on one machine), actual Node server, standard menu and buttons, Sound enabled. **8 focused assertions passed.** A first entered C01 with a decoded recording playing, exited, joined an online room, and joined the two-client late-join check. The voice count never advanced beyond its post-exit value and both browser pages showed no Story HUD/modal/log or active voice during actual online Wave 1, Free, and Versus. No uncaught page errors. This verifies programmatic audio state, not acoustic quality or human listening.

**Handoff browser regression:** Existing 6.1 focused WebGL suite now runs successfully: desktop keyboard focus/select same world and Wave 2; 320×568 and 568×320 emulated touch open C02 without invented fort. Preparation and enemy resolution are assisted; these are not physical phones. **3 reported scenario passes**. Its original 6.1 evidence had browser work unrun; this is the later result, not retroactive owner acceptance.

**Other verification:** Node v24.24.0, `npm test` **1,278 passed / 0 failed**; `node tools/cues.js --check` passes 247 cues and 22 sequences. Earlier saved baseline/candidate runs had an intermittent music suite localhost connection refusal; the fresh run completed all 38 music checks successfully. No music code touched. All four new test files are manual probes (not added to default `npm test`). All production files match the 6.1 source control byte-for-byte; no need to change the offline cache for test-only files. No real device, field sessions, accessibility preference, workshop play, or public deployment verified.

## Acceptance matrix

| Criterion | Evidence | Status |
|---|---|---|
| Record starting state and persistence for fresh Waves, C01, co-op | 36 structured runs, actual 6.1 UI-to-Wave-2 check; no stale Gary and no lost dug route | PASS (technical) |
| Record first tactical change and KO cause | Predeclared trigger, first action, last hit/nearby threats; cannot attribute uncredited KO to unique NPC | PASS (script evidence), human decision pending |
| Record voluntary retry or stop, weapon discovery | Scripts ended without retry; no chest search/pickup; no human choices | NOT OBSERVED |
| Two clients: fresh lobby, late join, shared terrain, recovery, defeat | Real Node WebSocket suite, 21 checks, explicit assisted recovery/defeat | PASS (technical) |
| Free / Versus isolation | Server checks and browser mode transitions | PASS (technical) |
| No story flag, HUD or audio leakage into online game | Actual browser, including exit from active C01 narration, plus snapshot/log checks | PASS (technical) |
| Proposed cue truthful; unchanged control available | No new cue proposed; unaltered candidate source and standalone supplied | N/A cue / PASS control |
| Human two-client coordination per verification brief | No two humans recruited; real browser automation is not human play | OPEN — field check required |

## Decision and handoff

- **KEEP** current `WAVE_FIRST=4`, `WAVE_BREAK=8`, roster generation, chests and existing clear/spawn banners. The ordinary `BUILD UP BEFORE THE NEXT` clear banner and `WAVE 2 / HOLD ON` already exist. Do not promise a Hopper in advance: a Wave 2 roster can contain only Walkers. No evidence yet that the next threat was unreadable to people.
- The strongest alternative hypothesis is that people fail to notice out-of-lane attacks or Hopper movement while attending to controls. The scripted adaptive policy has perfect threat tracking, which can hide a visual/readability problem. Test that hypothesis with real players first. Only if at least two independent exposures show the same missed opportunity, compare one isolated existing banner wording change e.g. after spawn, **“HOPPERS IN THIS WAVE” only when the actual active spawn roster has Hoppers**. Truthfully keep the existing generic banner otherwise. Do not change scheduler or timing and cue together. No cue implementation is included now. If the true problem is lack of preparation time rather than threat legibility, compare the rest interval separately later. Keep the unchanged control if the new variant does not improve unprompted action and retelling.
- Next owner: project owner/playtest lead. Recruit at least two independent human co-op pairs on reachable Node server, and observe C01 continuation plus fresh solo Waves (desktop and real phone when feasible). Use the blank field sheet in this ZIP. Let each player stop freely. Try a later directed shared edit, chest search, teammate recovery and mode change only after free play, recording assistance and prior exposure. Honor the existing consent/privacy protocol. Never turn an instruction to replay into a replay metric.
- **Board handoff:** recommend 6.2 in-review with technical evidence; unresolved field requirement and 3.4/6.1 gating evidence remain open. After human check and owner acceptance, proceed to Story 6.3 (why somebody presses Play again) without introducing a compulsory reward loop. A repeated missed threat justifies one follow-up candidate; otherwise final decision KEEP control. Do not mark the live board done or deploy on the basis of these tests.
