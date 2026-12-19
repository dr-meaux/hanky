# HANKY · Story 2.1 — Make each hit readable at a glance

**Combat and feedback designer · Build · M · R2 · 18 December 2026**

**Recommendation: keep the small cue for review; do not mark Accepted or deploy yet.** The visual and engineering trial is complete. Independent observation on real phones and confirmation of prerequisite 1.2 remain open.

## Starting revision and scope

- Repository: dr-meaux/hanky, main revision `c437d0e6ea370c6879aa187431284fbcbfd4d7cf` (theme-song build, v43).
- Pinned source and assets were retrieved through GitHub. The original blob hashes of main.js, render.js and sw.js match the repository. No write to the remote, main or live game was made.
- The accessible [planning tracker](https://chatgpt.com/space/page_adc41c9f54b08191bc2acac9750a3986) still identifies 2.1 as the warning after the first slam, with prerequisite 1.4. The submitted assignment identifies 2.1 as hit readability, with prerequisite 1.2. The supplied assignment is the scope for this trial; do not overwrite or advance the older tracker entry. Neither the 1.2 candidate nor acceptance evidence was available.
- The attached 1.1 trial patch was checked separately. No unrelated first-play or story changes are included here.

## Design decision

The baseline already has body flash, a dark crosshair tick for the shooter's hit, larger red KO feedback and a distinct terrain dust effect. Both successful and missed slams make a crater and a dust ring. A center tick is easy to confuse with general action feedback, especially when Gary launches away from the crosshair. The palest target (Gary) is also a difficult flash target.

Add one static pair of high-contrast inward chevrons beside the victim's existing health bar. Draw from a confirmed, damage-dealing player hit or enemy hit credited to the local player through the existing effects dispatcher. Keep the existing crosshair tick and all normal physics. The target-local cue lasts 0.16 s of rendered game time, follows the displayed target, has a terrain-occlusion check and never changes size, moves the camera or spawns particles. It retires on a KO, world reset, target teleport or expiry. Protected hit (real damage zero) and terrain strike do not generate the cue. Red KO crosshair, KO score and target disappearance remain separate.

The duration is intentionally shorter than the standard 0.2 s shot interval; rapid or simultaneous hits may coalesce rather than create a shower of competing marks. No new audio, narrator lines, tutorial prompt, commands, network protocol or game assets.

Files changed:
- game/main.js — connect existing hit/eh events to the target cue; clear on ko/ek; accept each authoritative effects batch once per snapshot time and reset that gate each match. Prediction does not call the cue.
- game/render.js — draw cue in existing health-bar pass (two Canvas 2D strokes, one occlusion ray only when a cue is live); clear old cue on arena replacement.
- sw.js — v44-contact-readability so the shell version is distinct.
- tests/browser-impact.js and tests/browser-impact-online.js — reproducible visual and online probes.

No changes to game/sim.js, game/sound.js, server, aim, damage, shot interval, cooldown, resource economy or story progression.

## First consequence evidence

The included full screenshots and trace.json were sampled immediately after Render.frame first drew a frame following the relevant authoritative simulation consequence. The screenshots are **48 actual browser frames (24 matched pairs)**: 5 requested/derived outcomes plus the protected-shot negative case, across desktop and emulated iPhone 13 at LOW graphics, each with Sound off/on. Phone-muted uses the reduced-motion preference. Narration and story captions were disabled for the probe (test-only instrumentation); combat sound is enabled in the sound-on profiles. No human listened to output or used a physical handset. Real keyboard F/R and actual touch button taps were used; starting positions, aim, KO health and protected/lost state are controlled fixtures rather than spontaneous play.

| Outcome | Authority / observed consequence | Baseline cue | Candidate target cue |
|---|---|---|---|
| Normal shot | hit, Gary 100 → 90 HP | existing center tick | yes |
| Earth shot | chip, 1 soil damage; Gary 100 HP | earth dust, no body tick | no |
| Empty slam | slam, 6 ground voxels removed; Gary 100 HP | crater/dust ring | no |
| Contact slam | hit + kb + slam, Gary 100 → 70 HP; 6 ground voxels removed | center tick, flash | yes |
| Knockout | hit + ko, HP 0 with target removed | larger red KO tick + banner | no (KO wins) |
| Protected shot | hit with real damage 0; Gary 100 HP | protection spark | no |

At the launch frame Gary had vertical velocity about 7.9–8.5 blocks/s and 0.37–0.38 s of stun remaining in both builds, depending on sampling tick. Existing RESET PRACTICE TARGET restored a deliberately moved-away target in all eight profile/variant passes. Candidate cue expiry was verified in all four profiles.

Existing burst budgets held constant: 6 normal hit; 4 earth chip; 14 empty slam plus 22 ring particles; 6 + 14 contact slam plus the same ring; KO 6 + 26 + 10; protected 3. Ring, shake and existing marker invocation counts match. Reduced-motion run reported zero shake. Source adds no WebGL geometry or extra particle work. First rendered consequence was at the event simulation tick or one tick later in both variants. Median measured Render.frame call time was about 16 ms for each (24 first-frame samples each, software renderer). This is a narrow inspection, not sustained FPS evidence or real-phone profiling. Camera interpolation and sub-frame coordinates can differ; raw traces include that information. The soil-chip case remains visually subtle in the earliest frame, so the positive hit cue is not evidence that every kind of miss and terrain strike is independently understood.

## Verification and release gate

| Check | Result |
|---|---|
| Cue sheet | 246 cues, 22 sequences; unchanged |
| npm test | 1,248 passed, zero failed, baseline and final candidate |
| sim-fight | 45 passed |
| story-sim | 43 passed |
| browser-story | 90 passed, no console errors including emulated phone |
| browser-impact | 24 matched pairs; same authoritative consequence classes, damage, particle counts, shake/ring/crosshair marker budgets; one new visible chevron cue for nonlethal body shot and launch only; protected contact, KO, terrain and miss show none; expiry and lost target reset pass |
| Online smoke | real local WebSocket server + two peers in a deterministic flat fixture. Delay authoritative hit snapshot: no marker on prediction. Release it: exactly one confirmation of 10 damage. Replay same packet twice: still one. One concurrent browser-load run timed out waiting for the shot; an isolated rerun passed. This is a smoke test, not a production latency or packet-loss benchmark. |
| Human and hardware | not run: no independent observer, physical phone, actual listening, sustained performance measurement or video motion comprehension. Real target launch/control loss in sim is verified; whether an unprompted player reads all outcomes correctly before captions remains open. |

Acceptance checklist:
- [x] Confirmed damaging contact only; empty slam, terrain, protected hit and KO distinct in event and visible cue tests.
- [ ] Real knockback, crater and control loss pass state/first-frame inspection and reduced motion; next-target visibility and player interpretation require human observation across full motion.
- [x] Lost target reset tested; duplicate packet and predicted shot do not repeat hit feedback; unchanged combat sim/rates.

## Apply, test and roll back

On a clean branch starting from the pinned main revision:

```sh
git apply --check HANKY-2.1-hit-readability.patch
git apply HANKY-2.1-hit-readability.patch
npm ci
node tools/cues.js --check
npm test
npm start
# in another terminal, with Playwright and its Chromium installed:
node tests/browser-story.js
HANKY_URL=http://localhost:8080/ OUT=impact-evidence node tests/browser-impact.js
node tests/browser-impact-online.js
```

For a matched replay run baseline on a separate port, e.g. 8081, and pass `BASE_URL=http://localhost:8081/` in addition to `HANKY_URL`. Chrome selection can be set with `CHROMIUM`. The online smoke starts a fixture server on port 8084, overridable with `SMOKE_PORT`.

If the supplied 1.1 patch is already applied, the only overlap is the service-worker version. Verified stacking on a copy: apply Story 2.1 with `git apply --exclude=sw.js HANKY-2.1-hit-readability.patch`, then change the existing v44-first-play-trial version in sw.js to a distinct `v45-contact-readability`. This was syntax and applicability checked, but the complete combined 1.1+2.1 regression was not run. Recheck against the actual 1.2 branch before integration.

Undo standalone trial with `git apply -R HANKY-2.1-hit-readability.patch` or revert its isolated commit. If stacked with 1.1, restore its distinct cache version separately. Avoid reusing a cache version when shipping a new combined build.

## Handoff for 2.4

Use the paired captures and raw per-frame trace (in the evidence ZIP). Show the uncaptioned, randomized full images/event clips to observers *without* filenames or captions and ask "What happened?" Record the unprompted result by outcome, device, mute/normal sound, and whether the health-bar mark or target motion was noticed. Follow with actual play on a physical low-end phone and desktop: empty and successful slam, then immediately steer to the next target; reset Gary and repeat. Match graphics, effects budget, seed/placement and camera, and observe frame times in a busy fight. If the chevrons distract from the new target or fail to improve body-contact discrimination, remove them; if terrain-only feedback remains unclear, investigate its tiny dust chip independently rather than adding global shake. Keep the trial reversible.

**Proposed status:** Review as an isolated candidate for the newly supplied story scope; acceptance and integration remain blocked on prerequisite/scope reconciliation and independent observer/device evidence.
