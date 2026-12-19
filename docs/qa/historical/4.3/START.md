# HANKY · Story 4.3 — Make finding Gary feel like relief

**Status: built, ready for controlled player trial; not accepted or deployed.**

Continue the Story 4.2 trial, preserving earlier changes. The player question is whether “Hello again.” changes from a practice joke into relief after finding the missing Gary underground. The technical candidate is supported by simulation and an actual bundled chapter-session smoke test with stubbed rendering/DOM. A comparison with real players remains necessary to establish the emotional effect.

## Play

Open the separately delivered **HANKY-4.3.html** in a WebGL-capable browser. Choose **TEST VERSIONS → CHAPTER 05** (or append `?chapter=c05` to the file URL), then PLAY. The ordinary campaign continues as before. Use the existing SOUND toggle for the silent comparison. Keep Story 4.2's standalone unchanged as the control.

## The smallest candidate

- After the entire four-enemy encounter is safely resolved, Gary appears at the mouth of his existing niche at (53.5, 31, 98.5), not three blocks further into it. If that spot is blocked or occupied, search safe nearby locations and then the original anchor. No tunnel, stair, cap, encounter roster or stock changes. C06 still uses the original canonical anchor.
- Meeting requires *current* proximity and an unobstructed ray between tanks. It is not awarded because the player earlier visited the niche, or through a player-built wall. A failed placement remains recoverable through the existing retry.
- Retire obsolete dialogue and HUD warnings at the transition out of combat and into reunion. Remove Gary's generic spawn particle burst; retain the existing directional marker until he is actually met. Hide the previous control help while the greeting plays.
- Extend the existing silence row C05_S01 from 700 ms to 1,250 ms, a 550-ms increase allowing the existing 1.1-second combat score pop to fade even on a fast approach. No new line, voice, music, forced camera angle, control lock or cutscene. The actual greeting remains **“Hello again.”**
- A restart confirmation cannot cover the reunion. BACK permits the valid current encounter to continue; YES restores first, with no stale award. Same-step last kill and knockout remains a knockout, and retry still invalidates stale events.
- Existing text/dialogue and recap remain intact. “Gary found the other end of the passage. Clear the way back.” is always the result recap, even after skipping, with no requirement for prior C01 practice or receipt.

## Apply to source

Choose ONE patch:

- **HANKY-4.3.patch**: incremental against exactly the Story 4.2 trial source.
- **HANKY-4.1-4.3.patch**: cumulative alternative against the original `1.2-silent/hanky/` from the supplied HANKY-1.1-1.2-1.3 archive. Includes 4.1, 4.2 and 4.3. Do not apply it to a source already patched with those stories.

Both patch paths passed git apply --check and were applied and compared byte for byte with the candidate. The offline standalone specifically derives from HANKY-4.2.html, not from a clean rebuild of the served source; earlier default, audio and local-file adaptations are preserved. Served source cache version is v47-gary-reunion. The actual live main C05 file matched the baseline blob cd5deed3bdc58170ef727fee47bd8daba854ed72 when checked; the hanky-bmad board ref was unavailable (404). No GitHub write or live board status change has been made.

From the matching source folder:

```sh
git apply --check /path/to/chosen.patch
git apply /path/to/chosen.patch
node tools/cues.js --check
node tests/story-c05.test.js
node tests/story-c06.test.js
node tests/story-finale.test.js
npm ci
npm test
npm start
```

With a local server, Playwright and installed Chromium:

```sh
HANKY_URL=http://localhost:8080/ node tests/browser-c03.js
HANKY_URL=http://localhost:8080/ node tests/browser-c04.js
HANKY_URL=http://localhost:8080/ node tests/browser-c05.js
HANKY_URL=http://localhost:8080/ node tests/browser-c06.js
```

For the standalone comparison, put the two HTMLs beside the package, then use Node:

```sh
node evidence/compare-reunion.cjs /path/to/HANKY-4.2.html /path/to/HANKY-4.3.html
node evidence/check-bundle.cjs /path/to/HANKY-4.3.html /path/to/HANKY-4.2.html
```

## Verification · 19 December 2026

| Observable | 4.2 control | 4.3 candidate |
| --- | --- | --- |
| Tank-eye raycast to Gary from six sampled chamber locations | 3/6 clear | 6/6 clear |
| Fast approach: final kill to first greeting subtitle | 0.72 s simulated | 1.27 s simulated |
| Pre-existing build warning during reunion | Remains | Cleared |
| Restart confirmation open on final kill | Greeting plays underneath modal; already DONE | FIND; no greeting until BACK; YES restores |
| Chapter 05 unit checks | 68 pass | 92 pass |

These are controlled simulation observations, not camera visibility, real elapsed time, player recognition rate or proof of emotional impact. The raycast samples are fixed points, not randomly sampled players. The careful and fast routes include real walking input through the shaft, stairs and chamber, actual cap dig, scripted waypoints, controlled survivability and staged sim kills; other tests use teleports or explicit terrain edits as documented. They are not unaided playthroughs.

- A21 / A36 / A38: alternate tunnel cannot claim B open; reaching first or opening first both count only after actual clearance and shaft reach.
- A37: replaced obstruction blocks first opening success until removed, and C06 refuses to complete the surface exit while the passage is obstructed.
- A22: no Gary before real clear; after safe clear, current visible near encounter occurs only once; a player-created barrier prevents false reunion and is recoverable. KO/retry, restart modal and stale events tested.
- C05 silent fixture executes the actual bundled C05Play in VM with real Sim and stub DOM/Render/storage/audio. Confirms silence, clean card, greeting/subtitles, skip, unchanged final recap, save and C06 handoff with no C01 memory. The standalone's 28 game scripts parse; only three module bodies differ from 4.2; other content is preserved.
- Regression: C03 100, C04 103, C05 92, C06 78, finale 70 checks passed. Full suite: 1,292 pass, 1 fail (baseline-known music server test could not connect because ws module missing locally). Cue sheet 248 cues, 22 sequences up to date. No shared simulation or audio renderer changes.
- Browser suite was updated to check a fresh no-practice muted run, skip/recap, and no competing card content; syntax checked, **not run**. Chromium binary missing. Actual WebGL composition, sound, touch on a real phone, installed-service-worker upgrade/offline run and human playtest remain open.

## Field decision: compare without coaching

Use the attached observation template and the same chapter setup for 4.2 and 4.3. Prefer independent first-time participants per build to avoid priming the reunion. Include a careful descent, racing to the niche before the last kill, and a sound-off replay. Include at least one player without prior C01 practice. Let players look and move normally; don't tell them to find the faster route or expect a callback. If they do not finish, record why, not just successful sessions.

Ask **after** play: “What changed when Gary reappeared?” “Where did you think you needed to go next?” “Did you think the game was waiting for you at any point?” Record whether the greeting was seen, heard or skipped separately (the silent HTML does not add a recorded greeting). Count camera adjustments and whether the player recognizes Gary promptly. A moment can feel different even without Chapter 1; never demand recognition of the earlier callback.

Recommendation: trial 4.3 first because it corrects demonstrable competing UI and line-of-sight problems without adding content or slowing controls. Keep the 1.25s beat only if a real player recognizes Gary or experiences relief without mistaking silence for a stall. If the pause feels slow, test the 0.7s original delay with the new sightline and safety fixes. Retain the proven correctness fixes either way. Story acceptance and 4.4 require the player and integration gates, not this package alone.
