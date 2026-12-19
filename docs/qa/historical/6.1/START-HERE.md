# HANKY · Story 6.1 — Let players keep what they built

**Status: isolated candidate, ready for review and comparative playtesting.** Not accepted or deployed.

## Play

- The separately delivered `HANKY-6.1-silent.html` is the supplied standalone silent game with only the Chapter 1 result-screen experiment applied. Save it and open it in a WebGL-enabled browser. It retains the supplied standalone game's in-memory progress behavior (progress works while the page remains open, not across a reload).
- For the original control, open the supplied `HANKY-silent.html` without changes.
- The `hanky/` folder in this ZIP is a complete *independent source candidate* from the supplied `1.2-control/hanky/` snapshot (revision c437d0e). It intentionally does not merge other independent 1.1–1.3 experiments. The result-screen code is the same experiment in both deliveries.

For the source candidate:

```sh
cd hanky
npm ci
npm test
npm start
```

Open http://localhost:8080/ in a browser. Select STORY and finish Chapter 1. If desired, choose SKIP PRACTICE, then READY and START NOW, and beat the four Walkers. Compare a player who builds/digs with one who does not. The ordinary and advanced result share the same two choices.

- **CONTINUE STORY** — Chapter 2 begins in a fresh arena. Terrain modifications do not carry into it.
- **CONTINUE SURVIVING** — Wave 2 uses this arena and any terrain modifications. Normal hazards return after the usual break.
- **MAIN MENU** — leave without starting another round; chapter progress remains in the current save/session.

Both continuation buttons have equal visual weight, no automatic Enter default, explanatory subtitles, and full-width touch targets. Keyboard users Tab to a destination and press Enter or Space. The modal includes the existing warning if progress could not be saved.

## Verify

```sh
node tools/cues.js --check
node tests/story-result-choice.test.js
# Optional: exercise embedded scripts of the standalone build, no browser:
HANKY_SINGLE_FILE=/absolute/path/HANKY-6.1-silent.html node tests/story-result-choice.test.js

# With Chromium and Playwright installed, server running:
HANKY_URL=http://localhost:8080/ node tests/browser-result-choice.js
HANKY_URL=http://localhost:8080/ node tests/browser-story.js
```

Set PLAYWRIGHT to the module path if needed; set CHROMIUM to a Chromium executable for the focused browser test if Playwright's own browser was not installed. The focused browser harness uses assisted preparation and victory, then real input for the modal. It is not a human playtest.

The `6.1.patch` file is an optional patch against the untouched 1.2-control source. Run `git apply --check /path/to/6.1.patch` from that source before applying. Do not apply it to the independent 1.1/1.2/1.3 variants without reviewing conflicts.

See `evidence/2026-12-19-6.1.md` for the acceptance evidence, limitations and the next small playtest.
