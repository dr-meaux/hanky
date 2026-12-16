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

---

## D04 · The wall

This patch starts at `de7ccad8f533d025f274fedb56820991506a69f6` on PR #13.
It keeps `rebellion` off by default. To try it, select **TEST VERSIONS →
CHAPTER 01 REBELLION**, then **STORY → PLAY**, or open `?rebellion=on`.

### What changed

Slamming Gary after leaving the cage brings up the wall. Shooting Gary
through either slit still ends the detour. Crossing the wall alone gives
no credit. The next real slam on Gary triggers the narrator's reaction.
A crossing below the rock earns the line about the ground. Any other
route, including stairs and a double jump, earns the other line.

The browser session declares the wall as the last playable stage. After
the reaction the yard returns with “End of preview. Back to practice.”
The player keeps skills they demonstrated. No chapter unlock or shot
knockout is awarded. A real build failure still gets the original recovery
message. When the gap is playable, move `Rebellion.LAST_STAGE` to it.

| Part | Geometry in blocks, inclusive |
| --- | --- |
| Rock enclosure | x 55–73, z 35–45, y 37–42. One block thick, open top, 331 rock blocks |
| Slit | x 62–66, z 45, y 38. Same camera and Gary's slab as the cage |
| Trench | x 62–66, z 43–48. Feet at y 35, two blocks below the yard |
| Dirt ridge | z 45, y 35. DIG one column for a two-high passage, more for extra width |
| Exit | Jump from the far cut onto the yard at z 49. Gary stands at (64.5, 38, 52.5) |

The two shallow cuts expose the dirt, keeping the excavation short on
touchscreens. The objective stays KNOCK OUT GARY. A selected build piece
shows how to dig. After 15 seconds without progress on the near side,
the card suggests digging under the wall. The wall uses existing ROCK.
Shared collision, digging, construction and combat rules are unchanged.

The stage resets release held and queued actions. The cage reaction now
checks the actual shell coordinates, excluding the slit and interior.
Short touchscreens get a compact story panel clear of the crosshair.
The new lines use the same P1 timing as D03 to avoid the presenter's
optional cooldown. The game still advances if the dialogue is skipped.

### Play it

1. Walk close to Gary and slam him. Follow him and slam again.
2. Walk to the slit, slam the bottom of the cage, go through and slam Gary.
3. At the wall, hold fire from the starting view to take the ordinary exit.
   Alternatively, walk into the trench, pick BLOCK and look down at the
   dirt ahead. Hold DIG, then move through and jump up the far side.
4. Switch to FIGHT and slam Gary. Look for the ground line and the return
   to practice. Try RESET STAGE partway through and verify the dirt and
   stock come back. RETURN TO PRACTICE remains available throughout.

### Verification

The source changes are in `game/rebellion.js`, `game/story.js`,
`game/storyplay.js`, `game/main.js`, `game/style.css`, the cue CSV and
manifest, generated `game/cues.js` and the cache version in `sw.js`.
Tests cover the runner, simulation, shooting route, complete input-only
tunnel route and the ordinary story.

- Node 24.24.0, `npm ci`, `node tools/cues.js --check` and `npm test`.
  The draft passed 1,062 checks. The patch passes 1,099, including 227
  cues validated together.
- With `npm start` and Playwright, run `node tests/browser-wall.js`
  and `node tests/browser-rebellion.js`. The wall suite drives from the
  menu by keys, mouse or emulated touches without repositioning actors.
  It also reloads the desktop game offline. The older rebellion suite
  positions actors for some checks.
- In `tests/browser-story.js`, the skip assertion now waits up to one
  second for the exact recap text. On both the draft and the patch
  PREPARE is committed on Enter and the recap appears on the next frame.
- Headless Chromium 158 with SwiftShader passed 345 checks across six
  browser suites. The counts were 59 for rebellion, 23 for wall, 87 for
  story, 55 for chapter 02, 45 for shaft and 76 for finale. The touch
  tests used an emulated iPhone 13 and checked the panel at 320×568 and
  844×390. The simulation also cleared the wall with stairs and a double
  jump. A physical phone and first-time players remain untested.

D04 passes the automated checks. Before D05, watch new players try the
wall without directions. If they keep digging the rock or miss the exit
jump, adjust the trench and the hint first. Keep the branch opt-in
through the remaining playtests.

## D05 · The gap

