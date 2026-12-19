# HANKY · Story 7.1 · Acceptance evidence
**19 December 2026 · QA analyst · Probe · R8 · Local evidence for review**

**Decision: the mapping is complete, the release proof is not.** All 45 authored cases are accounted for. Eleven have sufficient scripted evidence for the specified runner/simulation scenario, 32 are partial, one is a reproduced validation failure and one is outside the standalone product scope. None of these statuses asserts a human playtest, a physical-device pass, or acceptance of a release. Keep all unverified critical conditions open for 7.2.

## 1. Target and scope

| ID | Exact build / purpose | Evidence boundary |
|---|---|---|
| S | User-supplied HANKY-silent.html, SHA-256 `ba309a6794fed2e52b521c3408c174fbf885ed5d26e76f9f51aa4f9b73fb6c83` | Primary artifact: actual browser opened its exact bytes as a file, and probes evaluate exact embedded code. The local wrapper is explicitly session-only; multiplayer and service-worker registration are disabled. |
| M | ZIP folder `1.2-silent/hanky`, based on `c437d0e6ea370c6879aa187431284fbcbfd4d7cf`. SW `v44-ledge-silent`; generated cue revision `2.1-disobedience`. | Actual modular Node suite (including HTTP media checks). Source tree file hashes in [source-sha256.txt](source-sha256.txt), SHA-256 of that manifest `7782d18229e0d84b9838bfaaf22b9bb555c15afb6b1e96177f3a95a9f87cf06f`. |
| Baseline | GitHub main checked on 19 December: [c437d0e](https://github.com/dr-meaux/hanky/tree/c437d0e6ea370c6879aa187431284fbcbfd4d7cf). | Remote main still points to the plan's baseline. The pinned uploaded standalone is not given a Git SHA. No remote tests or writes. |

The supplied ZIP's separate trials are not one integrated web candidate. The silent standalone is the newest expressly supplied playable artifact, so this audit treats it as S, not the 1.3 branch and not main. The source copy M differs from the control in `game/story.js`, `sw.js`, and the two added ledge test files. All 28 embedded script bodies were compared to M after stripping the identical local wrapper and outer whitespace: **23 match; five differ** (`sound.js`, `music.js`, `voice.js`, `storyplay.js`, `main.js`). See [module-comparison.csv](module-comparison.csv). The six voice files and theme within S exactly match M bytes. This establishes a bounded reason to transfer runner/sim/presenter assertions—NOT browser adapter, voice, storage, network, or service-worker assertions. It is not a full combined-build test.

Live board: attempted to read `docs/bmad/sprint-status.yaml` on ref `hanky-bmad`; GitHub returned 404, no commit found for the ref. The supplied BMAD plan is the board reference; no board task was advanced. Proposed review state: **in-review**, with owner acceptance still pending.

### Authored contract preserved

All five ZIP snapshots contain the same 45-row `HANKY-Acceptatietests.csv` (all NOT_RUN). The remote main copy returned Git blob `d066c9fc0eac81aaa5c3a1bf43d37099a46cf16b`, equal to the locally calculated Git blob. Byte SHA-256 is `3298db71c74d43f576f7e03336523df8ec41e82d7feaf52fb84c0ae92ebaacdc`. No added, retired or reordered IDs. The original remains unmodified; [HANKY-7.1-Acceptance.csv](HANKY-7.1-Acceptance.csv) is the companion. Its scenario/expected fields preserve the original wording, not a rewritten contract.

## 2. What actually ran

| Run | Setup | Actual |
|---|---|---|
| N · Node suite | M; Node v24.24.0, npm 11.21.3; locked ws 8.21.3; npm ci; npm test | **1,255 pass, 0 fail**, 10.3 s (17 test files + cue sheet). An initial run before dependency installation had a music HTTP connection failure; install fixed missing ws, and the complete rerun passed. Individual tests also rerun with logs. |
| B · Real headless Chromium | S; Chromium 158.0.8127.0 (npm-packaged binary), Playwright, Linux software WebGL, desktop viewport 1280×800 DPR 1; Pixel 5 touch emulation with 393×851 and 851×393 viewports. File URL, not hosted PWA. | Eight scripted checks passed, no page JS errors. Plain PLAY starts C01; keyboard W moves during intro. Ten Story cycles (eight MEET, one COUNTDOWN, one staged KO in WAVE_1), Waves/Free before/after, staged slams default/off, wrapper reload loss, portrait/landscape card geometry. The first run tried clicking QUIT behind the intended KO dialog and timed out; harness corrected to click modal MAIN MENU, then full rerun passed. No claim of a game bug for that timeout. |
| V · Exact HTML VM probes | S; Node VM, exact scripts and main's verbatim flag initializer; no renderer or audio engine. | 16 checks passed. All optional flags explicitly off; default branch schedules cage; repeated hit events OFF don't schedule scenes; 62 gated cues rejected with all flags off; same-document memory save and reload reset; all seven embedded assets byte-equal; absent media path returns not OK. |
| D · Data QA | M; Python import, read-only canonical/derived comparisons, temporary corrupted copies passed to actual `tools/cues.js --check`. | Current manifest has 246 matching rows, recording list has 97 matching rows. Wrong canonical ID, changed revision and dangling sequence rejected. Two deliberate derived-manifest corruptions accepted (see A45). |

Counts are check counts, not acceptance-case counts. Browser actions are automated clicks/keys, not a player's independent decisions. Staged position/aim, KO, injected saves, test fixtures and waypoints are explicitly labelled. Seed where set is local to the fixture (e.g. normal modes seed 5 in story-sim); browser seed was not forced or recorded. No FPS/latency claim, real phone/desktop hardware, actual listening, accessibility or new-player preference test. Playwright package installation succeeded using a separate Chromium binary after the normal browser download was unavailable; executable/version are pinned in the log. Complete preexisting browser chapter suites were inspected but **not** run. No historical 1.1/1.3 log was used as fresh proof.

**Evidence notation in CSV:** B = [logs/browser-probe-rerun.txt](logs/browser-probe-rerun.txt) (the actual final probe), V = [logs/standalone-probe.txt](logs/standalone-probe.txt), D = [logs/data-probe.txt](logs/data-probe.txt), N = M's `tests/<short filename>.test.js` plus corresponding `logs/<short filename>.test.js.txt`; line ranges identify the assertion block in the supplied ZIP. The cue check is [logs/cue-check.txt](logs/cue-check.txt). Source-only M claims in the matrix explicitly identify adapter or hosted conditions. The full suite summary is [logs/npm-test.txt](logs/npm-test.txt). Scripted model checks with matching source code carry over only to their logic layer; actual UI/scene/audio integration on S still needs replay. The case statuses are deliberately scope-limited:

- **VERIFIED_SCRIPTED (11):** the discrete scenario has direct, passing matching logic/sim assertions for its stated facts; browser/hardware/player review is not inferred.
- **PARTIAL (32):** some evidence exists, but an expected condition or integration step is not run, or source/runtime scope differs. The missing check stays open.
- **FAIL (1):** observed contract failure under controlled test; not a claim that the current text is incorrect.
- **N/A (1):** outside S's intentionally file-only scope. Not a pass for M or 7.2.

## 3. Material drift and findings

### QA-71-01 · A45: derived data validation can be bypassed
**Reproduced; high risk to cue-data integrity. Proposed owner: cue/data QA engineer.**

The current canonical cue CSV, manifest and recording list match; their live generated code checks pass. But the supplied generator's `load()` validates canonical rows and manifest defaults/sequences/trigger inventory; it does not validate `manifest.cues` contents against the source sheet. Running the generator with a copied manifest containing either (a) changed English for the first cue or (b) an invalid ID in that derived row returned exit 0 and “up to date.” Canonical invalid ID, revision drift and dangling sequence correctly return exit 1. Test copies only; game/cues.js unchanged. The recording list is also not a generator input; this audit independently compared the current list, not its required-data rejection policy. This is a genuine failure of A45's validation contract, not evidence that the game currently misquotes the line.

Smallest repair for a separate build task: compare unique IDs, full required fields/English, gates and version between CSV and derived JSON/recording list; enforce required references/assets, distinguish *optional unrecorded* candidates from required media; add negative tests for manifest-only text/ID corruption, recording-list drift and missing required references. Keep missing optional recordings caption-only; replay actual missing-asset fallback. Do not edit the game in 7.1.

### QA-71-02 · A33: S is intentionally session-only
**Reproduced scope limitation; critical if releasing a persistent campaign. Proposed owner: product owner + storage engineer.**

S's `HankyLocal.store` is a fresh in-memory Map per document; code uses that instead of browser storage. Staged completion of C01 made C02 available through the actual menu, then page reload cleared the progress (saved:null, done:false). A corrupt store value did not crash the VM probe and a separate mode preference survived the in-document write. M's runner has denial/corruption mocks, but not fresh browser storage evidence on this candidate. This is consistent with a self-contained offline session, not a persistent campaign. Do not equate it with a defect in main. For an offline file trial this may be accepted explicitly; for an ordinary persistent release it blocks readiness until save/replay survives reload or the limitation is explicitly agreed and disclosed in the product. Confirm scope before repairing.

### QA-71-03 · A44: rebellion default differs from the authored all-off wording
**Verified both paths. Proposed owner: Story QA / game director for contract decision.**

Cues.defaults has eight optional switches false and `rebellion:true`. Plain URL S starts C01; two real R presses after position setup led to the cage, epoch 2, caption “There. I've made it simpler.” with Voice.playing empty. At `?rebellion=off`, every optional flag is false (Story remains enabled); the same controlled hits stayed in ordinary practice, epoch 1, no cage. The VM also rejected all 62 gated individual cues, and the modular C02/C03/C04 all-off tests cover their local conditions. **Neither path constitutes a complete six-chapter all-off run.** Normal default rebellion and test URL forced-on are not identical entry logic: the query forces C01, while plain default respects chapter choice. The old contract predates the shipping-default detour. Keep both paths as separate A44 subchecks; do not silently make shipping defaults off or change the contract. Optional palm ending and second attack are not implemented in the shipping chapter runners; do not claim their variants passed.

### Other contract drift

- A17 says both facts; C03 actually requires chest + lower area + next region (A42). All six permutations are tested by matching logic; preserve authored wording and use the stricter three-fact gate.
- C05/C06 are **shipping chapters**, different from P2/P3 prototype runners. A23 is an authored C06 section reset (10 blocks, full health, pea-shooter, B open). Optional prototype live-world continuity is not established for shipping; no promise that old terrain edits persist.
- A24/39/40: protected authored rock ledges survive the tested brute death; current obstruction still matters. C06 reset restores the authored route, clearing obsolete progress. Scripted waypoint routes without stock are promising; camera comfort and user recovery after more destructive edits still need play.
- A02/A32: file scope excludes online lobby/Versus and PWA install, update and eviction. These are unrun on the eventual network-enabled / hosted release candidate, not passed by artifact packaging.
- The standalone has a first-PLAY change (Story), local-media adaptation, one-narrator-related audio changes and no service worker; M's original menu default and TTS adapter differ. Do not infer standalone audio cancellation from M's 67 voice checks.

## 4. Smallest retest order for 7.2

Prioritize irreversible progression, loss, false victory and release integrity; then input/latency and presentation. Proposed roles, not assigned people. Re-run the rows affected by any code change; all release-critical cases remain open until candidate-specific evidence or a documented reduced scope.

| Order | Cases | Smallest useful check and pass rule | Proposed owner |
|---:|---|---|---|
| 1 | A33, A02/A32 | Decide whether S is a session demo or a persistent hosted product. On exact chosen candidate complete C01, reload, replay C01, check C02 remains unlocked; corrupt/deny storage, preserve unrelated preferences. Verify network/PWA variants only on supported build. | Product owner / storage + release QA |
| 2 | A45, A35 | Add two derived-manifest negative fixtures from data-probe and a recording-list mismatch fixture. All reject without writing code; valid sheet imports; distinguish required assets vs optional captions. Missing recording in actual browser still shows usable caption. | Cue/data QA |
| 3 | A21/22/23/24/25/26/36–40 | Actual C05→C06 with cap covered, alternate tunnel, premature Gary visit, re-sealed cap, premature surface, destroy route and retry/reset. Zero-stock actual travel with camera. Victory only after all facts + current reach; no stale completion. | Campaign/traversal QA |
| 4 | A10–15, A03 | Inject load/partial spawn failure, final kill before ack, duplicate defeat and same-step KO; READY at zero; destroy fort and retry with zero stock. Force unavailable handoff and explicitly offer normal Waves. No duplicates or fake success. | Encounter/runtime QA |
| 5 | A44, A41, A04, A16–20, A42/43 | Complete all six chapters with options explicitly off and muted on same profile, without query jumps between chapters. Separately actual default detour then return practice. Include skip/recap, current cue labels and enabled flyer on/off fixture. | Campaign/narrative QA |
| 6 | A01, A29/30, A34 | Instrument resources (owned entities/timers/listeners/audio nodes) across 10 retries plus mode cycles; background countdown/spawn and delayed decode; capture frame distribution vs baseline. End state alone insufficient. | Runtime/performance/audio QA |
| 7 | A05–09, A28, A31 | Real keyboard and physical phone controls; early shot/unrelated KO, failed build vs actual placement, HUD costs/four pieces, skip every phase, DJ mute/interrupt. Monitor actual voice nodes and caption timing; observe player comprehension separately. | Gameplay/mobile/audio QA |
| 8 | A02/A32 | One hosted candidate with two real clients (co-op/Versus), ten cycles, cache install failure/eviction/warm offline/upgrade, absent audio, record client counts and SW version; never infer protocol from single-player. | Multiplayer/release QA |

Do not treat this order as a release waiver. PWA / multiplayer scope may be reduced by owner only; physical hardware and actual player/listening evaluation are outstanding. In 7.2 pin integrated SHA, cache name, cues revision, exact browser/device and seeds; archive failure traces and last known good build. Preserve this evidence and add a new dated companion for any newer build.

## 5. Reproduce / archive

From chosen archive's 1.2-silent/hanky source using Node 24 (or compatible Node, record version):

```sh
npm ci
npm test
node tools/cues.js --check
```

From the extracted evidence directory (replace file/source paths, do not edit the supplied game):

```sh
node standalone-probe.cjs /path/to/HANKY-silent.html /path/to/1.2-silent/hanky
python data-probe.py /path/to/1.2-silent/hanky
BROWSER_EXE=/path/to/chromium node browser-probe.cjs /path/to/HANKY-silent.html
```

The browser script needs Playwright available on Node's module path and a compatible executable. Set TMPDIR to a writable folder if needed; the tested browser binary is Chromium 158.0.8127.0. No video, audio output, player identifiers, account data or credentials are included. The initial browser harness timeout is kept separately for reproducibility; it was corrected in the harness, not in gameplay. Source and contract checksums allow later verification. No source or uploaded HTML has been edited, no branch merged or deployed.

**Handoff:** 7.1 companion prepared for review. Owner may accept the audit as complete while retaining A45 as a failed release criterion, A33 as a scope decision and all partial/NA release gaps in 7.2. The live board was not writable/readable and is unchanged. 7.2 still also depends on 4.5, 5.4 and 6.3; do not preempt those gates.
