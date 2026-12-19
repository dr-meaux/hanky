# HANKY · Story 6.2 — Technical probe and review handoff

Read `HANKY-6.2-Evidence.md` first. The game code in `hanky/` is the unchanged **Story 6.1 result-choice candidate**; this 6.2 package adds tests and evidence, not gameplay. The separate `control/HANKY-6.1-silent.html` is an unchanged copy for offline solo comparison only. Neither implies integrated earlier epics or field acceptance. The standalone has no online server and retains the supplied in-memory progress behavior. To test online use the actual Node server from `hanky/`.

## Run the game and verification

```sh
cd hanky
npm ci
npm test
node tools/cues.js --check
node tests/probe-wave62.js > ../paired-runs-reproduced.json
node tests/server-wave62.js
npm start
```

Open `http://localhost:8080/` for solo or two browsers. For friends on separate devices, use a reachable address of the server host and a shared lobby code; static-only hosting is insufficient. Real players should choose STORY, finish C01, choose CONTINUE SURVIVING, compare a fresh WAVES match, and separately join a co-op lobby. Use the actual host's address, not `localhost` on another device. Browser automation requires an existing Playwright installation and Chromium:

```sh
HANKY_URL=http://localhost:8080/ node tests/browser-wave62.js
HANKY_URL=http://localhost:8080/ node tests/browser-result-choice.js
```

Set `PLAYWRIGHT` to the installed module path and `CHROMIUM` to the browser executable if necessary. The first test starts matching from two automated contexts after leaving speaking C01; the second uses assisted preparation and victory. The server test starts its own child server and injects KO damage through test-only local IPC, preserving the real recovery and result rules.

## Contents

- `hanky/`: complete independent 6.1 source control plus four 6.2 manual test files. No production changes. Dependency installs not included.
- `control/HANKY-6.1-silent.html`: unchanged standalone silent control, not a new game release.
- `control/6.1.patch`: the preceding independent candidate patch against 1.2-control (not a 6.2 change).
- `evidence/`: 36 paired runs JSON + CSV, test logs, acceptance CSV, a blank field observation sheet and production checksum manifest.

**Review acceptance is not a field pass.** 6.2 is ready for human observation; the owner still needs the actual coordination and voluntary-choice evidence, plus prerequisite acceptance. No branch or live board was changed.
