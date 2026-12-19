# HANKY · Story 5.2 — camera and frame time

**Status: BUILT candidate, NOT accepted or deployed.** The current user-supplied 5.1 integrated source is the control for this local experiment. The live GitHub `main` renderer was checked at its camera code and still contained the old 0.6-block minimum; the `hanky-bmad` branch returned 404, so the supplied BMAD plan is the status authority for this package. No remote changes were made.

## Play / compare

Open these two offline single-player HTMLs in the same WebGL-capable browser:

- `play/HANKY-5.2.html` — candidate with camera collision correction and opt-in performance logger.
- `play/HANKY-5.2-control.html` — same integrated 5.1 mechanics and old camera, with **the same** logger, recovery screen and measurement hooks. This is the fair comparison control, not a purported unmodified 5.1 page.

Both retain the supplied standalone's embedded audio, session-local progress, disabled network fields and no outbound connections. Choose **TEST VERSIONS** before recording (changing a test chapter reloads the document). Switch **GRAPHICS** to AUTO or LOW. Open **PERFORMANCE LOG**, enter device/browser, cold/warm state and trial, then press RECORD. Run the prescribed path, return to MENU and press SAVE LOG. Your browser will download JSON locally. No telemetry leaves the game. Keep both versions' exports.

## Source and merge

- `candidate/hanky/` — complete source, including the 5.2 automated regression tests.
- `comparison/hanky/` — complete diagnostic control source, same recorder and original camera.
- `HANKY-5.2.patch` — full source delta from the original **integrated 5.1 source control** (not bare upstream main).
- `HANKY-5.2-camera-only.patch` — candidate's camera changes relative to the instrumented comparison.
- `evidence/` — results, raw per-trial JSON, acceptance ledger and physical-device route.

From either source directory, with Node 18+:

    npm ci
    npm test
    npm start

Use a distinct browser profile or serve comparison on a different port, e.g. `PORT=8081 npm start`. The builds have distinct service-worker cache versions; do not compare a stale installed copy.

From the candidate source folder you can reproduce the CPU-only probe:

    node tools/profile-5.2.cjs . auto
    node tools/profile-5.2.cjs . low
    node tools/profile-5.2.cjs ../../comparison/hanky auto
    node tools/profile-5.2.cjs ../../comparison/hanky low

The harness executes the real renderer and authored terrain against a fake WebGL implementation. It measures resource bookkeeping and CPU call time, not FPS, real GPU memory, actual render visibility or physical inputs.

## Browser verification (pending)

Install Playwright + Chromium in the test environment or set PLAYWRIGHT/CHROMIUM as applicable. Run the candidate's tests against each hosted source build using HANKY_URL. Set OUT to an existing output directory.

    node tests/browser-perf.js
    node tests/browser-wall.js
    node tests/browser-rebellion.js
    node tests/browser-c05.js
    node tests/browser-shaft.js
    node tests/browser-finale.js
    node tests/browser-story.js
    node tests/browser-narrator.js
    node tests/browser-mobile.js

The smoke test `browser-perf.js` covers denied WebGL and a short FREE route; existing browser suites cover authored story paths with differing levels of setup assistance. Run the actual manual route in `evidence/DEVICE-RUN.md` before acceptance. The initial local Chrome binary was unavailable and the music/server test could not start because the installed `ws` dependency was absent. The package does not claim either test passed.

## Decision

Keep the camera correction for review; do not accept Story 5.2 or claim higher FPS until the same route passes browser and real-device measurements. The original 5.1 behavior remains available in the comparison. The correction changes shared rendering, not physics, storytelling or the game's economy.