The next slam after the wall takes Hanky and Gary to level platforms. Gary
is in the crosshair at entry. Shooting him ends the detour. Crossing the
gap lets the player hear the narrator give up by landing a real slam.
The preview then returns to practice with the player's earned progress.
D06, the advanced encounter, is still ahead.

Both pads span x = 60–68. Their walking surfaces are at y = 54. The home
pad covers z = 36–43, Gary's covers z = 59–66, and rows 44–58 are open.
At full speed, sweeping the second jump one simulation tick at a time
gave a maximum reach of 11.1 blocks beyond the home edge, including the
tank's body. A continuous three-wide bridge spends 45 of 63 blocks.
A player who falls can explore the lower yard or reset the stage and stock.

The runner and sim tests exercise both exits, the fall and reset, and
the real FLOOR placements. The browser-wall suite drives through the
cage, wall and gap using desktop controls and emulated phone touches.
The standalone review file also supports starting directly at the gap.

In the revised playtest, the card says SHOOT GARY throughout the detour.
Waiting and selecting a tool leave that order in place. The wall and gap
reactions follow what the player actually did. Recovery text describes
where RESET STAGE takes Hanky.

## D06 · The clearing

The gap now leads to the C01 clearing. Hanky starts with full health,
45 blocks and the default gun. READY checkpoints the preparation. Five
Walkers, two Hoppers, one Flyer and one Brute approach from the far side.
The card counts enemies from the registered roster. NORMAL TUTORIAL
returns to ordinary preparation with 30 blocks and records skipped
practice. A retry restores the checkpoint, including the player's fort,
loadout and pre-attempt scores.

The advanced result uses the existing chapter completion and unlock path.
CONTINUE SURVIVING carries the arena into wave 2. A keyboard/mouse browser
test reached a natural knockout, retried, defeated all nine enemies and
verified the single 250-point clear bonus. The input-only wall test also
enters the challenge from the gap on desktop and emulated phone controls.
These checks establish reachability. Difficulty for first-time human
players still needs a playtest.

## Checkpoint playtest · Rework defences

Both chapter 01 encounters now offer REWORK DEFENCES after a knockout.
It restores the fort, inventory and score from the most recent READY and
leaves the player in untimed preparation. READY saves the revised setup.
RETRY still goes straight to the countdown. Both paths restore the camera
direction and zoom from the checkpoint.

## Integration · the handoff patch on top of D03

The D04–D06, rework and terrain-meshing work above arrived as one patch
made against main at D02 (57d0e02), with the D03 cage already inside it.
It applied there without conflicts and its tree holds every line of the
D03 commit, so its difference from D03 went onto this branch whole.

One change on top: the wall's punchline was cut off. A scene swap waits
for the narrator's line, or for SWAP_MAX (3 s) if the line never comes.
"I really must start making the ground out of that." needs 3.8 s with its
delay, so the gap arrived over its last words. The patch had raised the
cap for the gap's two-line reply only (GAP_REPLY_MAX, 8 s). REB.wait(line)
now gives every swap the line's own time (each row's delay and dwell, a
sequence included) plus half a second, and never less than SWAP_MAX: 3 s
for the short lines, 4.3 s for RB_N07, 6.2 s for the gap reply. A line
that is dropped still cannot hold the scene. The service worker is
v39-wall-gap-clearing.

Verified here: npm test 1131 passed; the cue check (245 cues, 22
sequences); the mesh comparison against the D02 mesher, byte-identical
for the patch's 1,152 chunk builds and for 1,920 more over five random
worlds from 2% to 98% full (median sweep 134.6 ms before, 62.6 ms after on
this machine); browser-wall 49, browser-rebellion 59, browser-story 91 and
browser-c02 56 PASS. A browser run through the wall and the gap into the
clearing then took a knockout in the advanced wave (RETRY ADVANCED
TUTORIAL, REWORK DEFENCES, NORMAL TUTORIAL, MAIN MENU), reworked, cleared
all nine, heard the whole closing exchange under FAILED SUCCESSFULLY and
carried on into wave 2. That knockout and the nine kills were dealt by
the test, not won by play; how hard the clearing is for a new player
still needs a person.

RB_H15 ("End of preview. Back to practice.") is in the cue sheet but
nothing says it: the gap now leads on to the clearing instead.

## Playtest · the scene comes with the slam, and STORY has the branch

The owner played chapter 01 on the live site and expected the second slam
on Gary to put up a wall with a slit at once. Two things stood in the way,
and the owner chose to change both:

