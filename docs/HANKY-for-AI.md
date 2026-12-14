# HANKY: briefing for an AI collaborator

> **Update (December 2026):** the story design has since been locked in the
> story package in [`docs/story/`](story/) (*A Brief History of Everything
> Going Wrong · The Way Back*, design lock 2.0). That package is now the
> source for canon, characters and the tutorial. It replaces the 2D canon in
> section 2 and the "STAAT VAN BELEG" draft in section 9. The rest of this
> briefing (the mechanics, numbers, controls and costs) still describes the
> game. Chapter 01's trial is now playable as STORY; see
> [`docs/story-plan.md`](story-plan.md).

You are helping the owner of **HANKY**, a small 3D browser game, with two things:

1. **Story building**: the world, its history, its characters and its tone.
2. **A tutorial**: a playable first level that teaches the game *through* the story.

This document tells you what the game is today, what it can and cannot do, and
how to write things so they can be built. It was written from the actual code,
so the numbers are real. Where the document says something does not exist, it
does not exist yet. Please do not design around features the game does not have
without saying so, and do not assume a feature exists because it is common in
other games.

The owner speaks Dutch and often drafts story text in Dutch. The game's on-screen
text is currently in English. Ask which language the tutorial should use.

The game is built and maintained with an AI coding assistant. Anything you
design will be read by that assistant and turned into code and data. Section 10
gives a format that makes this direct.

---

## Contents

