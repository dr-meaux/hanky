# HANKY

The block that stood up, in a world made of blocks. A third-person game in
the browser — no build step, no bundler, no engine, plain scripts and raw
WebGL — for one player offline or up to four over a websocket.

> **This is the 3D rebuild, all five phases of it.** You can walk, jump,
> dig, build and fight in a shared block world, and hold it with friends
> against waves of what lives under it — with chests to dig for, moles in
> the deep earth and things that come up out of the holes you bore. It
> sounds like something now, and it keeps up on an old phone. The
> finished 2D game is commit
> [`b97610f`](https://github.com/dr-meaux/hanky/tree/b97610f) — check that
> out to play it.

## What is there now

- **STORY: chapter 01, "THE FIRST DAY"**, the trial of the story in
  [`docs/story/`](docs/story/). The narrator tells how one tank stood up
  (SKIP INTRO, or ENTER, cuts it short). Meet Gary, the second tank, and
  practise on him: shoot him, slam him, get up out of the yard, dig. Then prepare,
  press READY, and hold off the first four walkers. CONTINUE SURVIVING
  then carries on as WAVES from wave 2, in the same world, your fort still
  standing. CONTINUE STORY goes on to chapter 02. The narrator and Gary
  speak in the cue sheet's exchanges, timed by the package's rules. Six
  lines of the opening and of Gary's introduction have provisional
  recorded voices (`audio/voice/`, `game/voice.js`); every other line is
  text only for now. See
  [`docs/story-plan.md`](docs/story-plan.md) for the audit and the plan.
- **STORY: chapter 02, "THE KING OF SOMEWHERE"**. Tready and Gary keep a
  camp on a knoll, with an old ditch in front of it and open ground
  behind. Dig up the marked chest: it always holds the scattergun, 22
  shells, then back to the pea-shooter. Prepare as you like, press START
  ATTACK, and see off four walkers from the far side. Tready comes back
  wearing a crown, and Gary asks how they get out if something gets in.
  CONTINUE STORY goes on to chapter 03.
- **STORY: chapter 03, "A HOLE NEW WORLD"**. Go down passage A, an open
  cutting by the camp, and dig through the earth that has fallen across
  its foot. In the chamber behind it, an old chest lies under one block
  of loose earth between two worn stubs of stone. It always holds DRILL
  BITS, which shoot through three blocks at a time. West of the chamber
  is a cave with a slot of sky in its roof and a ramp of rubble up
  through it. The way back is open once all three are found, in any
  order. Back at the camp the narrator remembers the chest: it was there
  before the surface. Gary goes to look further on, and "a little later"
  he has not come back: walkers stand in passage A, and the way now is
  the old entrance higher up. There is no mole and no hot spring; both
  are switches in the package, and both are off. CONTINUE STORY goes on
  to chapter 04.
- **STORY: chapter 04, "UPPER MANAGEMENT"**. At the base, Tready asks
  where the other entrance is. The narrator says it is higher up: he
  covered it when he put the ground in, he made the top bit, and he is
  GOD. Nobody knows who made the rest. The old entrance is marked from
  the first moment. A wide shelf at the foot of the high ground is one
  double jump up; a slope round its east end is the way for anyone who
  would rather walk, and STAIRS work too. From the shelf there are two
  ways on: two floating platforms, a jump each, or terraces cut into the
  side, a step at a time. On top, the old entrance is a square of old slab
  between four worn stubs. Standing at it, GOD says he should have looked
  underneath. Two flyers on the wide platform are a switch in the
  package, off by default. CONTINUE STORY goes on to chapter 05.
- **STORY: chapter 05, "THE WAY IN"**. Up on the high ground by the old
  entrance, GOD says "Try underneath that." Take one block out of the old
  slab and the rest of it gives way; B counts as open only once Hanky is
  inside and the way out is clear. Down the ledges of the shaft, across
  the junction under it, down a stair into the old chamber, where three
  walkers and a hopper are. Once they are beaten Gary is there, in a niche
  off the chamber, and the two of them meet again. CONTINUE STORY goes on
  to chapter 06.
- **STORY: chapter 06, "THE WAY OUT"**. It starts from its own section,
  and says so: B open, Gary waiting, Hanky with full health, 10 blocks and
  the pea-shooter. Gary will head up when it is clear; he waits, nobody
  is escorted. Up the stair, and the last fight comes out of the tunnel
  into the junction: two walkers, a hopper and a brute. Then up the
  ledges and out. A block put back in B holds the ending up until it is
  dug out; RESET SECTION loads the section again. "A little later...",
  the three of them stand on the high ground, Tready asks who found the
  way out, and GOD starts again: "In the beginning, there was nothing."
  CAMPAIGN COMPLETE · STILL STANDING, with KEEP EXPLORING (the quiet world
  up top), REPLAY CHAPTERS and MAIN MENU.
  Once a chapter is done, the front screen offers every chapter open so
  far in a row, two to a line once there are five.
- **The shaft prototype**, gate P2 of the story plan, behind
  `?proto=shaft`. With it, STORY becomes SHAFT TEST: break into the old
  cap over the entrance (one block and the rest gives way), go down the
  shaft into the old chamber, and climb back up the ledges with no blocks
  in hand. A block put back in the way out holds you up until it is dug
  out. `&w=2`, `&w=3` (the default) or
  `&w=4` sets the shaft's width. At the end it shows the times, the climb
  and how close the camera had to come. It is a test rig for the
  underground chapters, not one of them.
- **The finale prototype**, gate P3 of the story plan, behind
  `?proto=finale`. With it, STORY becomes FINALE TEST: up onto the
  plateau, open the old entrance, down to the old chamber, a fight, Gary;
  then the way out, a second fight under the shaft, the climb, and a short
  epilogue up top with Gary and Tready. Chapter 06 is reloaded as its own
  section by default; `&c06=live` plays it on in the same world instead,
  and `&from=c06` starts there. At the end it shows the times, the fights
  and the climb. Like the shaft, it is a test rig, not the chapters.
- **TEST VERSIONS**, a link on the front screen, starts either prototype
  without typing an address, which an installed app has no way to do. Its
  buttons are STORY (the chapters as played), SHAFT, FINALE, FINALE FROM
  C06, FINALE C06 LIVE, CHAPTER 02 to CHAPTER 06
  (`?chapter=c02` to `c06`: that chapter without the ones before it
  done), and CHAPTER 04 FLYERS (`?chapter=c04&flyers=on`: chapter 04
  with its optional flyers switched on). Picking one reloads the game
  with that flag in the address, and STORY then plays it.
- **A world of blocks**, 128 × 96 × 128. A floor of earth over layers of
  dirt, stone and deep stone, a few low hills, thirty floating slabs in five
  tiers — each one reachable from the one below — and a few stone pillars.
  Bedrock at the bottom.
- **A third-person camera** that orbits your block, zooms, and pulls in
  front of anything that would come between you and it. With your back to
  a wall, pushed right into your block, it leaves your block out (the
  shadow stays) rather than filling the screen with it.
- **Moving like the 2D game did:** the same speed, a double jump, steering
  in the air. One jump clears a wall two blocks high and a double jump four.
  Walking into a ledge one block high steps you up onto it, Minecraft-style,
  so the ground never snags you.
- **Digging.** Aim the crosshair at a block and hold DIG. Soft earth goes in
  a fifth of a second, deep stone takes three times as long, the bedrock
  never goes. Look straight down and keep digging and you dig a shaft.
- **Building.** Every block you dig is a block in hand (you start with 30).
  BUILD puts up whichever piece is picked on the hotbar:

  | | | Costs |
  | --- | --- | --- |
  | **BLOCK** | one block, on the face the crosshair is on | 1 |
  | **WALL** | three across and three high, right in front of you | up to 9 |
  | **FLOOR** | three by three at your feet, out ahead — a bridge over a gap | up to 9 |
  | **STAIRS** | three wide, three steps up, away from you — walk straight up them | up to 9 |

  The pieces are set out from where you stand and the way you look,
  snapped to the grid, so a phone needs no careful aiming: look, tap. A
  piece only fills the blocks that are empty, and only those cost
  anything. Nothing gets built through a player. A see-through copy shows
  where a piece will go when you pick it and while you hold BUILD.
  Everything built is one pale colour, so a wall somebody put up never
  passes for the ground.
- **Fighting.** FIGHT is the first slot on the hotbar, and a game starts
  on it. The first hand shoots, the second slams:

  | | |
  | --- | --- |
  | **Shoot** | five shots a second, held. 10 damage a hit. Every shot is a real thing that flies (fast, for three quarters of a second) to wherever the crosshair is — over your shoulder or not, it converges on what you aimed at — and stops at the first block or body in the way. A shot that hits the ground takes a chip out of it; a few chips and the block is gone. |
  | **Slam** | everyone close in front of you takes 30 and is thrown away and up, barely able to steer until they land. The ground in front of you gets a crater, deep enough to drop someone through a slab. Back again in under a second. |

  You have 100 health. At nothing you are knocked out: gone in a burst for
  two and a half seconds, then back somewhere else, blinking, and nothing
  can hurt you for a second and a half. Whoever hurt you last gets the
  knockout. Pink hearts turn up on the ground now and then and heal 35.
  Red at the edges of the screen means you are being hit, or are low.
- **Waves** (co-op). Four seconds in, the first wave comes up out of the
  ground round the team; clear it and you get eight seconds to build
  before the next. Each wave is bigger — three plus the wave number, two
  more for every extra player — and from wave 2 on it is not only walkers:

  | | | Health | Worth |
  | --- | --- | --- | --- |
  | **Walker** | bone-white, a light in its visor; walks at you and jumps what is in the way | 45 | 120 |
  | **Hopper** | small and quick, in bounds (wave 2 on) | 35 | 150 |
  | **Brute** | big and dark, slow, hits hard — and takes the floor with it when it goes down (wave 3 on) | 115 | 260 |
  | **Flyer** | a grey cube with wings; walls do not help (wave 4 on) | 30 | 200 |
  | **Mole** | asleep in the deep earth — see below | 70 | 240 |

  Anything that cannot get to you for four seconds digs its way there. A
  cleared wave is worth 250, heals the team 15 and brings back whoever is
  down. In co-op your shots and slams do nothing to each other, a
  knockout lasts six seconds and you come back next to a teammate, and
  the run is over when the whole team is down at once: then a results
  screen with the wave you reached, the score, and who scored what.
- **Chests.** Ten golden blocks are buried in every world, sealed in —
  mostly shallow, a few deep — and more are buried after each wave. Walk
  into one to open it. About half hold a gun (it replaces the
  pea-shooter until its ammo runs out, or you are knocked out), the rest
  something to wear over your block: a crown, shades, a racing stripe,
  checkers or horns.

  | Gun | Ammo | |
  | --- | --- | --- |
  | **Scattergun** | 22 | five pellets in a fan; shreds a wall up close |
  | **Riveter** | 70 | fourteen a second, held, with a little wobble |
  | **Slugger** | 8 | slow and heavy, 42 a hit, and takes a bite out of whatever it hits |
  | **Drill bits** | 20 | go through three blocks, breaking them |
  | **Ricochet** | 26 | come back off walls, three times |
- **Moles.** Four sleep in the deep earth, well apart. Walking about on
  top never wakes one; digging down near one, or digging its earth away,
  does. Then it burrows straight at you and breaks out when it can see
  you.
- **Holes to the bottom.** Dig a shaft all the way down to the bedrock
  and, one time in two, something comes up out of it (four at most at
  once):

  | | |
  | --- | --- |
  | **Eruption** | lava wells up the shaft, carrying whoever is down there up with it — burning all the way — and spills over the lip, where it burns and throws whatever stands in it. Enemies too. |
  | **Tentacles** | come up out of the hole, hit and hold you for a moment; they chew enemies as well |
  | **A way up** | a portal at the bottom: step in and you are thrown out over one of the high slabs |
  | **Hot spring** | water at the bottom of the shaft that heals 16 a second |
  | **A palm tree** | with doves. Does nothing at all. |
- **Three games.** **CO-OP** (a room starts on it): the waves, together.
  **FREE**: dig, build and brawl, with no end; knocked out, you are
  straight back. **VERSUS**: three lives each, last block standing wins,
  then a results screen with the standings. The host picks in the lobby.
  Chests, moles and holes are in all three.
- **Solo** (**PLAY**, works offline) and **online** (**JOIN LOBBY**). Alone
  you pick **WAVES** — a co-op run with a team of one — or **FREE**, with
  three grey practice dummies that stand about nearby and come back where
  they were when you knock them over. In a co-op or free online room
  anyone who joins or readies up while the world is open walks straight
  in (next to the team, in a run), and gets the world as it is now —
  holes, walls and all; a versus round is closed once it starts, and
  whoever is ready is in the next one.
- **A theme song**, "I Think, Therefore I Tank", on the menus. It starts
  with your first tap or key, loops, fades out when a game starts, and
  carries on when you are back on a menu. **MUSIC** beside **SOUND**
  turns just the song off; SOUND off silences it too.
- **Sound**, all of it made while you play (the theme song and a few of
  the narrator's lines are the only recordings). Every gun
  has its own, digging scrapes higher in soft earth and lower in deep
  stone, a block comes loose with a crunch and goes down with a clack,
  and the jump in the air is higher than the one off the ground. Things
  are heard from where they happen: left or right of the camera, quieter
  the further off, and not at all from across the map. Low on health your
  heart beats; the waves come in on a horn. A phone that can buzz buzzes
  when you are hit, grabbed or knocked out. **SOUND** on the first screen,
  the ♪ beside MENU or `M` turns it all off, and it stays off.
- **Graphics that fit the device.** **GRAPHICS: AUTO** (the default)
  watches how long frames take and steps down — fewer pixels, a shorter
  view, fewer flying bits — when a phone is struggling, and back up when
  it has room. **HIGH** and **LOW** pin it. The camera jolts when a slam
  or a blast goes off close by, unless the device asks for less motion.

## Controls

| | Touch | Keyboard and mouse |
| --- | --- | --- |
| Move | left half of the screen (virtual stick) | `W` `A` `S` `D` |
| Look | drag on the right half — or slide off the two hand buttons while holding them | the mouse, once a click has taken it; or drag, or the arrow keys |
| Shoot / dig | hold `SHOOT` / `DIG` | hold the left button, or `F` |
| Slam / build | `SLAM` / `BUILD` (hold to keep building) | right button, or `R` |
| Fight or build | tap FIGHT or a piece on the bar at the top | `Q` swaps between fighting and the last piece, or wheel, or `1`–`5` |
| Zoom | — | `Z` / `X` |
| Sound on / off | the ♪ beside `MENU` | `M` |
| Jump (twice for a double) | `JUMP` | space |
| Back to the menu / lobby | `MENU` / `LOBBY` | `Esc` (the first one gives the mouse back) |

The two hand buttons say what they do: `SHOOT` and `SLAM` with FIGHT
picked, `DIG` and `BUILD` with a piece. Moving is relative to the camera:
forward is always away from you, into the screen. The camera sits over your right shoulder so the crosshair
lands on the world rather than on you; look down and it moves back over
your head, so you can dig straight down.

## The plan

| Phase | | |
| --- | --- | --- |
| 0 | Keep the 2D game, settle the numbers | done |
| 1 | A networked block world you can walk around | done |
| 2 | Dig and build: break blocks, place them, a hotbar | done |
| 3 | The brawler comes back: shooting, slamming, health, versus | done |
| 4 | Waves, chests, the things in holes, moles — co-op | done |
| 5 | Polish: sound, performance on old phones | done |
| Story | Chapter 01's trial (T01–T04 of the story plan) with its lines (T07), chapter 02 (T09), chapter 03 (T10), chapter 04 (T11), chapters 05 and 06 (T12), the shaft prototype (T05) and the finale prototype (T06); the rest in [`docs/story-plan.md`](docs/story-plan.md) | **this** |

## How it is put together

**One simulation, both ends.** `game/sim.js` is the world and every rule in
it. The server `require`s it and the page loads it with a `<script>` tag, so
a rule changed once is changed everywhere.

**The world** is one byte per block in a flat array, a layer of the world at
a time — which is what makes it pack small. It is drawn in chunks of 16³,
each turned into triangles once and again only when a block in it changes.

**Meshing is greedy** (after Mikola Lysenko): every face where solid meets
air, merged into as few rectangles as will cover them. A flat floor of 256
faces is one quad. The whole fresh world comes to about 4,500 triangles and
106 KB of vertices, meshed in roughly 40 ms — 95 % fewer triangles than one
quad a face, and small enough that no worker thread is needed.

**Lighting is baked in.** Each side of a block is one flat tone — top
brightest, bottom darkest — written into the vertex colour. With linear fog
to the sky colour that is the whole look: the 2D game's flat blocks and hard
shadows, in 3D. No textures, no lights, no shadow maps; it runs on what a
phone has.

**Raw WebGL1, no Three.js.** The renderer is one small shader pair. The game
installs as a PWA and plays solo offline, and the service worker caches this
site only — a library from a CDN would break offline play.

**Collision** is a box against the blocks, one axis at a time (x, then z,
then y), so a wall stops you sideways without stopping your fall. A voxel
ray walk (Amanatides & Woo) keeps the camera out of walls and finds what
the crosshair is on.

**On the wire.** The world goes out once, as a binary frame: runs of one
material as a byte and a varint count. A fresh world packs to about 6 KB.
After that the server steps the world 60 times a second and sends 20
snapshots a second: positions in hundredths of a block, and any blocks that
changed since the last one, four numbers each, which every client writes
into its own copy the moment they land — they are what you collide against.
Your own block is predicted locally on the same physics, so it moves the
instant you push the stick, and eases back onto the server's word when the
two drift apart. Everyone else is drawn a tenth of a second behind and
interpolated.

**Digging and building are predicted too.** Your client times the dig,
takes the block out of its own copy the moment the dig is done, and only
then tells the server; a build goes up on your screen the instant you tap.
The server runs the same rule from `sim.js` and checks the block is in
reach of where it has you (with two blocks of slack for the round trip),
that it is a block that can go, that you are not digging faster than the
game allows (a small store of working time that refills at a second a
second, so a bunch of messages after a hiccup still goes through), that
you have the blocks, and that nobody is standing where a block would go.
What it accepts rides out to everyone with the next snapshot. What it
turns down comes back to you alone, as the blocks really are, and your
copy is put right. Your block count is the server's, plus whatever you
have done that it has not answered yet.

**Fighting is the server's.** Your client sends which way you aim — a
direction from your visor to whatever the crosshair is on — and whether
you are firing; the server fires, flies the shots, decides every hit, and
sends back what happened (a hit, a knockout, a slam, a chipped block) once,
with the next snapshot. Your own shots are drawn the moment you fire, on
the same line the server flies them, so firing never feels late; everyone
else's are drawn where the snapshots put them. What happened is shown when
the moment it happened is on screen — a tenth of a second behind, like the
players — except being thrown by a slam, which goes into your own block
the instant it lands.

**So is everything that lives down there.** Enemies, vents and chests are
run by the server alone; the snapshots carry the enemies that are awake
(eight small numbers each), the vents (where, what, how old) and the wave
count, and the same list of what happened carries the rest: a hit, a kill
and its points, a chest and what was in it, a vent opening. A sleeping
mole is not in the world as far as the wire is concerned — nothing is sent
until it wakes. Whether a shaft lets something out is rolled on the
server; your client's own copy of a dig never rolls. Lava rising up a
shaft carries your predicted block up with it too, so being thrown out of
a hole is not a tug of war with the server. Chests are blocks in the
world, which is how they arrive with it, already buried. One seed is one
world, chests and all.

**Sound is synthesised.** `game/sound.js` builds every effect from a few
oscillators and a second of white noise, through filters and envelopes,
into one compressor — about forty recipes in a table, a line or two each,
and nothing to download or cache. Each sound is placed: its loudness
falls with distance from the camera's target, and it is panned by which
side of the camera it is on. A sound that would come too often (a whole
fan of pellets, a stream of dig chips) plays once per short gap, and no
more than 28 play at once; the ones you must not miss — a hit on you, a
heartbeat, a wave horn — always get through. Browsers only allow sound
after a tap or a key, so the first one wakes it; a hidden tab goes quiet.
The theme song (`game/music.js`, `audio/music/`) is the one long
recording: an `<audio>` element streams it (the server answers range
requests, which Safari needs for that) through the same volume and
compressor, and it is left out of the offline cache. The story's recorded
lines (`game/voice.js`, `audio/voice/`) are small and decoded whole.
Online, your own shots sound the moment you fire, and everyone else's the
first time a snapshot shows them.

**Old phones.** Everything that moves — players, what they wear, enemies,
vents, shots, hearts, flying bits — is boxes, and they all go into one
vertex buffer and out in a single draw call a frame (they used to be one
call each, a few hundred a frame). The ground is drawn only as far as the
fog lets you see. Re-meshing chunks after a dig stops after 4 ms a frame
and carries on in the next. Anti-aliasing is asked for only on a screen
whose pixels are big enough to show the steps. The quality levels:

| | Pixels per CSS pixel | Fog ends at | Flying bits |
| --- | --- | --- | --- |
| HIGH | up to 2 | 175 blocks | 360 |
| MEDIUM (AUTO only) | up to 1.5 | 150 | 220 |
| LOW | 1 | 105 | 110 |

AUTO starts high, steps down after two seconds of frames slower than
about 38 a second, and back up after twenty seconds of frames faster than
54; a level that had to be undone within fifteen seconds is not tried
again. A busy co-op scene (24 enemies, vents, everyone shooting) on an
emulated Pixel 5 with the CPU slowed four times, software WebGL:

| | Frames a second |
| --- | --- |
| before (one draw call a box) | 20–23 |
| now, HIGH | 23–25 |
| now, AUTO (settles on LOW) | 40 |
| now, LOW | 53 |

Without the slow-down the same scene went from 32 to 59 frames a second,
nearly all of it the draw calls.

## Playing together

Open the game from a running HANKY server and the server address fills in by
itself — type a name, pick a lobby code, and you are in. Pick a color, ready
up, and the host opens the world.

`?server=ws://host:port` in the URL prefills a different address, and the last
one used is remembered, so a shared link is enough for the next session.

```sh
npm install
npm start            # http://localhost:8080, websockets on the same port
PORT=3000 npm start  # or wherever
```

It has one dependency (`ws`) and keeps no state on disk. Rooms are created on
demand by lobby code, capped at four players each, and disappear when empty.

## Deploying to Render

`render.yaml` is a blueprint: in Render, **New → Blueprint**, point it at this
repo, and it creates a web service that serves the game and runs the rooms
on one port. The defaults are the Node defaults, so a plain **New → Web
Service** works too:

| | |
| --- | --- |
| Root directory | *(blank — the repo root)* |
| Runtime | Node |
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/health` |

Nothing else to set: the server reads `PORT` from the environment, listens on
all interfaces, keeps no state on disk, and Render's proxy passes websockets
through as-is. Change `region:` in `render.yaml` to whichever is closest to
your players — it can't be changed after the service is created.

On Render's free plan the instance sleeps after about 15 idle minutes, so the
first visit after a quiet spell takes some seconds to wake and any lobby left
open is dropped. Everything else is the same as a paid instance.

## Installing it

The game is a PWA: open it and use your browser's "Install" / "Add to Home
Screen". It runs full screen, and solo play works offline after the first
visit.

## Layout

```
index.html             page shell: two canvases, touch controls, menu screens
game/sim.js            the world, the players, collision, digging, building, fighting, waves, enemies, chests, vents, the wire format — browser and Node
game/mesh.js           greedy mesher: a chunk of blocks in, vertex bytes out — browser and Node
game/render.js         WebGL: chunks, every moving box in one batch, orbit camera and its shake, quality levels, the HUD
game/input.js          stick, look drag, the jump and hand buttons, mouse, keyboard
game/net.js            websocket client
game/sound.js          every sound effect, synthesised with WebAudio; placed, capped, muted
game/music.js          the theme song on the menus: streamed, faded, MUSIC on or off
game/voice.js          the story's recorded lines, played with their captions
game/main.js           screens, lobby, results, prediction, interpolation, aiming, the frame loop
game/cues.js           every story line by cue id — generated from docs/story/HANKY-Cues.csv by tools/cues.js
game/story.js          STORY: chapter 01's arena, its state machine and encounter, the chapters, progress — browser and Node
game/presenter.js      who is talking, and when: the cue sheet's exchanges played by the package's rules — browser and Node
game/storyplay.js      STORY in the browser: the session, its effects on the world, the story card
game/c02.js            chapter 02: the camp, the chest, its state machine, its effects on the world — browser and Node
game/c02play.js        chapter 02 in the browser: the session, its card, the result
game/c03.js            chapter 03: passage A, the chamber, the old chest, the cave, its state machine, "a little later" — browser and Node
game/c03play.js        chapter 03 in the browser: the session, its card, the result
game/c04.js            chapter 04: the base, the shelf, the platforms and terraces, B, the reveal, its state machine, the optional flyers — browser and Node
game/c04play.js        chapter 04 in the browser: the session, the reveal's label and recap, its card, the result
game/c05.js            chapter 05: chapter 04's ground with the old passage under B, opening it, the fight, Gary, the reunion — browser and Node
game/c05play.js        chapter 05 in the browser: the session, its card, the result
game/c06.js            chapter 06: its own section, the exit fight, the way out, the epilogue and the campaign's end — browser and Node
game/c06play.js        chapter 06 in the browser: the session, the reset notice, "A little later...", the campaign's result
game/shaft.js          the shaft prototype (?proto=shaft): the shaft and its cap, the "is it open" check, its state machine — browser and Node
game/shaftplay.js      the shaft prototype in the browser: the session, its card, the result
game/finale.js         the finale prototype (?proto=finale): the route to B, both fights, Gary, the way out, the epilogue — browser and Node
game/finaleplay.js     the finale prototype in the browser: the session, the sequences, its card, the result
game/style.css         all the styling
server/index.js        static files + authoritative game server
package.json           start script and the one dependency
render.yaml            Render blueprint
manifest.webmanifest   PWA metadata (name, colors, icons)
sw.js                  service worker — caches the shell for offline play
icons/                 favicon + app icons, drawn from the character
audio/music/           the theme song, "I Think, Therefore I Tank" (streamed, not cached offline)
audio/voice/           the story's recorded lines, one MP3 per cue id
docs/story/            the story package (design lock 2.0): briefing, cue sheet, manifest, acceptance tests
docs/story-plan.md     the code audit for the story, and the plan for all of it
tools/cues.js          cue sheet → game/cues.js, and its checks
tests/                 `npm test`: the sim, the mesher, the cue sheet, the story runner, the presenter, the trial, chapters 02 to 06, the shaft and the finale in the sim; browser-*.js by hand
```

## Working on it

`npm test` runs the Node suites in `tests/`: no server, no browser, about
a second. After changing `docs/story/HANKY-Cues.csv`, run `npm run cues`
and commit the regenerated `game/cues.js`; the tests fail if the two
disagree.

`tests/browser-story.js`, `tests/browser-c02.js` to `tests/browser-c06.js`,
`tests/browser-shaft.js` and
`tests/browser-finale.js` play the trial, chapters 02 to 06 and the two
prototypes in a headless Chromium. They are not part of `npm test`, because they need a
running server and Playwright:
`HANKY_URL=http://localhost:8080/ node tests/browser-shaft.js`.

Serve the folder over HTTP (service workers do not run from `file://`) —
`npm start` does both jobs at once.

GitHub Pages serves the repository root of `main` directly, so pushing to
`main` also updates the Pages copy — that one can only play solo, since Pages
cannot host a websocket server. Render is the multiplayer copy.

When `index.html`, a `game/` file or an asset changes, bump `VERSION` in
`sw.js` so installed copies pick up the new build. The worker serves the
shell — html, js, css, manifest — network-first with the cache as the
offline fallback, so a deploy can never leave a new page running old code;
icons stay cache-first. The front screen prints the cached build name, so a
stale copy shows itself rather than turning into mystery bugs.

With the console open, `HANKY` is a read-only window into the running game —
the world, your predicted block, the renderer's stats (`HANKY.Render.stats`:
chunks drawn, boxes, draw calls, fps; `HANKY.Render.quality`), and the
sound (`HANKY.Sound.names` lists every effect; `HANKY.Sound.play('boom')`
plays one). In STORY, `HANKY.story` shows the chapter's step, facts,
epoch and encounter; in the shaft and finale prototypes it shows the
step, facts, the level and the measurements. Add `?story=0` to the address to hide STORY.

The icons are rendered from `icons/favicon.svg` and `icons/icon-maskable.svg`;
regenerate the PNGs from those sources if you redraw the character.
