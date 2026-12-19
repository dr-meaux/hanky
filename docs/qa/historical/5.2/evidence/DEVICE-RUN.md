# 5.2 target-device protocol

Use a real constrained phone and a desktop comparison. Where possible test the same browser family, same viewport/orientation and audio setting per device and route. Desktop browser emulation is supplementary, not a physical phone substitute. Use the instrumented comparison and candidate from the ZIP. On a device that cannot execute standalone HTML, serve the included sources via a reachable development host in the same approved test network.

## Trial design

1. Note model, OS, browser/version, viewport, orientation, DPR, WebGL vendor if available, battery/power mode and any thermal throttling. Keep sound/music settings identical.
2. Select the chapter/test version first; reloading it ends any active log. Set GRAPHICS: AUTO, open PERFORMANCE LOG and enter trial metadata. Record cold after a fresh launch (label accurately; recorder starts after initial menu rendering), warm after one identical warmup. RECORD once per trial.
3. Alternate build order. For each device and each build, run at least three comparable trials of AUTO and three of LOW. Do not mix requested qualities within a trial. Keep dwell times and input count alike. Report effective quality as logged by AUTO.
4. Save each run on return to MENU. Use separate files for C01 and C05/C06. Avoid switching orientation or tabs during timed route unless that is the explicit step. Include deliberately hidden interval separately; the recorder excludes it from visible statistics and counts hidden time.
5. Record what you actually attempted versus observed. The recorder counts game-loop edges only; repeated physical taps may coalesce between frames. Use a written event tally or external video (with consent) and compare action outcome with intended input. No missing actions may be inferred solely from logger counters.

## Route A · Cage, cut, bridge, wall

Open TEST VERSIONS → REBELLION / Chapter 01. Start STORY, follow Gary, deliberately slam him twice to trigger cage. Look fully around inside. Slam or shoot the cage out; repeat the shove against Gary to enter the wall phase. Back the tank against the wall, rotate and pitch down at surface, check for camera through a voxel or blank view. Dig through beneath the wall, then continue the disobedience route to the gap; build a floor bridge using the existing tool and cross. Try a short burst of rapid edits, verifying the actual collected material and completed pieces. Use existing browser-wall and browser-rebellion suites as the reproducible input references. Record any clipping, target mismatch, stuck input, missed edit, stutter or softlock; screenshot the exact state and yaw/pitch where it first happens. Return to menu and save.

## Route B · Shipping C05 / return route

Use TEST VERSIONS → CHAPTER 05, not just the shaft prototype. Stand on the old entrance, dig through the cap, follow the old passage down the authored shaft. At each ledge look across both shoulders and rotate against the rock; change pitch to look down. Confirm the world and crosshair are usable, digging/building targets correct and self-hiding recovers in open space. Include at least one blocked/tight passage and one valid route without building. Reach the Gary anchor. For A39, run the zero-stock return route from canonical Gary anchor through C06 as tested in the finale/return suites; confirm a tank-sized passage remains feasible and no mandatory construction. Record the specific stage separately. Start a new log after switching chapters if necessary.

## Route C · Recovery / resource checks

Use the same checkpoint and repeat the same restart/exit sequence ten times. Record game-loop responsiveness on each restart and after returning to menu. For controlled comparisons, reload identical stage state. Log mesh-swap resource counts after each replacement; compare like scene against like scene (gap has different chunk geometry). Inspect browser devtools memory where supported and report method; GL buffer ownership is **not** GPU process memory. Take a screenshot before and after the tenth cycle. Check A30 separately: background the tab during an active countdown, narration or spawn; return, compare actual pending state/speech with expectation; a clean timer log alone does not demonstrate correct story pause semantics.

## Pass / investigate

- Visible rAF interval: sample count, median, 95th percentile and worst per scene, warm/cold; exclude hidden periods. CPU time is not GPU completion.
- Compare three or more trial summaries, note spread. Investigate a repeatable roughly 20% frame-interval regression, any lost input or any sustained black/blocked view. A single shared-host CPU spike is not a target-device regression.
- Check candidate no-3D warning provides readable guidance and RETRY 3D reloads after graphics settings/browser change. Simulate null context in browser; verify on any real unsupported device available.
- Review visibility, collisions, LOW play, resource counts, and unchanged menu/story/control behavior. No release without physical-device checks. If no target phone is available, mark blocked and keep the candidate separate.
