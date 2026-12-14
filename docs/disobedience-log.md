# Disobedience plan: milestone log

The plan is [`docs/story/HANKY-Disobedience-Plan.md`](story/HANKY-Disobedience-Plan.md),
an amendment to the masterbriefing: a hidden branch in chapter 01 where Hanky
slams Gary instead of shooting him. The narrator builds a cage, then a wall,
then takes the ground away, and finally gives up and sends a hard wave. The
plan is worked through one milestone at a time (D00 to D11). Each one ends
with a report in the plan's own template, here.

Everything is measured in this repository, in Node and in headless Chromium.
Nothing here has been tried by a player yet.

---

## D00: the baseline

```text
Milestone: D00
Baseline commit / new commit: plan baseline 8dba0f6 (main); measured on 673d903
  (branch claude/destructible-environment-fk2xo8 = main + T10–T12, PR #12)
Scope completed: repository state, test status, cue check, browser suites,
  chapter 01 by real input (desktop and phone emulation), the early slam in
  the sim and in the browser, frame pacing, world-swap cost, the facts the
  plan builds on
Files changed: docs only (this log; the plan, copied into docs/story/)
Design deviations and rationale: work continues on the existing branch, as
  this session requires; see "Where the code differs from the plan"
Automated tests run: see below; all pass
Hands-on input tests: see below (headless Chromium; no real device)
Known blockers / unverified assumptions: see "Findings for D01–D06"
Regression status: none; nothing in the game changed
Gate: PASS
Next smallest step: D01, Gary's offer on screen from the start, and an
  opening camera that puts the crosshair on Gary
```

### Environment

| | |
|---|---|
| Branch | `claude/destructible-environment-fk2xo8`, HEAD `673d903`, clean |
| Plan baseline | `main` at `8dba0f6`, an ancestor of HEAD |
| Node / npm | v22.23.5 / 10.9.9 (the package asks for Node ≥ 18) |
| Dependencies | `ws` only, from `package-lock.json`; nothing to build |
| Browser | Playwright's Chromium, headless, SwiftShader (software WebGL) |
| Devices | none real: desktop 1280×800, and Playwright's iPhone 13 profile with touch sent over CDP |

### Automated tests

| Command | At `8dba0f6` (main) | At `673d903` (branch) |
|---|---|---|
| `npm test` | 583 passed, 0 failed | 891 passed, 0 failed |
| `node tools/cues.js --check` | PASS: 213 cues, 20 sequences, `game/cues.js` up to date | the same |
| `node tests/browser-story.js` | — | 84 PASS, 0 FAIL |
| `node tests/browser-c02.js` | — | 56 PASS, 0 FAIL |

Browser suites need a running server and Playwright:
`PORT=8099 node server/index.js`, then
`HANKY_URL=http://localhost:8099/ node tests/browser-story.js`. They are not
part of `npm test`. The other six suites (`browser-c03` to `browser-c06`,
`browser-finale`, `browser-shaft`) all passed at `673d903` when it was
committed. No test fails at the baseline, so there are no baseline failures
to carry.

### Where the code differs from the plan

- **The branch is ahead of the plan's baseline.** T10–T12 (chapters 03–06)
  are built on top of `main` and are waiting in PR #12. They don't touch
  chapter 01's runner or session. They do change three shared files:
  - `story.js`: chapter names, `INSTALLED`, `EXTRA`;
  - `render.js`: `setWorld` also clears the floating words;
  - `main.js`: the chapter wiring.
- **This work stays on that branch.** The plan asks for a separate feature
  branch, but this session may only push to this one. It goes into PR #12.
  Nothing is pushed to `main` or deployed without the owner's word.
- **Section 12 of the plan (D11) is partly out of date.** Chapters 03–06
  exist now. Chapter 06 already checks that the way-out passage is clear
  *now*, marks whatever blocks it, and has RESET SECTION. The shaft and
  finale prototypes are still there behind `?proto=`.