- **The branch was only in TEST VERSIONS.** It is now on in STORY:
  `rebellion` defaults to true in the manifest's feature switches.
  `?rebellion=off` turns it off; `?rebellion=on` (CHAPTER 01 REBELLION)
  still opens chapter 01 straight away. Shooting Gary first is the
  ordinary trial as before, since the branch closes at the shot knockout.
- **The scene waited for the line.** A slam that moves the branch on now
  brings the next scene SWAP_MIN (0.8 s) after it, measured at 807–821 ms
  in the browser. The line he goes with ("Right. I can fix this.", the
  wall's two punchlines, the gap's "Fine." and the rest) is not cut: the
  presenter keeps that one exchange through the scene change
  (`leave(keep)`), and the new scene's own line follows it. The runner
  remembers it as `reb.parting` until it is said, and drops it on a shot,
  RETURN TO PRACTICE, RESET STAGE, a skip or Hanky going down before the
  swap. The way back to the yard after the shot still waits for
  "Finally.".

Unchanged on purpose: the first slam is the warning, and it knocks Gary
about six blocks back (the sim's slam), so the second needs driving up to
him again. The cage still comes before the wall.

Verified: npm test 1142 passed; browser-rebellion 61, browser-wall 49,
browser-story 90 and browser-c02 55 PASS. Two slams in plain STORY, no
flag: the warning, then the cage 821 ms after the second slam landed,
with "Right. I can fix this." on the card and "There. I've made it
simpler." after it. Service worker v40-slam-swaps-now.

## First-day story pass

Gary now introduces himself as “Hello. I’m the other one.” A KO before
the player has completed that meeting cancels its queued introduction.
His shooting-respawn “Hello again” remains tied to Gary actually standing
back up, the same words he uses at the Chapter 5 reunion.

The advanced-fight knockout explains that leaving returns Hanky to normal
Chapter 1 preparation. The button names that destination.

The cage's existing narrator caption has a
single browser voice audition using a locally installed en-GB voice when
available. Mute and captions still work, and leaving the line cancels
speech. This tests the timing and broad delivery with human listeners. It
does not select a final performance or commit a recorded voice.

Added HANKY-Story-Bible.md with the stable character and knowledge rules.
HANKY-Playtest.md gives a six-player first-day observation plan. A six-person
round is for finding specific friction, not estimating a population
discovery rate.

Integrated on top of the playtest change above, which this handoff did
not have: the branch stays on in STORY (the handoff still called it
opt-in), scene swaps stay 0.8 s after the slam, and REB.wait stays. The
handoff's ten voice takes for six intro cues (C01_N01, N03, N05, N06, G01,
N07) were left out of this integration: the handoff marks them as
samples for listening and selection, and C01_N02 and C01_N04 have no take
yet. The next entry puts them in the game. The story bible's row on Tready was reworded without a
pronoun, as the story package gives Tready none. Service worker
v41-first-day.

## First voices

The handoff's provisional recordings now play in the game, so players
hear them; they can be swapped at any time. Take 1 of each, as the
handoff selected it:

| Cue | Speaker | Line | Clip |
| --- | --- | --- | --- |
| C01_N01 | Narrator | In the beginning, there was nothing. | 2.30 s |
| C01_N03 | Narrator | Then came the tanks. | 1.67 s |
| C01_N05 | Narrator | Until one of them stood up. His name was Hanky. | 3.24 s |
| C01_N06 | Narrator | And here is the second. | 1.67 s |
| C01_G01 | Gary | Hello. I’m the other one. | 1.91 s |
| C01_N07 | Narrator | Yes. | 0.71 s |

The files are `audio/voice/<cue id>.mp3`, the name the cue sheet's
filename column already gives each line. `game/voice.js` lists them with
their lengths.

How it plays:

- **Fetched and decoded.** The clips (152 KB together) are fetched once
  the page is up. They are decoded on the first tap or key, by the same
  WebAudio context as the game's sounds, so iOS plays them too.
