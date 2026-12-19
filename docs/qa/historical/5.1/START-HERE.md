# HANKY · Story 5.1 — mobile choice

**Candidate, not accepted or deployed.** The original supplied silent standalone was the comparison control. The playable HTML is delivered separately and still works as an offline, single-player file; its online fields remain disabled just like the original.

This archive contains complete, separate source trees:

- `control/hanky`: the integrated source comparison, based on the supplied 1.1 first-Play snapshot, the 1.2 silent ledge, and 1.3 one-narrator files. The hosted source retains lobby/network support and normal music streaming.
- `candidate/hanky`: the same source with only the 5.1 changes and tests.
- `HANKY-5.1.patch`: the reversible diff from that integrated source control, not a patch against plain c437d0e.
- `evidence/`: observed results and unresolved checks.

## Play the standalone
Download the accompanying HANKY-5.1.html and open it locally in a WebGL-enabled browser. Compare it with the original HANKY-silent.html at the same game state and orientation.

## Run the source
In either hanky folder with Node 18 or newer:

    npm ci
    npm start

Open http://localhost:8080/ in a clean browser profile. Stop the server before switching builds. For comparison use a different profile or port (service-worker caches can otherwise retain the other build).

    npm test
    node tests/input-touch.test.js
    node tools/cues.js --check

With Playwright and its Chromium installed, run the candidate's tests against each source build from the candidate directory (set HANKY_URL and OUT appropriately):

    node tests/browser-mobile.js
    node tests/browser-story.js
    node tests/browser-voice.js
    node tests/browser-narrator.js
    node tests/browser-music.js
    node tests/browser-rebellion.js
    node tests/browser-wall.js
    node tests/browser-ledge.js

The candidate's browser-mobile test captures the menu, Gary with two speakers, selected FLOOR, countdown and assisted KO at all five requested viewports. Browser-wall contains the real-input gap and bridge route; the added captures and reset are on its touch path. None of these browser checks ran in the implementation environment. Test real thumb comfort and a full ground edit on actual phones, including safe-area insets, before accepting 5.1.

To restore the integrated source control from a clean candidate, run `patch -p1 -R < /path/to/HANKY-5.1.patch` from its hanky folder. Do not apply the patch directly to the independent earlier snapshots without first integrating their changes.