- **Every name and fact in section 1 of the plan checks out:**
  - the files `story.js`, `storyplay.js`, `presenter.js`, `c02.js`,
    `tools/cues.js`, `tests/run.js`, `HANKY-Cues.csv` and
    `HANKY-Cue-Manifest.json`;
  - in the sim: ROCK `dig 0, hp 0`, SLAM_DMG 30, range 2.6, no line of
    sight;
  - FLOOR is 3×3 at the feet; stock 30 (max 999);
  - chapter 01 spawns from 4 fixed spots of one kind, and wins on
    `C01.encounter.n`;
  - `observe` checks Gary against the yard anchor;
  - `place()` puts actors on top of the column.

### Chapter 01 by real input

The figures come from keys, mouse buttons and touch events in the real page.
The probes are in the session's scratchpad, not in the repository.

| What | Desktop | Phone (emulated) |
|---|---|---|
| First frame Hanky answers a key | 16 ms after the key, while the intro plays | — |
| Gary's "Try it on me." first on screen, nothing skipped | **19.7 s** | the same presenter |
| Holding fire with the opening camera | **never reaches Gary**: the crosshair is on the yard floor about 3 blocks ahead, and the shots dig it. KO only after 30 s, through the crater | no KO in 15 s of holding SHOOT |
| Holding fire with the crosshair raised (pitch ≤ 0.15) | first hit in 2–4 s (my probe didn't turn to aim exactly), KO about 1.8 s later | — |
| Frame pacing | 60 fps, median 16.7 ms, p95 16.7 ms (chapter 01 and 02) | 60 fps, the same |
| Chapter 02 from TEST VERSIONS | playing 19 ms after PLAY, at DIG UP THE CHEST | — |
| A whole-arena swap (`buildC01` + copy + `Render.setWorld`) | about 33 ms: 6 build, 0.2 copy, 26 remesh | — |

Frame times are SwiftShader in a container, held to the display rate. They
say nothing about a real phone.

The opening camera looks down at 0.42 rad. That frames the yard well, but it
puts the crosshair on the floor between Hanky and Gary. A player has to look
up before the first shot can land, and nothing says so: the hint is "Select
FIGHT · Hold left mouse button or F". Of everything measured, this is the
most likely to slow down the first shot.

### The early slam, in the sim and in the browser

Measured through the sim's own input (`p.ps`) in Node. It was then repeated
with W and R in the browser, and gave the same results.

| Case | Result |
|---|---|
| One slam from 1.8–2.0 blocks | real 30. Gary is thrown about 5 blocks and survives. `slamHitGary` and `metGary` are set. The step stays SHOOT. "And there we have it. Personal space." (C01_N08) is cued and waits behind the intro if it is playing |
| Slams until he is down | 4 slams in about 2.9 s (`SLAM_CD` 0.9). The 4th logs `ko` with kind `slam`, by Hanky. `shotKoGary` stays false, the step stays SHOOT, and "Hello again." is not cued: it follows only a *shot* knockout |
| Back up | 2.5 s later (`DOWN_TIME`), `up` is logged, then 1.5 s of `PROTECT` |
| Slam while he is protected | logged as a hit with real 0. No fact is set |
| Range | hits at 2.4 blocks, centre to centre. Doesn't hit at 2.6 or more |
| Through a wall | **hits through a ROCK wall**, and the rock stays. The plan's warning holds |
| Holding fire, aimed straight at him | 10 hits, KO in 2.0 s, kind `shot`. The step goes on to SLAM and "Hello again" is cued |

### Findings for D01–D06

- **The slam is also a digging tool.** Each slam carves a sphere of radius
  1.45, 1.6 blocks ahead, centred just above the feet. It removes every
  breakable block in it: soil, stone, SLAB, PILLAR and built blocks. ROCK
  and chests stay.
  - So slamming at a cage wall breaks it (D03).
  - Slamming at the soil beside a ROCK wall digs under it (D04).
  - All of this is allowed. It just has to be expected.
- **Shots break blocks too.** Hits needed: soil and dirt 2, stone 4, SLAB 4,
  built 5. ROCK never breaks. A cage of built blocks can be shot open.
- **Gary comes back near his home.** `respawn` uses `nearHome`: a random
  column within ±3 of `home`, on top of that column. Inside a roofed cage
  that is the roof; next to a floating pad it is the floor below.
  Explicit stage anchors have to handle the respawn as well as the first
  placement.
- **Gary's offer waits for two whole exchanges.** The card only shows it
  when the presenter has nothing to say, so it shows after I1 and G1 (19.7
  s). D01 should show it next to the narrator, not after him.
- **"Personal space." (C01_N08) is the current answer to an early slam.**
  The branch's first warning ("Shoot, Hanky. Not hit.") has to replace it
  there, or the two contradict each other.
- **Making the knockback reliable needs room.** One slam throws Gary about
  5 blocks, and he lands against whatever is behind him. A second slam
  means walking up to him again, and that is fine.
- **Releasing input:** `Input.unlock()` releases the pointer lock;
  `S.makeEnemy` takes a kind and a position; `Render.setWorld` rebuilds
  every mesh and snaps the camera (`cam.ready = false`).
- **Offline:** `sw.js` lists every file in `ASSETS`. A new file has to be
  added there and the `VERSION` bumped.

---

## D01: the ordinary opening

```text
Milestone: D01
Baseline commit / new commit: 39a4f5c → (this commit)
Scope completed: Gary's offer beside the narrator from the first frame; the
  opening camera puts the crosshair on Gary; the intro gives way to its
  one-line recap at the first real hit
Files changed: game/story.js, game/storyplay.js, game/render.js, sw.js,
  tests/story-runner.test.js, tests/browser-story.js
Design deviations and rationale: the history in the intro (N03–N05) is
  kept for whoever stands and listens; it is cut to its recap as soon as
  the practice begins, instead of being removed from the script
Automated tests run: npm test 898 passed, 0 failed; cues check PASS;
  browser-story 88 PASS; browser-c02 56 PASS
Hands-on input tests: headless Chromium, keys and touch only, nothing set
  by hand (see below)
Known blockers / unverified assumptions: no real device or player yet;
  the yard itself is unchanged (see below)
Regression status: no failures; facts, SKIP PRACTICE, READY, the four
  walkers, the checkpoint and wave 2 behave as before
Gate: PASS
Next smallest step: D02, the branch's runner states and its warning
```

### What changed

- **Gary's offer has a line of its own.** "Try it on me." is on the card from
  the first frame, under whatever the narrator is saying. Before, it waited
  until the presenter fell silent, at 19.7 s.
  - It steps aside while Gary says a line of his own ("Gary.").
  - It goes for good at the first *real* hit, shot or slam, or when the
    practice ends (skipped, or done). A hit that bounces off doesn't count.
  - Nothing records the offer as seen.
  - The runner's view calls it `offer` now (it was `say`); `storyplay.js`
    draws it.
- **The opening is framed for the first shot.** New: `Render.pointAt(focus,
  x, y, z)` turns the camera so that the crosshair lies on a point, allowing
  for the over-the-shoulder offset. Chapter 01 uses it once, at the start,
  on Gary's chest.
  - The view is now nearly level (pitch 0.05), looking down the yard at him.
  - The player turns the camera freely from the next frame.
  - Nothing else uses it, and no control changed.
- **The intro gives way.** The first real hit on Gary does what SKIP INTRO
  does. The rest of the history goes, and its one line ("The first upright
  tank. His name was Hanky.") is said instead.
  - "And here is the second." and Gary's name follow as before.
  - A player who doesn't act yet still hears the whole intro.
  - New runner effect: `{ do: 'shortIntro' }`, once per run.
- **Unchanged:** every fact (`shotKoGary`, `slamHitGary`, `reachedClearing`,
  `digCollected`), early actions counting, SKIP PRACTICE (it makes up no
  facts), READY, the four walkers, the checkpoint and wave 2.

### Measured, by real input

| | Before (D00) | After |
|---|---|---|
| Gary's offer on screen | 19.7 s | from the first frame |
| Holding F from the opening view, desktop | no hit; KO after 30 s, through a crater | first hit 0.2 s, KO 1.9 s |
| Holding SHOOT from the opening view, phone | no KO in 15 s | first hit 0.2 s, KO 2.0 s |
| W to Gary, then R | real 30; the intro carries on | real 30; the intro gives way to its recap, then "And here is the second." |

### Not done in D01, on purpose

- **The yard is unchanged.** The plan suggests an optional destructible
  obstacle and an obvious place to build, "if the original route feels like
  a testing facility". That is a judgment for a playtest, and none has
  happened. The plan says to playtest the yard before replacing it.
- **No compact path for experienced players.** SKIP PRACTICE already is one.
  It is checked by both suites: it makes up no facts, and who Gary is is
  still said once.

### Try it

1. Open STORY · PLAY and don't touch anything. "GARY Try it on me." is on
   the card under the narrator.
2. Hold F (on a phone, hold SHOOT) without moving the mouse. Gary is hit at
   once, his offer goes, the narrator says "The first upright tank. His name
   was Hanky.", and Gary is down in about two seconds.
3. Or walk up to him with W and press R. The intro gives way in the same
   way.

---

## D02: the branch's runner, the warning, and the way back

```text
Milestone: D02
Baseline commit / new commit: 6fbed2b → (this commit, on top)
Scope completed: the branch's states in the runner (warning, the scene
  swap, the way back, the shot ending it); the scene loader, in place;
  RETURN TO PRACTICE and RESET STAGE; the switch (?rebellion=on, TEST
  VERSIONS); six rows on the cue sheet
Files changed: game/story.js, game/storyplay.js, game/rebellion.js (new),
  game/main.js, index.html, sw.js, docs/story/HANKY-Cues.csv,
  docs/story/HANKY-Cue-Manifest.json, game/cues.js,
  tests/story-rebellion.test.js (new), tests/browser-rebellion.js (new)
Design deviations and rationale: see below (priorities, the swap waits for
  the line, the objective's wording, the warning cuts in)
Automated tests run: npm test 1024 passed, 0 failed (126 new); cues check
  PASS; browser-rebellion 40 PASS (new); browser-story 87 PASS;
  browser-c02 55 PASS
Hands-on input tests: headless Chromium, desktop keys (R, F) and a phone
  tap; Hanky is put next to Gary by the test before each slam
Known blockers / unverified assumptions: no scene exists yet, so the
  second slam ends in "That scene could not be built." until D03 builds
  the cage; the loader is proved with a stand-in scene from the tests
Regression status: no failures; the switch is off by default and chapter
  01 plays exactly as after D01
Gate: PASS
Next smallest step: D03, the cage
```

### What it does

- **The switch.** `Story.FEATURES.rebellion`, off. `?rebellion=on` (or TEST
  VERSIONS · CHAPTER 01 REBELLION) switches it on and opens chapter 01.
  With it off, nothing below exists: the runner ignores it, and the
  presenter refuses every `RB_` row (all six carry the `rebellion` gate).
- **The warning.** The first *real* slam on Gary (damage above zero, by
  Hanky, before any shot knockout) gets "Shoot, Hanky. Not hit." It's still
  the ordinary practice: same goal, same buttons. "Personal space." is not
  said over it.
- **The second slam** gets "Right. I can fix this." and asks for the cage.
  The swap waits for that line to finish, but at least 0.8 s and at most
  3 s.
- **In a scene,** the card has RETURN TO PRACTICE and RESET STAGE instead
  of SKIP PRACTICE and RESET PRACTICE TARGET. The goal is unchanged. Each
  real slam on Gary moves on one scene (cage → wall → gap → the advanced
  wave), however Hanky got to him.
- **The shot ends it.** A shot knockout in a scene: "Finally.", the yard
  comes back once that is said, and the practice goes on from what was
  really done. The shot and the slam count; the open ground and the dig
  don't. Gary's "Hello again." is still said when he is up.
- **RETURN TO PRACTICE:** the yard at once, the facts as they were, KNOCK
  OUT GARY. The branch is closed for the rest of the run, so more slams
  never loop back into it. REPLAY CHAPTER opens it again.
- **RESET STAGE:** the same scene, built again with its blocks, Hanky's
  stock and everybody's places. No line is said again.
- **What doesn't count:** a slam for nothing (Gary protected), somebody
  else's hit, a hit on somebody else, more than one slam in one sim step,
  slams while a swap is on its way, and anything from before a swap (every
  swap and reset is a new epoch). A slam and the shot knockout in the same
  step: the shot wins. Hanky knocked out before the swap calls it off.
  SKIP PRACTICE before the swap calls it off too.
- **If a scene can't be built,** the yard is put back, or left alone if
  nothing was touched yet. The card says "That scene could not be built.
  Back to the practice." for 4 s, and the branch closes.

### How the swap works

`game/rebellion.js` (new) builds a scene in the world that is already
playing:

- the yard's blocks afresh (the same builder as the chapter), plus the
  scene's own;
- shots, bits, block damage, the story log, hearts and enemies cleared;
- Hanky and Gary stood at explicit x, y, z (never "on top of the column",
  which would be a cage's roof), whole, still, with no stun, no held slam
  and no cooldowns;
- Hanky gets the scene's stock, and both get the scene's spot as home;
- Gary, if knocked out, stays down and comes back at the scene's spot.

`storyplay.js` then remeshes once, turns the camera to Gary (D01's
`pointAt`), and tells the runner, which starts a new epoch. Measured in
the browser: 6–7 ms to build, 27–34 ms to remesh. One swap per request,
never two in a step.

### Where this differs from the plan

- **Priorities.** The plan's scripted lines are P2. Here they are P1,
  because this presenter's P2 expires after 3 s and then cools down for
  8 s, and a swap that waits for its line can't have it dropped.
- **The swap waits for the line.** "Right. I can fix this." is read before
  the scene changes, so the time from the second slam to the new scene is
  about 2.3 s (the swap itself is about 35 ms). Hanky can move throughout.
- **The goal reads KNOCK OUT GARY.** The plan says "HUD remains `SHOOT
  GARY`"; the masterbriefing's text for C01_H04 is KNOCK OUT GARY, and I
  kept it, as the plan only asks for it to remain.
- **The branch's lines cut in.** "Shoot, Hanky. Not hit.", "Right. I can
  fix this." and "Finally." answer what Hanky just did, so whatever else
  is playing gives way to them. That can cut Gary's introduction short if
  Hanky slams him during it.
- **RESET PRACTICE TARGET isn't offered in a scene:** RESET STAGE does it
  and more. It does use the scene's spot for Gary if pressed.

### Try it

1. Menu → TEST VERSIONS → CHAPTER 01 REBELLION (or add `?rebellion=on` to
   the address). Pick STORY, PLAY.
2. Walk up to Gary and press R (on a phone, SLAM). The narrator says "Shoot,
   Hanky. Not hit."
3. Press R on him again. "Right. I can fix this." Then, until D03 builds
   the cage: "That scene could not be built. Back to the practice." The yard
   is untouched, and shooting him works as always.
4. To see the scene loader itself, with a stand-in scene, run
   `HANKY_URL=http://localhost:8080/ node tests/browser-rebellion.js`.
   Screenshots go to `OUT=`.
5. Without the switch, slam Gary twice: "And there we have it. Personal
   space.", and nothing else.

---

## D03: the cage

```text
Milestone: D03
Baseline commit / new commit: 57d0e02 → (this commit, on top)
Scope completed: the cage, built in place on the second slam; its line on
  entry; an escape reaction that knows whether a shot broke the cage;
  every way out (shot, slam, building over) moves it on with the next
  slam on Gary
Files changed: game/rebellion.js, game/story.js, game/storyplay.js, sw.js,
  docs/story/HANKY-Cues.csv, docs/story/HANKY-Cue-Manifest.json,
  game/cues.js, tests/story-rebellion.test.js, tests/browser-rebellion.js
Design deviations and rationale: Gary on a slab one block up (see below);
  RB_N03 P1 instead of P2, as in D02; the plan's R11–R14 are measured in
  the sim and in the browser, not only asserted
Automated tests run: npm test 1062 passed, 0 failed; cues check PASS;
  browser-rebellion 53 PASS; browser-story 87 PASS; browser-c02 55 PASS
Hands-on input tests: headless Chromium; desktop W, R, F and the mouse
  left alone; phone taps on SLAM and SHOOT held by a real touch. The test
  moves Hanky next to Gary for the slams on him, nothing else
Known blockers / unverified assumptions: there is no wall yet, so the
  slam on Gary after the escape ends in "That scene could not be built."
  and the yard, until D04; no real player has been in the cage
Regression status: no failures; with the switch off, nothing changed
Gate: PASS
Next smallest step: D04, the wall
```

### The cage

Top view, one character per block, the yard floor at y 37. `H` is Hanky,
`G` is Gary on his slab (`s`), `#` is the cage (built blocks, six high,
open on top), `-` is the slit (row 38 only; rows 37 and 39–42 are wall).

```text
 x: 60      68
z37 #########
    #.......#
    #.......#
    #.......#
z41 #...H...#      inside: x 61–67, z 38–44 (seven by seven)
    #.......#
    #.......#
z45 ##-----##      the slit: x 62–66, y 38, one high
       ...
z51   sss
z52   sGs          Gary at 64.5, y 38, 52.5: on a slab one block up
z53   sss
```

- **Size.** Seven across inside, six high, open on top. Measured: a
  double jump rises 4.36 blocks, so it can't clear six.
- **The slit is too low for the tank.** It is one block high; the tank
  is 1.6. Driving and jumping at it for 4 s, Hanky never gets past
  z 44.65.
- **Shooting through it is the easy way.** A shot leaves Hanky's gun at
  1.05 above his feet. With Gary level with him, aiming at Gary's middle
  sends the shot into the bottom edge of the slit. So Gary stands on a
  slab one block up.
  - Shots from five spots in the cage, aimed at five heights on Gary,
    all hit him (25 of 25), and no block of the cage is touched.
  - Only from the far corners does the line run into the cage itself.
- **The camera.** The camera is turned to Gary as the scene is built. The
  crosshair lands on him through the slit, and the camera itself sees his
  head through it. Holding F (or SHOOT on a phone) without touching the
  mouse hits him at once and knocks him out: "Finally.", and the yard.
- **No slam reaches him from inside.** The closest Hanky can stand is
  7.95 blocks; a slam reaches 2.6. The plan asked for at least 4–5.
- **Ways out, all measured in the sim:**
  - a slam at the wall under the slit opens it to the floor, two high
    with the slit, three wide;
  - five shots break a block;
  - STAIRS (9 blocks) and a double jump at the top go over the wall;
  - two stacked blocks and a double jump do too.
- **Swap cost in the browser:** 11 ms to build and 32 ms to remesh.

### What is said

- **"There. I've made it simpler."** when the cage stands, once per run.
  RESET STAGE doesn't repeat it.
- **When Hanky first gets out** (out of the box, or up on its walls), one
  of two lines:
  - "That was not the part you were supposed to shoot." if a shot of his
    broke a block of the cage first. That is the sim's own `break`
    effect, which only a shot finishing a block makes.
  - "That wasn't the idea." for any other way out.
  - Both are optional (P3) and dropped if something else holds the
    narrator.
  - There is no terrain history beyond this stage's blocks, as the plan
    asks.
- **Getting out moves nothing on.** The next real slam on Gary does, from
  whatever route Hanky took.

### Where this differs from the plan

- **Gary is one block up.** See the slit above. The plan places Gary
  "outside", with no height given; this is the smallest change that keeps
  the shot through the slit from depending on aiming at his head.
- **The cage line is P1**, like the other scripted lines in D02.
- **On the slam after the escape:** until D04 exists, the yard comes back
  (rebuilt, everybody on their marks) with "That scene could not be
  built.", and the branch closes for the run.

### Try it

1. TEST VERSIONS → CHAPTER 01 REBELLION, then STORY → PLAY.
2. Slam Gary twice. "Right. I can fix this.", and you are in the cage:
   "There. I've made it simpler."
3. Hold F without touching the mouse: Gary goes down through the slit.
   "Finally.", and the yard.
4. Or REPLAY CHAPTER and get out:
   - drive to the slit and slam the wall under it;
   - or shoot the cage;
   - or build STAIRS and jump over.
   The narrator says which way you got out.
5. Then slam Gary on his slab. Until D04: "That scene could not be built.
   Back to the practice."
6. RESET STAGE rebuilds the cage with you in it. RETURN TO PRACTICE takes
   you back to the yard.
