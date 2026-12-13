# HANKY

The block that stood up, in a world made of blocks. A third-person game in
the browser — no build step, no bundler, no engine, plain scripts and raw
WebGL — for one player offline or up to four over a websocket.

> **This is the 3D rebuild, and it is early.** Right now you can walk,
> jump, dig, build and fight in a shared block world with friends. The
> waves, the chests, the moles and the things that come out of holes all
> come back in the phases below. The finished 2D game is commit
> [`b97610f`](https://github.com/dr-meaux/hanky/tree/b97610f) — check that
> out to play it.

## What is there now

- **A world of blocks**, 128 × 96 × 128. A floor of earth over layers of
  dirt, stone and deep stone, a few low hills, thirty floating slabs in five
  tiers — each one reachable from the one below — and a few stone pillars.
  Bedrock at the bottom.
- **A third-person camera** that orbits your block, zooms, and pulls in
  front of anything that would come between you and it.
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
- **Two games.** **FREE**: dig, build and brawl, with no end; knocked out,
  you are straight back. **VERSUS**: three lives each, last block standing
  wins, then a results screen with the standings. The host picks in the
  lobby.
- **Solo** (**PLAY**, works offline) and **online** (**JOIN LOBBY**). Solo
  has three grey practice dummies that stand about nearby and come back
  where they were when you knock them over. In a free online room anyone
  who joins or readies up while the world is open walks straight in, and
  gets the world as it is now — holes, walls and all; a versus round is
  closed once it starts, and whoever is ready is in the next one.

## Controls

| | Touch | Keyboard and mouse |
| --- | --- | --- |
| Move | left half of the screen (virtual stick) | `W` `A` `S` `D` |
| Look | drag on the right half — or slide off the two hand buttons while holding them | the mouse, once a click has taken it; or drag, or the arrow keys |
| Shoot / dig | hold `SHOOT` / `DIG` | hold the left button, or `F` |
| Slam / build | `SLAM` / `BUILD` (hold to keep building) | right button, or `R` |
| Fight or build | tap FIGHT or a piece on the bar at the top | `Q` swaps between fighting and the last piece, or wheel, or `1`–`5` |
| Zoom | — | `Z` / `X` |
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
| 3 | The brawler comes back: shooting, slamming, health, versus | **this** |
| 4 | Waves, chests, the things in holes, moles — co-op | next |
| 5 | Polish: sound, particles, skins, performance on old phones | |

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
game/sim.js            the world, the players, collision, digging, building, fighting, the wire format — browser and Node
game/mesh.js           greedy mesher: a chunk of blocks in, vertex bytes out — browser and Node
game/render.js         WebGL: chunks, players, shots, hearts, flying bits, orbit camera, the HUD
game/input.js          stick, look drag, the jump and hand buttons, mouse, keyboard
game/net.js            websocket client
game/main.js           screens, lobby, results, prediction, interpolation, aiming, the frame loop
game/style.css         all the styling
server/index.js        static files + authoritative game server
package.json           start script and the one dependency
render.yaml            Render blueprint
manifest.webmanifest   PWA metadata (name, colors, icons)
sw.js                  service worker — caches the shell for offline play
icons/                 favicon + app icons, drawn from the character
```

## Working on it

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
the world, your predicted block, the renderer's stats.

The icons are rendered from `icons/favicon.svg` and `icons/icon-maskable.svg`;
regenerate the PNGs from those sources if you redraw the character.
