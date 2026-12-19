# HANKY — Story 2.3: Turn advanced defeat into a second plan

**Decision: ready for review, not accepted or deployed.** Keep the nine-enemy threat. Narrow the first fast approach; harden settlement and the victory-button handoff. No normal Waves tuning, additional penalty, new HUD instruction, or changes to enemy health, damage, firing, aim, countdown or the preparation economy.

## Baseline and integration

- Upstream: `dr-meaux/hanky`, main `c437d0e6ea370c6879aa187431284fbcbfd4d7cf`.
- Branch used: `story-2.3-advanced-second-plan`, built on the delivered 2.2 candidate. The incremental patch requires `HANKY-2.2-refusal-responses.patch` to be applied first to the pinned main. The 2.3 patch was checked against a clean copy of that 2.2 baseline.
- Workflow/design/technical boundaries and [live board](https://chatgpt.com/space/page_adc41c9f54b08191bc2acac9750a3986) consulted. The board used the older label “A retry that respects my fort” and showed the dependency on 2.2. The newer assignment supplied in chat is the scope here. 2.2 still needs acceptance; no live-board status was changed.
- No remote branch, merge or deployment was performed. Keep 2.2 and 2.3 reviewable separately.

## One encounter layout candidate

The initial fastest approach was from an oblique direction. Bring the two Hopper spawns toward the center of the existing arrival sector (and slightly farther forward to retain roughly the same approach time). Leave all other spawns fixed.

| Actor | Original (x, z) | Candidate (x, z) |
|---|---|---|
| Hopper 1 | (48.5, 91.5) | (56.5, 95.5) |
| Hopper 2 | (80.5, 94.5) | (72.5, 98.5) |

The actual browser and simulation roster is **five Walkers, two Hoppers, one Flyer, one Brute**. Keep the existing warning and voluntary start. This is a geometric improvement, not evidence that a new human player understands the threat.

### Comparison — five matched simulation seeds per tactic

Time from spawn, measured in game simulation seconds. Heading is relative to the forward +z axis, derived from inverse knockback on the first hit. Cause of final KO is inferred from damage magnitude and nearest matching actor when knockback is absent.

| Measure | 2.2 baseline | 2.3 candidate |
|---|---:|---:|
| Idle first-hit heading | −33.69° | −15.92° |
| Idle first-hit time | 5.28–5.30 s | 5.37 s |
| Idle first hit | Hopper, 7 HP | Hopper, 7 HP |
| Idle KO time | 14.88–14.90 s | 14.97–15.13 s |
| Idle final damage | Walker, 8 HP | Walker, 8 HP |
| Fort (one legal stairs, 9 blocks) | 5/5 clears, 100 HP; 10.73–10.93 s | 5/5 clears, 100 HP; 10.73–10.93 s |
| Mobile aim and movement | 5/5 clears, 100 HP; 11.50–11.87 s | 5/5 clears, 100 HP; 11.23–11.87 s |

These are ideal state-aware automated simulation inputs, not human skill estimates. Both layouts remain lethal to an idle player with no material increase in first-hit time. The candidate narrows the initial damage direction without demonstrating a trivialized encounter. The ideal aim results do not prove the encounter is balanced for real players.

### Browser run — final candidate

The branch-entry fixture repositions Hanky next to Gary, using five real R presses to reach advanced preparation. After that point, the main browser pass uses ordinary keyboard/pointer inputs only; no direct repositioning, health changes, fabricated combat events, or direct terrain edits. A state-aware scripted driver chooses aim and movement. Sound is off; desktop 1024 × 690. A separate result fixture explicitly injects kills only to isolate dispatch.

| Scenario | First damage (time from spawn; heading) | Outcome |
|---|---|---|
| Baseline idle | Hopper 7 HP; 5.28 s; −33.69° | KO at 14.92 s, Walker inferred |
| Candidate idle | Hopper 7 HP; 5.37 s; −15.92° | KO at 14.97 s, Walker inferred |
| Candidate wall fort, shoots own wall | Hopper 7 HP; 5.78 s; +1.88° | KO at 17.08 s, Hopper inferred |
| Candidate retry, moves out of restored wall | Hopper 7 HP; 4.12 s; −8.13° | KO damage at 13.80 s, Walker inferred |
| Candidate fresh stairs fort, shoots from height | Walker 8 HP; 10.62 s; +3.19° | 9 kills, 84 HP, result at 13.40 s |
| Candidate reworked mobile, move/aim/occasional slam | Walker 8 HP; 18.80 s; −68.20° | 9 kills, 51 HP, result at 41.10 s |

Tactical contrast: building elevation helps separate the player from the approaching floor-bound actors; mobile combat maintains space using backward/sideways movement and changes aim as new actors arrive. The driver deliberately leaves an intact wall to test the rework path. It does not answer the human question of which tactic a new player would discover.

## Recovery and endings

| Action | Final browser evidence |
|---|---|
| LEAVE | Returns to normal PREPARE, 30 stock, full HP, no advanced actors, idle encounter, skipped practice true, shot-KO false, checkpoint and chapter completion false. 121 ms from button action to observed state. |
| RETRY | Restores original wall voxel hash 4134315905 after damage changed it to 1585054457; 36 stock, default gun, 0 ammo, score/kills/deaths, position/camera and full HP; next countdown, no old actors. 141 ms to observed countdown; actual subsequent movement and fight. |
| REWORK DEFENCES | Saved wall and 36 stock restored; untimed PREPARE and ready/checkpoint false. 98 ms to observed preparation; real movement + build stairs changes stock 36→27 and hash 4134315905→4276008185. |
| CONTINUE STORY | Fresh nine-enemy fortified victory; result persists C01 completion; real click lands C02 CHEST in Story. Separate keypress dispatch fixture also passed. |
| CONTINUE SURVIVING | Reworked nine-enemy mobile victory; same world, one player, co-op, wave counter 1 and active next-wave break, no old roster IDs. New buried moles from the next wave are legitimate. |

The recovery latency values are observed wall-clock button-to-state times for one automated run (not exact input-unlock timing or statistical estimates). RETRY still has its ordinary countdown. These actions were intentionally selected by the script — a first-time player's voluntary retry decision and unprompted identification of the exit remain unverified. The baseline also passed setup restoration and leaving from rework.

## Blockers fixed

1. Duplicate or out-of-phase spawn acknowledgments could despawn enemies already registered to the current encounter. Retain the accepted roster and discard only unrelated IDs.
2. A lost actor could later contribute a resolution and cause a false clear. Track explicitly lost IDs, including early registration loss; do not allow lost actors to count as resolved kills or settlement.
3. Early resolutions from a rejected partial spawn could leak into a later successful registration. Clear pending events for rejected batches.
4. Existing KO/last-kill precedence and bounded failed-spawn exit remain regression-tested, together with restart and duplicate event handling. The shared Story encounter runner is hardened; normal Waves simulation is unchanged.
5. A genuine advanced win exposed a separate route blocker. The shared modal's pointerdown could be handled again by newly instantiated chapter controllers during the same event, skipping directly to C06 rather than C02. Active C01 now consumes the event before it propagates into the new chapter; inactive C01 does not intercept inputs. Keyboard Enter receives the same protection. This correction was validated for the C01 exit, not an audit of every later chapter transition.

Service worker cache version updated to `v45-advanced-second-plan`.

## Verification

- Full Node suite: **1,278 passed, 0 failed** (2.2 baseline: 1,273 passed).
- `story-rebellion.test.js`: 269 passed, including five new adversarial cases. Baseline regression output preserves the expected failing cases prior to the fix.
- `browser-story.js`: **90 PASS checks**, including normal Story, normal Waves startup, free mode, story-disabled flag and emulated phone interaction.
- `browser-advanced.js`: full idle failure → leave → wall failure → retry → second failure → rework → mobile victory → normal survival passed; separate fresh fort → real victory → C02 passed. No page errors.
- Isolated result pointer/key fixture: confirmed baseline wrong C06 handoff, final C02 and surviving routes passed. Fixture-injected kills are not counted as real victory.
- Incremental patch applies and reverses cleanly against the verified 2.2 candidate.

### Reproduce

After applying the 2.2 candidate and this patch to the pinned main, run `npm test` and `node tests/advanced-probe.js`. Serve the repository locally and run `HANKY_URL=http://localhost:8080/ OUT=/your/existing/output/directory node tests/browser-advanced.js` with Playwright available. `WIN_ONLY=1` runs fresh fort victory and C02; `PROBE_ONLY=1` runs the common loss and recovery sequence and leaves from rework. `EXIT_FIXTURE=1` is the isolated injected result dispatch check, with `EXIT_KEY=1` for keyboard and `EXIT_ROUTE=waves` for survival. Run the existing `tests/browser-story.js` against the same server.

The evidence ZIP contains before/after geometry screenshots, defeat/recovery/result frames, matched runs, raw traces, final logs, and explicitly labelled unsuccessful intermediate tests. In the first recovery script, waiting stationary in the restored fort timed out because the fort protected the player; subsequent script uses movement to intentionally lose. An earlier survival check wrongly demanded no new actors even though the next wave prepares buried moles; the corrected check excludes old IDs and permits legitimate new moles.

## Acceptance and handoff

- **Automated pass:** two ordinary-input automated victories (fresh fort and reworked mobile), exact nine-enemy composition, defeat/retry/rework/leave, both endings, and adversarial settlement safeguards.
- **Still open:** independent competent tester and first-time observer on actual controls/device; ask them what caused the initial hit/KO, what they would change, whether they can find LEAVE without coaching and whether they choose to retry. Record effort and recovery time. Include a physical phone pass if available. A geometry comparison alone is not proof of perceived fairness.
- Recommend the small candidate for human review; revert the spawn-only geometry change if independent players find the approach no clearer. Keep the settlement/exit fixes. Treat false wins or trapping exits as blockers.
- Do not mark accepted or deploy before prerequisite acceptance and human review.