1. [What HANKY is, in one minute](#1-what-hanky-is-in-one-minute)
2. [The story so far (the 2D game)](#2-the-story-so-far-the-2d-game)
3. [What the 3D game looks like](#3-what-the-3d-game-looks-like)
4. [What a player can do today](#4-what-a-player-can-do-today)
5. [What is on screen, and what you can hear](#5-what-is-on-screen-and-what-you-can-hear)
6. [Controls](#6-controls)
7. [What does not exist yet](#7-what-does-not-exist-yet)
8. [What things cost to add](#8-what-things-cost-to-add)
9. [The current tutorial draft, checked against the game](#9-the-current-tutorial-draft-checked-against-the-game)
10. [How to write so it can be built](#10-how-to-write-so-it-can-be-built)
11. [Questions to settle with the owner](#11-questions-to-settle-with-the-owner)
12. [Names and places](#12-names-and-places)
13. [Screenshots](#13-screenshots)

---

## 1. What HANKY is, in one minute

- A **third-person game in the browser**: block world, shooting, slamming,
  digging and building. It runs on phones (touch controls) and on computers
  (mouse and keyboard). It installs as an app and plays offline when alone.
- **The hero is a tank that stood up.** In the game every character is an
  upright coloured block with a black visor. The lore says they are tanks:
  tanks used to roll about flat on their treads, and Hanky was the first one to
  stand.
- **The world is made of blocks** you can dig out and build with, in the
  manner of Minecraft or Rust, but deliberately simple: no crafting, no
  recipes, one kind of building block, four building shapes.
- **Fighting is a brawler**: hold to shoot, tap to slam (a short-range shove
  that throws people and cracks the ground).
- **Game modes today**:
  - **WAVES (co-op)**: things come up out of the ground in waves and you hold out
    against them.
  - **FREE**: dig, build and brawl, with no end.
  - **VERSUS**: three lives each, last block standing wins.

  Alone it plays offline. With others it plays online, up to four in a room.
- **There is no story mode in the 3D game yet.** The 2D game that came before
  it had one (section 2). The tutorial you are designing will be the first
  story content in 3D.

---

## 2. The story so far (the 2D game)

Before the 3D rebuild, HANKY was a 2D side-view game with a finished story mode
of eight short levels. That story is the canon so far. A new story may continue
it, reframe it or replace it; that is the owner's call (section 11). Know it
either way.

### The premise

> Hanky is the first tank that ever learned to stand up: *Tankus Erectus*. The
> other tanks cannot, and being different got him mocked, cornered and frozen
> out of the scrapyard — most of it stirred up by Stanky, an ordinary tank who
> could not stand and hated that Hanky could.

### The arc, in four places

| Place | What happens |
| --- | --- |
| **THE SCRAPYARD** | Where Hanky was built. His friend **Tready** tells him to get down: "Tanks do not stand. Tanks roll. You are making everyone nervous." **Stanky** turns the yard against him and makes him say "Nobody wants me here." Hanky goes quiet, and "that should have been the end of the story." |
| **THE WHITE ABOVE** | A white, empty place. A voice called **GOD**, a tall pale slab, sends Hanky back with a job: stop Stanky before he has every tank tear every other tank to scrap. Not by beating them, but **by standing them up**. "Not one of them is an enemy — they are only tanks who have never been upright." |
| **THE RUST FLATS** | Tank camps. Hanky knocks tanks down with a slam, then walks up and stands them back up on their treads. **Bolt**, a wary camp tank, watches and finally learns to stand ("It took him four tries"). |
| **STANKY'S FOUNDRY** | Stanky's guard, then Stanky himself as a boss. Beaten, he says "Finish it." Hanky says "No", gets a shoulder under him and stands him up. Stanky: "…It is very high up." Below the gate the tanks start getting their front ends off the ground. Final card: **TANKUS ERECTUS**. |

### What the 2D story was like

- **Tone**: dry, quiet and warm, with short sentences. It is funny in a
  deadpan way but sincere at the core. It is about being different, being
  pushed out, and choosing to lift others up instead of beating them.
- **A heavy beat, handled quietly**: the scrapyard chapter implies Hanky's life
  ended after the bullying ("Alone, Hanky ended it"; later "I know what I did";
  Stanky: "You are supposed to be scrap"). It is never shown or named. If the
  new story touches this, keep it as restrained as the original did, or leave
  it out. Ask the owner.
- **The central verb was "stand them up"**: knock a tank flat, then raise it.
  Nothing in the story mode died. The 3D game does not have this verb yet
  (section 7).
- **How it was presented**: one dialogue panel in the middle of the screen
  with the speaker's name and a marker over their head. Text appeared letter by
  letter, and a tap moved to the next line. Everything stood still while
  someone talked.
- **The look**: the same flat grey-and-earth style, with each place given its
  own palette:
  - THE SCRAPYARD: greys.
  - THE WHITE ABOVE: near-white.
  - THE RUST FLATS: warm sand.
  - STANKY'S FOUNDRY: dark purple-grey with a hot glow.

### Characters in the canon

| Name | Who | Look in 2D |
| --- | --- | --- |
| **HANKY** | the first tank to stand; the player | red upright block with a visor |
| **STANKY** | ordinary tank who hated him; the antagonist, later stood up | big flat tank, red |
| **TREADY** | Hanky's friend who would not stand by him | grey flat tank |
| **BOLT** | camp tank, the first to learn on purpose | light grey flat tank |
| **GOD** | the voice above, sends Hanky back | tall pale slab |
| **TANK / CROWD** | ordinary tanks | grey flat tanks |

### How the canon could meet a new story

One option to offer the owner, not a decision: the 3D game is set **long
after** TANKUS ERECTUS. What the tanks now call their great uprising is, as
far as history knows, Hanky standing Stanky up at the foundry gate. Historians
disagree about it, and nobody alive saw it. That would give a new tutorial a
myth to be dry about, while the 2D story stays true.

---

## 3. What the 3D game looks like

Read this before proposing visuals. The game is **not** detailed or
realistic. It will never look like dieselpunk concept art. Everything is
built from boxes with flat colours.

- **Everything is a box.** Characters, enemies, items, effects and the world
  are all boxes. The game has no curved shapes, no textures and no detailed
  models. Each side of a box has one flat shade (tops brightest, bottoms
  darkest), and the distance fades into a pale grey fog.
- **The palette** is grey and earth tones: a pale grey sky (`#cfcfd1`),
  brown-grey ground darkening with depth, grey stone slabs. Bright colour is
  reserved for things that matter: players, hearts, chests, lava, and the like.
- **Players** are upright blocks, 0.7 wide and 1.6 tall (a block is roughly a
  metre), in one of four colours: **red, orange, green, blue**. A black visor
  sits on the front near the top. Hanky is red.
- **Practice dummies** are the same shape in grey, with a name tag over them.
- **Enemies** are bone-white, grey or slate boxes with a lit slit for eyes;
  the mole is brown with a pink nose and claws.
- **Anything a player builds** is one pale warm beige, so it never looks like
  natural ground.
- **Chests** are the one bright gold block buried in the earth.
- **Effects** are small flying boxes: dust, chips, sparks, hearts. Hits flash a
  character pale. Getting hurt reddens the edges of the screen.
- **Camera**: behind and over the right shoulder of your block. It orbits,
  zooms (3.5 to 18 blocks away), and pulls in front of walls. Big slams and
  blasts shake it a little.
- **The world** is one arena, 128 × 128 blocks across and 96 high:
  - Ground surface at height 40, with soil over dirt, then stone, then deep
    stone, then unbreakable bedrock at the bottom.
  - A few low hills.
  - Thirty floating grey slabs in five tiers, each reachable from the one below
    with a double jump.
  - A few tall stone pillars.
  - Invisible walls at the edges; you cannot fall off the world.
  - The layout is generated from a random seed, so each game is a little
    different.

Section 13 lists screenshots of all of this.

Humour therefore has to come from **writing, situations and timing**, not
from detailed visuals. A tank is a block. A flag is three boxes. A sign is
text. Deadpan suits this look.

---

## 4. What a player can do today

Numbers are exact unless marked "about".

### Moving

- Run at 7 blocks a second. You can steer in the air.
- **Jump** clears a wall 2 blocks high. **Double jump** (press again in the
  air) clears about 4.
- Walking into a ledge 1 block high steps up onto it automatically.
- No fall damage. No sprint, crouch, climb, swim, swing or crawl.

### Digging (this is also how you gather building material)

- Aim the crosshair at a block within 5 blocks and **hold DIG**. Every block
  you dig goes into your hand as one building block. You start with 30.
- Dig times:

  | Block | Seconds to dig |
  | --- | --- |
  | Soil | 0.2 |
  | Dirt | 0.25 |
  | Stone | 0.45 |
  | Grey slab or pillar | 0.5 |
  | Deep stone | 0.6 |
  | Built block | 0.35 |
  | Bedrock | never |

- Look straight down and keep digging to make a shaft.
- Shots and slams also break blocks (see Fighting), but those blocks are
  destroyed, not collected.

### Building

Pick a piece on the hotbar and tap **BUILD**. Pieces snap to the grid and are
placed from where you stand and the way you face, so a phone needs no careful
aiming.

| Piece | What it makes | Cost |
| --- | --- | --- |
| **BLOCK** | one block, on the face the crosshair is on | 1 |
| **WALL** | 3 wide × 3 high, right in front of you | up to 9 |
| **FLOOR** | 3 × 3 at your feet, out ahead; works as a bridge | up to 9 |
| **STAIRS** | 3 wide, 3 steps up, away from you; walkable | up to 9 |

- A piece fills only empty spaces and costs only what it fills. It never
  builds through a body.
- A see-through ghost shows where the piece will go.
- Taller structures come from stacking pieces.
- There is one building material. There are no doors, windows, turrets,
  furniture, flags or signs.

### Fighting

The first hotbar slot, **FIGHT**, turns the two action buttons into SHOOT and
SLAM.

- **Shoot** (hold): 5 shots a second, 10 damage each, with a range of about 40
  blocks.
  - Shots are real objects that fly to wherever the crosshair points.
  - A shot that hits the ground chips it. Soil breaks after 2 hits, stone
    after 4, deep stone and built blocks after 5.
  - The default gun is a **pea-shooter** with unlimited ammo. **No
    reloading.**
- **Slam** (tap, back in 0.9 s): hits everyone within about 2.6 blocks in front
  for 30 damage, throws them away and up, and leaves them briefly unable to
  steer. It also punches a crater into the ground in front of you.
- **Health**: 100.
  - At 0 you are **knocked out** (KO): gone in a burst, back after 2.5 s
    somewhere else, with 1.5 s of protection.
  - In co-op a KO lasts 6 s and you come back next to a teammate.
  - Whoever hurt you last gets the KO.
- **Hearts**: pink boxes lying about. Walk over one to heal 35.
  - In FREE one turns up every 9 s, with at most 3 lying about.
  - In co-op they come with the waves.

### Chests and what is in them

- Ten **gold chest blocks** are buried in each world, mostly shallow. Dig down
  to one and walk into it to open it.
- **About 55 %** hold a **gun**. It lasts until its ammo runs out (then you are
  back to the pea-shooter) or until you are knocked out.

  | Gun | What it does | Ammo |
  | --- | --- | --- |
  | **SCATTERGUN** | 5 pellets in a fan | 22 |
  | **RIVETER** | 14 shots a second, weak | 70 |
  | **SLUGGER** | slow, 42 damage, craters what it hits | 8 |
  | **DRILL BITS** | goes through 3 blocks, leaving a tunnel | 20 |
  | **RICOCHET** | bounces off the world 3 times | 26 |

- The rest hold a **skin** worn over your block for the rest of the game: **a
  crown, shades, a racing stripe, checkers, horns**.

### Enemies (co-op waves)

Enemies come **up out of the ground** around the players. All of them simply
come straight at the nearest player and hurt by touching. None of them shoot.
They hop or climb what they can. **One that is stuck for 4 s digs through
whatever is in the way**, which is how walls get breached.

| Kind | Look | Health | Speed (blocks/s) | Touch damage | Points | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Walker** | bone-white box, swinging arms | 45 | 4.2 | 8 | 120 | the basic one |
| **Hopper** | small squashy box | 35 | 5.4 | 7 | 150 | from wave 2; bounces constantly |
| **Brute** | big slate box, armoured, hot eyes | 115 | 2.6 | 15 | 260 | from wave 3; craters the ground when it dies |
| **Flyer** | grey box with flapping wings | 30 | 3.6 | 10 | 200 | from wave 4; flies over walls |
| **Mole** | brown, pink nose, claws | 70 | 4.4 | 13 | 240 | see below |

**Moles**: four sleep deep in the earth of every world and are invisible.
Digging their earth away, or going deep near one, wakes it. It then swims
straight through the ground at you, ignoring walls, and bursts out next to
you.

### Waves (co-op)

- The first wave comes 4 s after the start, the next 8 s after a wave is
  cleared. That gap is the time to build.
- Size: 3 + the wave number, plus 2 per extra player, capped at 8 + 3 per
  player.
- Clearing a wave earns +250 points, heals everyone 15, brings back anyone
  knocked out, and buries fresh chests and moles.
- The run ends when every player is knocked out at once. A results screen
  shows the wave reached, the score, and each player's points.

### What comes up out of a hole

Dig a shaft **all the way down to the bedrock**, and about half the time
something comes up out of it. At most 4 are open at once, and each lasts 11 to
26 s.

| Vent | What it does |
| --- | --- |
| **Eruption** | lava rises up the shaft over 3 s, carrying anyone inside up with it while burning them, then spills into a burning pool at the top. It burns enemies too. |
| **Tentacles** | purple arms come up; they hit, grab you and hold you for a moment; they chew enemies too |
| **A way up** | a portal at the bottom; step in and you are thrown out over one of the high slabs |
| **Hot spring** | water at the bottom heals 16 a second |
| **A palm tree** | with doves. Does nothing at all. |

### Modes

- **Alone, offline**:
  - **WAVES**: a co-op run with a team of one.
  - **FREE**: no waves; three grey **practice dummies** wander a little near
    you, hop now and then, and come back where they were when you knock them
    over. They never fight back.
- **Online, up to 4 per room**, using a lobby code:
  - **CO-OP**: the waves, together; latecomers drop in next to the team.
  - **FREE**: as alone, but with people.
  - **VERSUS**: 3 lives each, last block standing wins, then a results screen.

---

## 5. What is on screen, and what you can hear

These are the building blocks a tutorial can already use.

| Element | Where | What it can show |
| --- | --- | --- |
| **Banner** | middle of the screen | a big title line plus a smaller subtitle line, for a few seconds ("WAVE 3", "SOMETHING MOVED / IN THE EARTH", "RUN OVER") |
| **Hint line** | low centre | one short grey line of instructions ("LEFT DIGS · RIGHT BUILDS WALL") |
| **Floating text** | in the world, over a spot | short text that rises and fades ("+120", "SCATTERGUN", "ERUPTION!") |
| **Wave card** | top centre | "WAVE 1 IN 3 / BUILD UP · 0 PTS" |
| **Kill feed** | top right | the last few knockouts, with names in their colours |
| **Name tags** | over characters | any name, like "DUMMY 1" |
| **Health bar** | top left | health number and bar; KO count and points underneath; current gun and ammo |
| **Hotbar** | bottom (top on phones) | FIGHT · BLOCK · WALL · FLOOR · STAIRS, plus the block count |
| **Crosshair and hit marker** | centre | a marker flashes on a hit, bigger on a KO |
| **Red screen edges** | screen border | when hurt or low on health |
| **Results screen** | full screen | a title, then a list of players with numbers |
| **Menus** | full screen | name entry, lobby, settings (SOUND, GRAPHICS) |

There is **no dialogue panel** in the 3D game yet; the 2D one would have to be
rebuilt. Lines of narration today could only use the banner or the hint line.

**Sound**: every sound is synthesised by the game while it runs. There are no
audio files, **no music and no voices**. There are about 40 effects:

- each gun; dig scrapes; a block coming loose; building
- jump and air jump; hit, hurt, KO, slam, explosion
- chest opening, empty gun
- a wave horn, a wave-cleared jingle, a run-over jingle, a win jingle
- mole rumble, things spawning, vent openings
- lava bubbling, tentacles, the portal, the hot spring, doves
- a heartbeat when low on health, menu clicks

Sounds come from where things happen (left or right, quieter with distance).
Phones that can vibrate do so when you are hit, grabbed or knocked out. New
synthesised effects are cheap to add, for example notification pings, a
siren, a fanfare or a "voice" made of beeps. Recorded speech or music would be
a new kind of asset.

---

## 6. Controls

A tutorial must work on **both** touch and keyboard/mouse, and should name
controls the way the screen does.

| Action | Touch | Keyboard and mouse |
| --- | --- | --- |
| Move | left half of the screen (virtual stick) | W A S D |
| Look around | drag on the right half | mouse (click once to capture it), or arrow keys |
| Shoot / Dig | hold **SHOOT** / **DIG** | hold left mouse button, or F |
| Slam / Build | tap **SLAM** / **BUILD** | right mouse button, or R |
| Fight or build | tap FIGHT or a piece on the hotbar | Q swaps fight and last piece; mouse wheel or 1–5 picks |
| Jump (twice: double) | **JUMP** | space |
| Zoom | — | Z / X |
| Sound on/off | ♪ button beside MENU | M |
| Back to menu | MENU | Esc |

The two action buttons **change their labels**: SHOOT and SLAM when FIGHT is
picked, DIG and BUILD when a building piece is picked. Moving is relative to
the camera: forward is into the screen.

---

## 7. What does not exist yet

Do not assume any of these. If a design needs one, say so plainly.

- **A story mode** of any kind: no levels, chapters, objectives, triggers,
  scripted events, progress saving or chapter select.
- **A dialogue system** or narrator. There is no speech panel and no voice.
- **Talking or acting NPCs.** The only non-enemy characters are the dummies,
  which wander and hop. No character builds, speaks, follows, fights
  alongside you or reacts to you.
- **The "stand them up" move** from the 2D story.
- **Signs or readable objects** in the world, **doors**, **switches**,
  **interiors** with ceilings and rooms, **lights** or a day/night cycle.
- **Reloading, sprinting**, cover mechanics, aiming down sights, grenades,
  turrets, mines, vehicles.
- **Enemies that shoot**, bosses, allies, or a tank-shaped (flat, on treads)
  character.
- **Other building materials, flags, decorations, furniture.**
- **Anything beyond the 128-block arena**: no world map, no travel, no
  horizon full of other forts. The fog closes in at about 175 blocks at best,
  and closer on weak phones.
- **Achievements**, statistics screens beyond the results list, music,
  cut-scene camera paths.

---

## 8. What things cost to add

These are rough costs to help you choose. A **small** job is a table entry or
a few lines of code. **Medium** is a real feature, a day or so of work. **Large**
changes how the game works. The tutorial will need one medium foundation no
matter what: a scripted level system (steps, objectives, triggers, text). Once
that exists, most items below become small.

**Small**

- New text anywhere a banner, hint, floating text or name tag can go.
- A hand-made map: any arrangement of blocks, such as a hall, a range, a fenced
  plot, walls, a pit, giant block letters, or a statue.
- A new look for a character or object made of boxes: a flat tank on treads,
  a cardboard target, a moustache skin, a flag, a sign post with floating text
  on it.
- A new enemy kind as a variant of an existing one (new numbers and a new look).
- Making dummies stand still, stay put, or appear and disappear on cue.
- Checks the game can make every frame: where the player is; whether they
  jumped or double-jumped; how many blocks they dug or have; which piece they
  built; shots fired; hits; KOs; health; height above the ground; whether they
  stood still; which way the camera faces compared with the body; whether
  they are near the edge of the world.
- New synthesised sound effects.
- A new results/end card with custom lines ("Nations founded: 1").

**Medium**

- **The scripted level system** itself (needed for any tutorial).
- **A dialogue panel and narrator**: speaker name, text revealed letter by
  letter, tap to continue, with the option to pause the world. This existed in
  2D.
- **An NPC that builds** using the same four pieces on a script (for example,
  "Henk raises his wall").
- **An NPC ally that fights**: walks with you, shoots enemies.
- **An enemy that shoots**, or a stationary turret.
- **A door** that opens slowly (blocks removed row by row) and other moving
  set pieces.
- **Detecting shapes the player built**: "enclosed themselves in four walls",
  "built a tower over 15 high".
- **Simple camera moves**: pan to a spot, slow zoom-out, look at a speaker.
- **The "stand a tank up" interaction** (it existed in 2D).
- **A story menu** with chapter select and saved progress.

**Large**

- Spoken dialogue or a music score.
- A sense of a huge world beyond the arena (a real zoom-out over many forts).
  A painted backdrop card, or a 2D map screen, would be a cheaper fake.
- Interiors that feel enclosed (ceilings, lighting), vehicles, physics that is
  not block-based, a persistent world with nations and territory.

---

## 9. The current tutorial draft, checked against the game

The owner has a first draft written with another AI, called **"STAAT VAN
BELEG"**. Its tone is dry and absurdist: tanks take their ridiculous society
completely seriously. The tutorial has six chapters:

1. Waking up in a factory hall.
2. A shooting range with cardboard targets.
3. Your own tiny plot of land; build a wall.
4. A wall-building feud with a neighbour tank called **Henk**.
5. An ancient buried defence system wakes and attacks you both; Henk becomes
   an ally; a final fight against an old horizontal tank.
6. "Peace": you are now a nation; 416 other nations declare war.

A deadpan narrator from the **Ministry of Permanent Defence** comments
throughout and reacts to misbehaviour, in the manner of The Stanley Parable.
The draft assumed a generic shooter. Here it is checked against what HANKY
actually has.

| Draft element | In HANKY today? | How it maps, or what it would take |
| --- | --- | --- |
| Look around, walk, turn, jump | **Yes** | Movement, camera, jump and double jump all exist. |
| Sprinting | **No** | Cut it, or teach the double jump instead (the game's real trick). |
| A huge, nearly empty factory hall | **No** (no interiors) | A hall of grey blocks can be built into a tutorial map (small). It will be roofless or lightly roofed and lit the same as outside. |
| Sign: "NIET ACHTEROM KIJKEN" | **No** signs | Floating text or a sign post (small). "Looked behind" can be detected (small). |
| A slow giant door next to a small open one | **No** doors | Scriptable: blocks removed row by row (medium). Fits the block look well. |
| Shooting range with cardboard targets | **Partly** | The grey practice dummies exist. A cardboard look and a moustache skin are small. |
| Moving targets, a training drone | **Partly** | Dummies wander a little; the **flyer** enemy is essentially a drone. |
| Aiming, different weapons | **Yes** | Crosshair aiming; five guns come from chests. |
| Reloading | **No** | The pea-shooter never runs out. Chest guns run out and you fall back to the pea-shooter. The "an empty gun is a complicated stick" joke fits *running out* rather than reloading. |
| Gather materials, build a wall | **Yes** | Digging is gathering (every block dug is a block in hand); WALL is a ready piece (3×3, 9 blocks). |
| Achievement popup ("Architectuur") | **Partly** | A banner can do it now (small). |
| Henk builds a wall, then a higher one | **No** acting NPCs | An NPC builder on a script (medium). Henk could be an orange or green block. |
| Higher walls, ramps, platforms | **Yes** | WALL, STAIRS (ramp), FLOOR (platform/bridge), BLOCK; stack for height. |
| Henk places a turret | **No** turrets | A turret is new (medium). Alternatives: a flag, a sign, or a ridiculous tower made of the existing pieces. |
| An ancient buried defence system wakes; drones come out of the ground | **Yes, almost exactly** | This is how the waves already work: enemies come up out of the ground in waves. Walkers, hoppers, brutes, flyers and moles can be the "old defence system". |
| Repair damaged structures, build defences, survive waves | **Yes** | Shots chip blocks, brutes leave craters, stuck enemies dig through walls, and you rebuild with pieces between waves. |
| Henk's wall is destroyed | **Yes**, naturally | Enemies dig through walls; it can also be scripted. |
| Henk fights alongside you | **No** | An ally NPC (medium). Alternatively, in online co-op a second player could literally be Henk. |
| Final enemy: an old horizontal tank | **No** | A new enemy kind: a flat box on treads, like a brute but bigger (small for the look and stats, medium if it should shoot). It fits the lore perfectly: an un-stood tank. |
| Flag on the fort | **No** | A box-built flag (small). |
| Zoom out to show 417 nations on the horizon | **No** | The arena is 128 blocks and fogged. Fake it with a card or 2D map screen, or keep the joke in text and sound (large for a real zoom-out). |
| "Oorlogsverklaring ontvangen", faster and faster | **Partly** | Banners and the kill feed can show it, with a new ping sound (small). |
| End card with stats | **Partly** | A results screen exists; custom lines are small. |
| Narrator reacting to the player | **No** narrator yet | Most triggers in the draft's table are detectable (see below). |
| Secret archive: a photo of a tank on treads ("Mijn god. Ze waren naakt.") | **No** | A small room and a box model of a flat tank are small once level scripting exists. It also echoes the 2D canon, where tanks *were* flat. |

### The narrator's reaction table, checked

| Player behaviour | Detectable? |
| --- | --- |
| Does nothing | Yes (no input for N seconds) |
| Shoots a welcome sign | Yes, once signs exist |
| Builds four walls around themselves | Yes, with an enclosure check (medium) |
| Builds a very tall tower | Yes (height of the highest built block) |
| Shoots their own wall to bits | Yes (their shots breaking built blocks) |
| Walks backwards | Yes (input against camera direction) |
| Shoots Henk early | Yes, once Henk exists as a character |
| Keeps missing | Yes (shots fired against hits) |
| Wastes all building material | Yes (blocks in hand reach 0) |
| Tries to leave the map | Yes (pushing against the invisible edge wall) |

### Bigger tensions to resolve

- **The player is nameless in the draft, but the game is called HANKY.** In
  the canon, Hanky *is* the tank that stood up. The draft says nobody knows why
  the first tank stood. In the canon we know: it was Hanky. These can coexist
  (for example, Hanky became a myth that the Ministry has its own official
  version of), but it should be a choice.
- **Tone.** The draft is absurdist satire; the 2D story was deadpan but
  sincere and warm. The draft itself suggests letting a darker, real mystery
  sit under the jokes (why the humans vanished, why old military systems still
  run). That is compatible with the canon's heart if handled the same way:
  understated.
- **The central verb.** The canon's whole point was to stand others up rather
  than destroy them. The draft is about building and defending. Consider
  whether "stand them up" returns (for example, the final old horizontal tank
  is not destroyed but stood up).
- **Visual promises.** Dieselpunk factories, rubble and smoke cannot be shown
  in detail. Write for boxes, flat colour and short text.

---

## 10. How to write so it can be built

The game will need a scripted level format. Write tutorial content as
**steps** in this shape, and keep each step to one idea. Plain YAML-like text
is fine; exactness about *what is checked* matters more than syntax.

```yaml
level: tutorial-1
name: "GEFELICITEERD MET UW BESTAAN"
map: factory-hall            # describe it in blocks: sizes, what stands where
player: { colour: red, start: "inside the hall, facing the big door" }

steps:
  - say: { who: NARRATOR, text: "Gefeliciteerd! U bent een tank." }
  - say: { who: NARRATOR, text: "Mocht u iets anders hebben willen worden, dan had u dat eerder moeten aangeven." }
  - goal: { do: look-around, label: "KIJK OM JE HEEN" }
  - on: { when: looked-behind, say: { who: NARRATOR, text: "Uitstekend. Zelfstandig denken." } }
  - goal: { do: reach, where: "the small side door", label: "NAAR BUITEN" }
  - banner: { title: "PRESTATIE ONTGRENDELD", sub: "ARCHITECTUUR" }
  - spawn: { what: dummy, look: cardboard, where: "range lane 1, 15 blocks out" }
  - goal: { do: ko, what: dummy, count: 1, label: "SCHIET OP HET DOELWIT" }
```

Things the game can check (`goal` / `on`):

| Kind | Examples |
| --- | --- |
| Movement and camera | reach an area · stay still for N s · look around · look behind · jump · double jump · walk backwards · reach a height · press against the world edge |
| Digging and building | dig N blocks · hold N blocks · run out of blocks · pick a piece · build a WALL/FLOOR/STAIRS/BLOCK · build higher than N · enclose yourself (medium) · break your own built blocks |
| Fighting | shoot N times · hit something · miss N times in a row · slam something · KO N dummies/enemies · take damage · drop below N health · get knocked out |
| Waves and world | survive wave N · clear all enemies · open a chest · get a gun · run a gun dry · pick up a heart · dig a shaft to the bedrock · a vent opens |
| Time and story | wait N s · after a line is read · talk to a character (once dialogue exists) |

Things a step can do:

- **say**: a line from a speaker. Keep lines **under about 90 characters**;
  split longer ones.
- **banner**: a big title plus a smaller subtitle.
- **hint**: one short instruction line.
- **text-at**: floating text at a spot (a sign).
- **spawn** or **remove**: a dummy, an enemy kind, a heart, a chest, a
  character.
- **build** for an NPC: a WALL, FLOOR, STAIRS or BLOCK at a place.
- **open-door**: remove a block shape over time.
- **wave**: start a wave, choosing size and kinds.
- **sound**: an existing effect, or describe a new one.
- **camera**: look at something, zoom (medium).
- **end-card**: a title plus lines of numbers.

Writing rules that fit this game:

- **One mechanic per step**, with a goal the game can check. Name the control
  both ways: "Hold **SHOOT** (left mouse button)".
- **HUD text is short and in capitals.** Banner titles should be 1 to 4 words
  and subtitles one short line. Dialogue can be normal case.
- **Phones in portrait** have a narrow screen. A line that does not fit in
  about two lines will be cut or wrapped badly.
- **Players skip text.** Every instruction a player needs must also appear as
  the goal label or hint, not only in a joke.
- **Nothing can be in the way of the controls on a phone**: no long text over
  the bottom half while the player must move.
- **Describe maps in blocks.** "A hall 40 long, 20 wide, walls 10 high, with a
  door 6 wide and 6 high in the far wall, and a 1×2 side door beside it."
- **Describe new characters and things as boxes.** "Henk: an orange upright
  block like the player, with a small grey box on top for a flat cap."
- **Mark anything new.** If a step needs something from section 7, write
  `NEW:` and what it is, so the cost is visible.

---

## 11. Questions to settle with the owner

1. **Language**: should the tutorial and game text be Dutch, English, or both?
2. **Who is the player**: Hanky himself, a nameless new tank, or someone
   generations after Hanky?
3. **How the canon fits**: should the 2D story (Tankus Erectus, Stanky, GOD)
   be the history of this world, be retold, or be set aside?
4. **The heavy beat** in the 2D story: keep it, keep it as rumour, or leave it
   out?
5. **"Stand them up"**: should the old central verb return in 3D?
6. **Solo only?** The tutorial will almost certainly be single-player and
   offline. Should a later co-op chapter let a friend play Henk?
7. **Scope for a first playable version**: which "medium" items in section 8
   are acceptable? The draft as written needs at least the level system,
   dialogue, an NPC builder, an ally, a new final enemy and some set pieces.

---

## 12. Names and places

| Name | Where it comes from | What it is |
| --- | --- | --- |
| HANKY | canon | the tank that stood up; the game's name |
| Tankus Erectus | canon | what Hanky is; the 2D story's final card |
| Stanky | canon | antagonist, later stood up |
| Tready | canon | Hanky's friend in the scrapyard |
| Bolt | canon | camp tank who learned to stand |
| GOD | canon | voice from THE WHITE ABOVE |
| The Scrapyard · The White Above · The Rust Flats · Stanky's Foundry | canon | the four 2D places |
| Henk | new draft | neighbour tank, wall rival, then ally |
| The Narrator / Ministry of Permanent Defence (Ministerie van Permanente Defensie) | new draft | deadpan voice of the tutorial |
| De Grote Opstanding | new draft | the day a tank first stood up |
| De Liggende Orde · Het Bouwcollectief · De Menskundigen | new draft | factions: lie-down traditionalists, wall-builders, human-archaeologists |
| STAAT VAN BELEG | new draft | working title of the tutorial/story |
| Walker · Hopper · Brute · Flyer · Mole | game | the five enemy kinds |
| Scattergun · Riveter · Slugger · Drill Bits · Ricochet | game | the five chest guns |

---

## 13. Screenshots

Taken from the current build. Attach them together with this file.

| File | Shows |
| --- | --- |
| `screens/01-menu.png` | the start screen: name, lobby, ALONE (WAVES / FREE), PLAY, SOUND and GRAPHICS settings |
| `screens/02-world.png` | the world from the ground: the red player block, grey floating slabs, pillars, hills, a dummy |
| `screens/02b-world-above.png` | the same from above: terraced hills and dummies |
| `screens/03-building.png` | built pieces in pale beige: a wall, stairs, stacked blocks |
| `screens/04-shooting.png` | shooting a dummy with the Riveter: crosshair, ammo in the HUD, dummy health bar |
| `screens/05-slam.png` | a slam: a crater in the ground and flying chips |
| `screens/06-enemies.png` | the five enemy kinds lined up: walker, brute, hopper, flyer, mole; wave card at the top |
| `screens/07-vents.png` | the five things that come out of shafts: lava pool, tentacles, portal, hot spring, palm tree |
| `screens/08-skins.png` | players in four colours wearing skins (crown, stripe, checkers, horns; you in shades). The name tags were set to TREADY, BOLT, STANKY and HENK for the picture only. |
| `screens/09-phone.png` | the game on a phone in portrait: health, hotbar at the top, JUMP, SLAM, SHOOT buttons |
