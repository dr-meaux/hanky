# HANKY · Story 2.2 — Make every refusal earn a new response

**Narrative systems designer · Build · M · R4 · 19 December 2026**

**Recommendation: keep this small narration-context change for review.** Do not mark the story Accepted or deploy yet: prerequisite 1.3 and an independent player pass have not been verified.

## Starting revision and boundaries

- Repository: `dr-meaux/hanky`, `main` at `c437d0e6ea370c6879aa187431284fbcbfd4d7cf` (v43-theme-song). Work is on an isolated local candidate, not on live main; neither the remote repository nor the game deployment has been changed.
- The accessible [live planning board](https://chatgpt.com/space/page_adc41c9f54b08191bc2acac9750a3986) still lists the earlier 2.2, “Cage, wall and gap with a way back”, depending on 2.1. The supplied assignment is the newer scope; I did not overwrite or advance the older board entry. Prerequisite 1.3 acceptance evidence was not available.
- Use the established workflow in README, `docs/story/HANKY-Story-Bible.md`, `docs/story/HANKY-Disobedience-Plan.md`, the cue manifest, `game/story.js`, `game/storyplay.js`, `game/rebellion.js` and `game/presenter.js`. Real player action and current scene, not inferred intent, govern each response. Keep Gary willing, keep the ordinary shooting order, no new HUD solution, no mandatory narration wait.

## Finding and smallest change

The existing branch correctly admits two positive-damage slams before a shot KO, recognises a real under-wall route, leaves the far pad arrival separate from the final slam, and restores normal practice. The weakest distinction was **when an explanation is no longer true or useful**. On the baseline a queued entrance could play after Hanky had crossed the obstacle; an active entrance could continue after that crossing. A cancelled cage swap could also leave “Right. I can fix this.” eligible. A first guard-only prototype exposed another case on an input-only muted touch run: RB_N09 (“No walls. No ground between you. Nothing to interfere with the shooting.”) began at game t=15.616, after four successful FLOOR builds. It was still playing when the bridge was completed. It is not a new joke at that point.

Keep the original authored lines, physics and all three obstacles. Change only the guard which controls the remaining life of the entrance/reaction cues:

- The runner records a scene-local `escaped` bit only from the real, current-epoch `escaped` event; reset/swap clears it. Cage, wall and gap entry descriptions cease to be eligible once that event happens or another scene is on its way.
- A separate scene-local `gapBuilt` bit is set only by a successful build in the gap. It expires the empty-gap description, but it does **not** earn the arrival reaction or advance the branch. A failed build, a tool selection or a fall does not set it.
- The current `parting` cue is the only one intentionally carried over the 0.8 s scene change. RB_N02 uses the same parting lifetime as RB_N07, RB_N08 and `gap_reply`, so cancelling a requested swap also cancels the explanation. Cage escape quips stop when another refusal asks for the wall. Existing presenter and voice sync cancel active captions/audio as the guard fails and skip stale queued cues.
- No cue text, cue ID, dwell, narrator recording, solution hint, terrain dimensions, stock, cooldown, damage, shot rate, movement/aim, save format, campaign, network or ordinary story facts changed. No additional content was added to the default HUD. Bumped the service-worker shell to v44-story-refusal according to README.

Changed files: `game/story.js`, `sw.js`, `tests/story-rebellion.test.js`, `tests/browser-rebellion.js`, `tests/browser-wall.js`. The production change is 15 inserted and 6 removed lines in story.js; the rest is cache version and explicit coverage.

## Real-input timing trace (ordinary STORY, no teleport or direct camera/player changes)

Actual desktop keys + mouse and emulated iPhone 13 touches from PLAY; the script observes world/runner state to release inputs, never moves actors, sets camera state or grants stock. Test instrumentation records runner events, cue transitions, stage rebuilds and the first subsequent motion. Times below are game-clock seconds from the start of each route. They are sampled on game frames; the earliest return of control is not inferred from a deliberately delayed input. Desktop ran cached offline with SOUND on, paused to read the cage entrance and deliberately reset the wall and gap; touch was the fast route, SOUND off, no reset.

| Confirmed response | Desktop action → new scene | Touch action → new scene | Caption at rebuild | First observed movement after rebuild (desktop / touch) |
|---|---:|---:|---|---:|
| First slam: warning | 1.733; no swap | 2.033; no swap | RB_N01 begins 2.000 / 2.283 | control remains available; no rebuild |
| Second slam: cage | 3.700 → 4.500 | 4.016 → 4.817 | RB_N02, “Right. I can fix this.” | +2.133 s reading wait / +0.450 s |
| Cage escape, real slam: wall | 8.200 → 9.000 | 7.083 → 7.900 | no old line; RB_N06 follows | +0.700 / +0.400 s |
| Tunnel, real slam: gap | 14.183 → 14.983 | 11.683 → 12.499 | RB_N07, “I really must start making the ground out of that.” | +0.300 / +0.500 s |
| Far platform, real slam: prepare | 22.766 → 23.582 | 19.116 → 19.932 | RB_N11, then RB_N12 | READY works; no forced movement or wave |

Every escalation occurred 0.800–0.817 game seconds after the confirmed slam, consistent with the existing 0.8 s rule plus frame quantisation. Normal return after a shot retains its existing intentional wait for “Finally.”; user-return and reset remain immediate. The prior route's parting line can still be heard on the new scene (including during the failed-bridge attempt). It is a response to the prior real action, not the fall.

### Effort and recovery timeline

| Obstacle | Desktop (slower with deliberate recovery) | Muted touch (fast) |
|---|---|---|
| Warn / cage | Two real 30-damage hits, then one terrain slam to breach cage, drive through, real target slam. Escape at 7.216, RB_N03 active cancelled at 7.233. | Same two real hits and breach; escape at 6.000. RB_N03 cancelled while queued at 6.316, never shown late. |
| Rock wall | DIG once, reset restores dirt and stock, DIG again; actual under-wall crossing at 12.899, jump out and slam. The earlier real dig fact remains. | One held DIG, one jump. Crossing at 10.266, active RB_N06 cancelled 0.017 s later; real slam at 11.683. |
| Gap failed bridge | One floor at 15.716, drive off it; real fall at 17.366. HUD offers RESET STAGE, no arrival or clearing. User reset at 17.499 restores 63 stock and pads, keeps actual facts exactly. | Not attempted in the fast route. |
| Gap crossing | Eight successful FLOOR inputs after reset, actual far-pad arrival at 22.199 (~4.70 s after reset). RB_N10 at 22.216. Real final slam 22.766. | Eight successful FLOOR inputs, far-pad arrival at 18.533 (~6.03 s after gap scene). Empty-gap description cancelled in queue at 15.516 (four floors already placed). RB_N10 at 18.549. Real final slam 19.116. |

In both successful bridges the initial 63 stock became 18, enough for two full spare floors. Overlaps mean eight individual build actions, not eight full 9-block expenditures. Actual bridge arrival alone does not advance. On final slam the clearing builds with 45 stock, no Gary, PREPARE, no awarded shot KO or completed chapter. READY begins the existing nine-enemy mixed wave; RETURN TO NORMAL TUTORIAL restores ordinary preparation.

**Decision on effort:** the build-and-walk sequence is the longest repeated mechanic in the fast route (about 6 game seconds), but remains a different taught world use from breaking and digging. No human first-time player has yet said the joke and reported that the rest is labour. Do not shorten terrain speculatively; if that observation occurs, tune bridge work alone and rerun both routes, fall and direct shooting. The current patch shortens stale delivery only.

## Verification

- Baseline Node: 1,248 passed. Original baseline browser-rebellion and browser-wall suites passed; new targeted regressions deliberately fail against unchanged main (13 failed checks), reproducing the missing scene context. The first prototype's touch trace is kept separately so it is not misrepresented as unchanged main.
- Final `npm test`: **1,273 passed, 0 failed**; `node tools/cues.js --check` passes. Story unit suite covers real miss, one actual slam then real shot KO, same-batch and protected/duplicate cases, actual under versus over (alternate RB_N08), fall and placed-floor non-arrival, all three return paths and reset/epoch handling. New tests exercise real presenter queued and active guards; positioned Node fixtures are not unaided play.
- Final `browser-wall.js`: **80 checks passed**, desktop and muted touch; eight escalation swaps across both profiles, desktop wall and gap resets, a deliberate failed bridge and truthful recovery, default HUD unchanged; the traces show no entrance start after confirmed escape or gap build. Desktop cached offline, and touch card tested at 320×568 and 844×390.
- Final `browser-rebellion.js`: **71 checks passed**; checks the slit both visually and by real held F, cage terrain destruction by slam vs shot, wall shot and return, gap shot and return, reset held inputs, menu exit/re-entry, `?rebellion=off`, and phone shot KO. The script explicitly repositions/aims for some contacts and stubs the speech-synthesis interface to test caption/voice correspondence; it is **assisted recovery coverage**, not an unassisted playthrough.
- Final `browser-story.js`: **90 checks passed**, ordinary shot-first practice through completion, checkpoint and retry, normal modes, phone UI, menu clear, no console errors.
- `git diff --check` and clean `git apply --check` pass against the pinned baseline. No production renderer or online code changed, so no additional network protocol change or online smoke is asserted for this assignment.

## Handoff and replication

Review `HANKY-2.2-refusal-responses.patch` from the exact pinned revision; it also contains the added browser/Node regressions. Run `git apply --check <patch>` before applying. Run `npm test` and `node tools/cues.js --check`. With Playwright and Chromium available, run `npm start`, then `HANKY_URL=http://localhost:8080/ node tests/browser-wall.js`, `node tests/browser-rebellion.js`, `node tests/browser-story.js` (set `OUT` to an existing output directory). The test scripts label any repositioned path. The evidence ZIP includes baseline logs, the intermediate fast trace, final traces with per-event time and captions, screenshots of the fall, recovery and arrival, and verification logs. These are headless Chromium desktop/emulated handset runs, not a physical phone, independent human playtest, or acoustic listening test; sound flags and caption timing were observed, speech cancellation tested with the existing stub.

2.1's separate trial patch also bumps sw.js. If stacking that trial or 1.3, resolve the single version line to a fresh combined cache version and rerun on the actual integration base. Do not advance the old live board without reconciling its story IDs and verifying 1.3. Keep the candidate isolated until a first-time observer on a real phone verifies that each new obstacle answers the action, the recovery path is understood and the bridge effort earns its punchline.