- **Starts and stops with its caption.** A clip starts when its caption
  comes on screen (the presenter's `line` event). It stops as soon as
  that caption goes: the next line, SKIP INTRO, a scene change, or
  leaving the chapter. The caption is always shown.
- **SOUND controls it.** The clips go through the game's own volume and
  limiter. M or SOUND OFF stops a clip mid-line, and with SOUND off
  nothing plays.
- **Long enough to hear.** A line with a clip stays on screen at least as
  long as the clip plus 0.3 s. With SOUND off it keeps its normal reading
  time. That adds at most 0.37 s, to N01, N03, N06 and G01. The others
  already outlast their clips.
- **Never late.** A clip that isn't decoded within 0.25 s of its caption
  (no tap yet, say, on a `?story` link) is skipped, and the line is only
  read.
- **The other lines are unchanged.** C01_N02 and C01_N04 have no take, so
  the opening goes voice, text, voice, text, voice for now. The cage's
  device-voice audition (RB_N03, no recording) is unchanged. Note that
  it is a different voice from the recorded narrator.

To change a take, replace its file (take 2 of N01, N03, N06 and N07 is
in the handoff), update its length in `voice.js` if it changed, and bump
`VERSION` in `sw.js`. To add a line, also list it in `voice.js` and
`sw.js`. `tests/voice.test.js` reads each file's length from its MP3
frames and fails if `voice.js` disagrees. The server now sends `.mp3` as
`audio/mpeg`.

Verified: `tests/voice.test.js`, 67 checks. `tests/browser-voice.js`, 38
checks, in Chromium: the files are served as audio/mpeg and decoded after
the first tap. The browser started buffers of 2.26, 1.62, 3.19, 1.62,
1.86 and 0.66 s, each with its own caption. C01_N01 played to its end. M
stopped C01_N03 mid-line while its caption stayed. SKIP INTRO stopped
C01_N05, and leaving the chapter stopped C01_N01. With SOUND off from
the start nothing played and the opening line kept its reading time.
npm test 1210 passed; browser-story 90, browser-rebellion 63,
browser-wall 49 and browser-c02 55 PASS, unchanged. Service worker
v42-first-voices.

## Theme song

The owner's theme song, "I Think, Therefore I Tank" (3:04, made with
Suno), now plays on the menus: the first screen, the lobby and the
results. It is in `audio/music/i-think-therefore-i-tank.mp3`. The song
was not re-encoded; only its tags, cover art and lyrics block were taken
out. The audio is byte-identical, 4.4 MB.

How it plays (`game/music.js`):

- **First tap.** Nothing plays, or downloads, before the first tap or
  key, which is a browser rule. That tap starts the song if a menu is
  up. If a test version opened straight into a game, the tap plays it
  silently once and pauses it, which iOS needs before it can play later.
- **Menus only.** It loops on the menus, fades in over 1.5 s, and fades
  out in 0.4 s as any game starts. The story's first line is never said
  over it. Back on a menu it carries on where it was.
- **Switches.** **MUSIC: ON/OFF** sits beside SOUND on the first screen
  and is remembered (`bb.music`). SOUND off silences the song too. A
  hidden tab stops it.
- **Streamed.** An `<audio>` element streams it through the game's own
  volume and limiter (`Sound.media`, so SOUND covers it). Decoding three
  minutes whole would take about 70 MB of memory.
- **Not offline.** The service worker leaves `audio/music/` to the
  browser, so the song is not in the offline copy, and offline the menus
  are quiet. At 4.4 MB it would be most of the game's download.
- **Server.** It now answers range requests (206, with Content-Range)
  and sends Content-Length with every file. Safari plays no streamed
  audio from a server that cannot do that. GitHub Pages already does.
- **Phone layout.** On phones the three setting buttons are 10 px with
  no letter spacing, so SOUND: ON, MUSIC: ON and GRAPHICS: AUTO each
  stay on one line.

The handoff patch sent with it (`hanky-all.patch`) is byte-identical to
the v3 handoff's patch, already integrated above. Its six recorded lines
are the "First voices", so nothing else was taken from it.

Verified: `tests/music.test.js`, 38 checks: the file, the page and cache
wiring, the server's whole and ranged answers (206, 416), and the play
rules with a stand-in browser. `tests/browser-music.js`, 26 checks in
Chromium: nothing before a tap; then it plays, streamed with a 206. An
analyser on the song's source node showed real audio (RMS 0.022). MUSIC
and SOUND stop and resume it where it was. PLAY fades and pauses it, so
C01_N01 is heard over silence (0.0000). MENU brings it back. MUSIC off
is remembered across pages, and the settings row fits a phone, one line
per button. npm test 1248 passed. Every browser suite passes unchanged,
run one at a time: voice 38, story 90, rebellion 63, wall 49, c02 55,
c03 50, c04 55, c05 48, c06 57, shaft 45, finale 76. Service worker
v43-theme-song.
