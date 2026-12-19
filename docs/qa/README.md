# HANKY review build v48 · 19 December 2026

This candidate combines the supplied stories on dr-meaux/hanky c437d0e6ea370c6879aa187431284fbcbfd4d7cf. It is awaiting browser and player review. Use the commit SHA shown on the reviewed PR for each new test. For this pre-commit copy see integrated/runtime.sha256. Do not mix data across revisions.

## What changed

| Story | Integrated behavior and scope |
|---|---|
| 2.1–2.3 | Hit feedback and deduplication of replicated effects, responses to refusals, another plan after advanced defeat. Preserve the normal simulation and online protocol. |
| 3.1 | Historical wall investigation in historical/HANKY-3.1-report.md. The old ditch observation needs rechecking on the changed terrain. |
| 3.2–3.3 | Chapter 2 crossing and approach, Gary scouting the dig patch. Compare with ?chapter=c02&ditch=original or ?chapter=c02&gary=original, changing one factor per trial. Plain launch retains the normal campaign. |
| 4.1–4.3 | Chapter 3 landmarks and remaining objectives, Chapter 4 entrance and recap, Chapter 5 reunion after combat with placement and line-of-sight checks. |
| 5.1–5.3 | Phone input and card layout, camera obstruction and opt-in frame measurements, opt-in voice comparison. Existing recordings remain the default. Missing takes stay captioned. |
| 6.1 | The result dialog offers a new Chapter 2 world, the same arena continuing into Waves, or the menu. Focus starts on the dialog. |
| 6.2 | Paired simulation and online checks. No balance changes inferred from automated runs. |
| 7.1 | Original 45-case matrix and logs in ../bmad/evidence/2026-12-19-7.1. Preserve all original statuses. Scope each finding to its source build. |

The supplied first-play, silent ledge and single-narrator changes are shared prerequisites. The Chapter 2 standalone buttons and forced start are excluded. Both impact and camera state reset on world changes. Chapter 5 profiling preserves the quiet reunion. The cue manifest and CSV now have 249 unique rows including C01_H30 at order 249. The offline cache includes perf.js.

## Reproduce the technical checks

Use Node 24, npm ci, npm test, node tests/server-wave62.js and node tests/probe-wave62.js > paired.json. Compare paired.json with integrated/probe.json. The local run used Node 24.24.0 and ws 8.21.3 sourced separately at its locked version. GitHub CI uses npm ci. Treat any nonzero exit as a failure even if the runner reports zero failed assertions.

The integrated folder holds the local suite, 21 two-client server assertions with assisted KO timing and 36 deterministic runs. Six seeds × two tactics × three starts reproduced the supplied probe byte for byte. Wave 2 cleared in 8/12 fresh, 11/12 handoff and 12/12 co-op scripts. Other runs ended in team KO. These are scripted outcomes. They do not measure preference or unassisted difficulty.

The QA workflow runs on pushes, pull requests and manual dispatch. The Chromium job uses software rendering with mobile emulation and two browser contexts. Its first run is pending. GitHub Actions artifacts expire after 30 days or earlier under repository policy. Preserve relevant sanitized summaries and issue links in a reviewed commit under docs/qa before expiry. The checked-in integrated evidence remains in Git history.

Historical files are source-specific records. Their paths, instructions, prior test numbers and limitations refer to earlier packages. The original source fingerprints are in historical/sources.sha256. For A45, this candidate rejects drift in manifest IDs, English, gates and recording rows. Maintain recording-ids.json for deliberate shortlist edits. The added negative tests cover the reported mismatch. Cue QA still owns missing-media fallback and independent retest. For A32 and A33, retest offline update, storage denial and reload on the served build. For A44, check shipping defaults separately from ?rebellion=off. Recheck A31 on physical phones. Release sign-off and field gates remain open.

## Record real playtests in GitHub

1. The owner recruits three new desktop and three real phone players with consent. Use a clean profile. Hand over the game alone. For menu choice say “Play Hanky. You can stop whenever you want.” Record the first choice before requesting Story. Follow ../story/HANKY-Playtest.md for the directed chapter and any later demonstration. Never coach a secret during unaided play. A happy instruction follower is a valid result.
2. Keep the roster and private notes outside the repository. Record device class, exact build, audio, control conditions, help, first meaningful movement/look/action from control handoff, Gary interaction, first terrain decision, tactic and consequence, recovery, retelling, first repeated frustration and voluntary next choice. Use historical/6.2/evidence/field-observation.md for Waves. Test audio separately. Stop at withdrawal. Never submit names, screenshots of people, chats, raw recordings or session identifiers.
3. Copy template.json outside the repository. Replace commit with the full tested Git SHA. Choose the next unused positive batch number for that SHA. Add one row per distinct combination of device, menuCondition, yard, audio and route. Allowed values appear in tools/playtest.cjs. Use control only for an actual control build. Record the condition definitions in the PR. Keep different builds in separate files.
4. Count unique first-time people once in menu.n, including noChoice. Use unprompted.n only for eligible independent play before hints. Count each behavior once per eligible person. Help marks subsequent assistance. Consequence means the player recognized the outcome of an unaided tactic. Next counts must total n. Enter timed as the number with a measured first input and inputSeconds as their summed whole seconds. Use inputSeconds / timed only when timed is positive. Directed and demonstrated passes have independent denominators. Never add those counts to first-time totals. The owner checks duplicates privately across batches. Do not pool device classes or publish identifiable small groups.
5. Run node tools/playtest.cjs /path/to/aggregate.json from the repository root. It creates a new docs/qa/runs/<commit>-<batch>.json and refuses overwrites. Run npm test. Commit only the validated file and a sanitized summary through a PR. The owner must submit and merge the record to retain it on GitHub. No gameplay data leaves the device automatically.
6. In the PR compare first choice, unprompted tactic and consequence, and understanding by device. Report counts over eligible totals, rank repeat friction by affected people, and flag ties. For each change record keep/revise/cut or insufficient evidence, observed behavior, one alternative explanation and the smallest discriminating test. Give each blocker an owner, reproduction, retest build and outcome. Keep the gate open while blocked. Prioritize 5.1 if switching or occlusion leads. Record the exact carry-forward SHA and the epic retrospective. No participant results or opening decision exist yet.
