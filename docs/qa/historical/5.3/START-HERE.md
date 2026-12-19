# HANKY · Story 5.3 — Small coherent voice audition

**Status: PREPARED TRIAL / NOT ACCEPTED.** The current local 5.2 candidate is the base. Story 5.2 remains a candidate; 4.5 (full silent campaign field gate) has not been verified here. Story 1.3's one-narrator change is present. No purchases, cloning, generated audio, replaced takes or remote repository edits.

The opening's full joke is split between three recorded narrator lines and two missing recordings, including the punchline. We can compare captions and the existing partial performance, but not a fully recorded opening.

## What to open

- play/HANKY-5.3.html — offline single-player game, with the opt-in VOICE AUDITION panel. Existing voice remains the default. Original source retains online play; standalone retains the supplied network restrictions and session-local progress.
- play/HANKY-5.3-listening-room.html — offline, no WebGL required. Isolated caption/voice sequences including I1 (opening), G1 (Gary), and RB_N03 (cage), using the original six embedded clips. Select captions or existing takes, listen, and optionally export your notes/event log. No game music or SFX in this room; use the game for contextual acceptance.
- evidence/5.3-cue-list.csv — exact text, speaker, natural file duration, cue delays, matched dwell, take status, allowed interruption, and fallback per cue.
- evidence/RECORDING-BRIEF.md, evidence/LISTENING-PROTOCOL.md, evidence/listener-observations.csv — missing lines, procedure and blank observation sheet.
- evidence/5.3-2026-12-19.md — report, audio metrics, synthetic logs, limitations and decision.

## In-game comparison

1. Open a clean copy of the playable 5.3 build. Choose Story; if using TEST VERSIONS, choose the test version first (it reloads).
2. Keep SOUND and MUSIC ON for both compared conditions. Expand **VOICE AUDITION**. Choose **Existing takes** or **Captions only**, enter an anonymous trial/route ID, choose speakers or headphones, and click **ARM TRIAL**.
3. Press the actual PLAY button and follow the route in the protocol. Return via MENU; click **SAVE LOG**. The resulting local JSON includes cue/DOM, voice-request, handle start/end/stop, and scene/action observations. Saving returns the game to its ordinary voice condition; arm a new trial to change condition.
4. Captions-only means no dialogue sound, while game effects and menu music remain available. When SOUND is on the caption dwell is intentionally identical to existing-takes mode: the A/B trial changes only dialogue playback. A separate fully muted replay keeps the existing shorter reading-only dwell behavior.
5. The coherent third condition is **not selectable** because N02, N04 and RB_N03 have no recordings. G1 is a complete available three-line exchange, not a substitute for the incomplete I1 opening. No substitute device voice.

## Source and merge

- candidate/hanky/ complete source with the 5.3 audition and test harness.
- HANKY-5.3.patch delta from the exact 5.2 candidate source used here (not bare GitHub main). Both runnable A/B conditions are inside the same candidate to keep inputs, physics, and look fixed.
- Audio assets are byte-identical to the control.

Use Node 18+ in the source directory:

    npm ci
    npm test
    npm start

Then run relevant browser suites (Playwright + Chromium installed, HANKY_URL set if needed):

    node tests/browser-audition.js
    node tests/browser-voice.js
    node tests/browser-narrator.js
    node tests/browser-music.js
    node tests/browser-rebellion.js
    node tests/browser-story.js

The six new scripted checks executed actual story adapter, presenter and simulation with mock WebAudio/DOM, including assisted hits on Gary. They do not prove acoustic or human listening. Chromium was unavailable in this environment, and both control and candidate's existing music-server check failed because the ws dependency could not start the server. No browser or human acceptance claimed.

**Next:** run the protocol with real listeners, compare both conditions, and use the smallest approved solution. Do not spend on additional recordings before hearing and accepting the stable silent campaign.
