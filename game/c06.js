/* HANKY — STORY. Chapter 06, "THE WAY OUT" (T12).

   Back up the old passage, and the campaign's end
   (docs/story/HANKY-Masterbriefing.md §6 06). The chapter starts from its
   own section, as authored: chapter 05's ground with B open, Gary at his
   anchor in the niche, Hanky next to him with chapter 05's loadout, and a
   notice that what was changed before is not kept. Gary says "I'll head up
   when it's clear." and stays where he is: no escort, no timer. Up the
   stair into the junction, and the last fight comes out of the tunnel to
   the north — two walkers, a hopper and a brute, after the checkpoint.
   Once they are beaten, "You know the way now.": up the ledges, a double
   jump, or a way of his own. The way out counts only when Hanky stands up
   top AND B's passage is clear now AND the exit fight is over AND Gary was
   found — a block put back in B is "CLEAR THE EXIT OPENING", never a
   win. Then "A little later...": the three of them on the high ground by
   the old entrance, every anchor checked before the campaign counts as
   done; Gary back and the campaign complete, once; E1 (the recognition)
   and E2 (the callback); one ending, no new goal, no wave. Like c05.js
   this is the thin layer and no more: no DOM, no WebGL, no timers.

   - Runner  LOAD → TO_EXIT → FIGHT → ASCENT → EPILOGUE → ENDING
   - Stage   the runner's effects on a world: the same code in the browser
             (c06play.js) and the tests

   The ground is chapter 05's (C05.L, C05.build with B open); its floors,
   posts, ledges and stair are old stone that nothing breaks, a brute going
   down included, so the way out stays there (A24). RESET SECTION loads the
   section again, for a way out sealed or dug past saving (A40). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'), require('./shaft.js'), require('./c05.js'));
  else root.C06 = factory(root.Story, root.Shaft, root.C05);
})(typeof self !== 'undefined' ? self : this, function (Story, Shaft, C05) {
'use strict';

const { HANKY, GARY, TREADY, MAT } = C05;
const L = C05.L;

/* ---------------- the chapter ---------------- */

const ORDER = ['LOAD', 'TO_EXIT', 'FIGHT', 'ASCENT', 'EPILOGUE', 'ENDING'];
const PLAYING = ['TO_EXIT', 'FIGHT', 'ASCENT'];
const KINDS = ['walker', 'walker', 'hopper', 'brute'];
const SPAWN_DELAY = 1.5;      /* seconds from the checkpoint to the first of them */
const SPAWN_TRIES = 2;
const STALL = 40;             /* seconds of fight without a kill before "Restart checkpoint if…" */
const UP_HELP = 15;           /* seconds of the way out without getting higher before "Use the ledges…" */
const NOTICE = 10;            /* seconds the reset notice stays on the card */
const LATER = 2.2;            /* seconds of "A little later..." before anyone speaks */

/* what chapter 06 starts from: chapter 05's ending holds */
function freshFacts() {
  return {
    exitPlanKnown: true, oldOpeningKnown: true, olderWorldRevealed: true, godPublic: true, bReached: true,
    shaftReached: true, openingEverConfirmed: true, opened: true, chamberReached: true, garyFound: true,
    garyStatus: 'found',
    c06Started: false, exitReached: false, exitEncounterStarted: false, exitCleared: false, playerExit: false,
    garyReturned: false, campaignComplete: false
  };
}
const freshEnc = () => ({ state: 'IDLE', roster: [], resolved: [], early: [], tries: 0, lost: false, quietT: 0, delay: SPAWN_DELAY });
const freshNow = () => ({ seen: false, open: false, inside: false, deep: false, junction: false, surface: false, nearGary: false, grounded: false, y: null });

/* One sim step, read: chapter 05's reading, and how high Hanky is now */
function observe(S, w, o) {
  const ev = C05.observe(S, w, o);
  const h = S.getPlayer(w, HANKY), now = ev[ev.length - 1];
  now.y = h && !(h.downT > 0) ? h.y : null;
  return ev;
}

/* opt: { touch, runId, features } */
function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C06';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.features = opt.features || {};
  this.facts = freshFacts();
  this.step = 'LOAD';
  this.now = freshNow();
  this.enc = null;
  this.down = false; this.failed = false; this.confirm = null; this.error = '';
  this.saved = null;            /* the last checkpoint: { label, step, facts } */
  this.cpWant = null;           /* a checkpoint to take as soon as Hanky stands */
  this.cpLabel = null;
  this.stepT = 0; this.upT = 0; this.bestY = -Infinity; this.noticeT = 0; this.note = ''; this.noteT = 0;
  this.loads = 0; this.resets = 0;
  this.committed = [];
  this.stale = 0;
  this.started = false;
  this.cued = new Set();        /* exchanges asked for in this run; a retry or a reset keeps them */
  this.t = 0;
}

Runner.prototype = {
  /* the section first: nothing is said or counted until it stands */
  start() {
    if (this.started) return [];
    this.started = true;
    return [{ do: 'load' }];
  },

  cue(out, name) {
    if (this.cued.has(name)) return;
    this.cued.add(name);
    out.push({ do: 'seq', name });
  },

  /* is this still the moment for it? asked when it is wanted and on every
     frame it plays. Nothing optional is said in the fight ('C06_S01'): Gary's
     line goes if the fight starts under it, GOD's waits for the clear. */
  cueOk(name) {
    switch (name) {
      case 'C06_G01': return this.step === 'TO_EXIT';
      case 'C06_D01': return this.step === 'ASCENT' && !this.down;
      case 'E1': case 'E2': return this.step === 'ENDING';
    }
    return true;
  },

  get playing() { return PLAYING.indexOf(this.step) >= 0; },

  batch(events) {
    const out = [];
    for (const e of events) {
      if (e.epoch !== this.epoch) { this.stale++; continue; }
      this.handle(e, out);
    }
    this.settle(out);
    return out;
  },
  dispatch(e) { return this.batch([Object.assign({ epoch: this.epoch }, e)]); },

  handle(e, out) {
    const f = this.facts, E = this.enc;
    switch (e.type) {
      case 'now':
        this.now = { seen: true, open: !!e.open, inside: !!e.inside, deep: !!e.deep, junction: !!e.junction, surface: !!e.surface,
                     nearGary: !!e.nearGary, grounded: !!e.grounded, y: e.y == null ? null : e.y };
        return;
      case 'ko':
        if (this.down || !this.playing) return;
        this.down = true;
        this.failed = true;
        this.confirm = null;
        if (E && (E.state === 'ACTIVE' || E.state === 'SPAWNING')) E.state = 'FAILED';
        out.push({ do: 'holdDown' });
        return;
      case 'resolved':
        if (!E) return;
        if (E.state === 'SPAWNING') { E.early.push(e.id); return; }
        if (E.state !== 'ACTIVE' || E.roster.indexOf(e.id) < 0 || E.resolved.indexOf(e.id) >= 0) return;
        E.resolved.push(e.id);
        E.quietT = 0;
        return;
      case 'lost':
        if (E && E.state === 'ACTIVE' && E.roster.indexOf(e.id) >= 0 && E.resolved.indexOf(e.id) < 0) E.lost = true;
        return;
      case 'spawned':
        this.spawned(e.ids || [], out);
        return;
      case 'checkpoint':                     /* the session's answer to { do: 'checkpoint' } */
        if (e.ok) this.saved = { label: this.cpLabel, step: this.step, facts: JSON.parse(JSON.stringify(f)) };
        else if (this.cpLabel === 'fight') this.error = 'M01_H17';   /* no checkpoint, no fight */
        this.cpLabel = null;
        return;
      case 'loaded':                         /* the session's answer to { do: 'load' } */
        if (this.step !== 'LOAD') return;
        if (!e.ok) { this.error = 'M01_H17'; return; }
        this.error = '';
        this.loads++;
        this.facts = freshFacts();
        this.facts.c06Started = true;
        this.now = freshNow();
        this.enc = null; this.saved = null; this.cpWant = null; this.cpLabel = null;
        this.go('TO_EXIT', out);
        return;
      case 'epilogue':                       /* the session's answer to { do: 'epilogue' } */
        if (this.step !== 'EPILOGUE') return;
        if (!e.ok) { this.error = 'M01_H17'; return; }
        this.error = '';
        if (!f.campaignComplete) {
          f.garyReturned = true;
          f.garyStatus = 'returned';
          f.campaignComplete = true;
          this.committed.push('CAMPAIGN');
          out.push({ do: 'complete' });
        }
        this.go('ENDING', out);
        return;
      case 'talked':                         /* the presenter is done with an exchange: how */
        if (e.name === 'E1' && e.how === 'end' && this.step === 'ENDING') this.cue(out, 'E2');
        return;
      case 'build':
        if (e.ok) return;
        if (e.reason === 'material') this.say('M01_H05');
        else if (e.reason === 'obstructed') this.say('M01_H06');
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
    }
  },
  say(id) { this.note = id; this.noteT = 3.5; },

  command(cmd, out) {
    switch (cmd) {
      case 'restart':
        if (this.saved && !this.confirm && !this.failed && this.playing) this.confirm = 'restart';
        return;
      case 'reset':
        if (!this.confirm && !this.failed && this.playing) this.confirm = 'reset';
        return;
      case 'back':
        this.confirm = null;
        return;
      case 'yes':
        if (this.confirm === 'restart') { this.confirm = null; out.push({ do: 'restore' }); }
        else if (this.confirm === 'reset') this.reload(out);
        return;
      case 'retry':
        if (this.failed) out.push({ do: 'restore' });
        return;
      case 'again':                          /* "This scene could not load": try it again */
        if (!this.error) return;
        this.error = '';
        if (this.step === 'LOAD') out.push({ do: 'load' });
        else if (this.step === 'EPILOGUE') out.push({ do: 'epilogue' });
        else if (this.step === 'FIGHT') {
          if (this.saved && this.saved.label === 'fight') this.enc = freshEnc();
          else this.cpWant = 'fight';
        }
        return;
    }
  },

  /* RESET SECTION: the section as authored again, as a new attempt; what
     happened since does not count */
  reload(out) {
    this.confirm = null;
    this.resets++;
    this.attemptId++;
    this.epoch++;
    this.down = false; this.failed = false; this.error = '';
    this.committed.push(this.step);
    this.step = 'LOAD';
    this.stepT = 0;
    out.push({ do: 'load' });
  },

  go(step, out) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0;
    const f = this.facts;
    switch (step) {
      case 'TO_EXIT':
        this.cue(out, 'C06_G01');            /* "I'll head up when it's clear." */
        this.cpWant = 'start';
        this.noticeT = NOTICE;               /* what was changed before is not kept */
        return;
      case 'FIGHT':
        f.exitReached = true;
        this.noticeT = 0;
        this.enc = freshEnc();
        this.cpWant = 'fight';               /* before anything spawns */
        return;
      case 'ASCENT':
        this.cue(out, 'C06_D01');            /* "You know the way now." */
        this.cpWant = 'ascent';
        this.upT = 0;
        this.bestY = this.now.y == null ? -Infinity : this.now.y;
        return;
      case 'EPILOGUE':
        f.playerExit = true;
        this.cpWant = null;
        out.push({ do: 'hush' }, { do: 'later' }, { do: 'epilogue' });
        return;
    }
  },

  spawned(ids, out) {
    const E = this.enc;
    if (!E || E.state !== 'SPAWNING') { if (ids.length) out.push({ do: 'despawn', ids }); return; }
    const want = KINDS.length;
    if (ids.length !== want || new Set(ids).size !== want) {
      /* a partial spawn is cleared away and tried again, never half-counted */
      if (ids.length) out.push({ do: 'despawn', ids });
      if (++E.tries < SPAWN_TRIES) out.push({ do: 'spawn', kinds: KINDS });
      else { E.state = 'FAILED'; this.error = 'M01_H17'; }
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    E.quietT = 0;
    this.facts.exitEncounterStarted = true;
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0) E.resolved.push(id);
    E.early = [];
  },

  /* After the whole batch, everything that is already true, in order: a
     knockout and the last kill in one step is a retry, never a win; up top
     with B blocked, or before the fight is over, is not the way out (A25,
     A37). */
  settle(out) {
    const f = this.facts, n = this.now;
    for (let guard = 0; guard < 8; guard++) {
      const was = this.step;
      if (this.step === 'TO_EXIT' && n.junction && !this.down) this.go('FIGHT', out);
      if (this.step === 'FIGHT' && !this.down) {
        const E = this.enc;
        if (E.state === 'ACTIVE' && E.roster.length === KINDS.length && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
          E.state = 'CLEARED';
          f.exitCleared = true;
          this.go('ASCENT', out);
        }
      }
      /* the way out: up top now AND B clear now AND the exit fight over AND
         Gary found */
      if (this.playing && !this.down && n.surface && n.open && f.exitCleared && f.garyFound) this.go('EPILOGUE', out);
      if (this.step === was) break;
    }
    if (this.cpWant && n.grounded && !this.down && this.playing) {
      this.cpLabel = this.cpWant;
      this.cpWant = null;
      out.push({ do: 'checkpoint' });
    }
  },

  /* The session put the last checkpoint back: a new attempt and epoch, the
     facts and the step as they were when it was taken, and its fight (if
     it was taken before one) to come again. */
  restored() {
    this.attemptId++;
    this.epoch++;
    this.down = false; this.failed = false; this.confirm = null; this.error = '';
    this.now = freshNow();
    this.cpWant = null; this.cpLabel = null;
    this.enc = null;
    if (this.saved) {
      this.facts = JSON.parse(JSON.stringify(this.saved.facts));
      this.step = this.saved.step;
      if (this.step === 'FIGHT') this.enc = freshEnc();
    }
    this.stepT = 0; this.upT = 0; this.bestY = -Infinity;
    return [];
  },

  tick(dt) {
    const out = [], E = this.enc, n = this.now;
    this.t += dt;
    this.stepT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    if (this.noticeT > 0) this.noticeT -= dt;
    if (this.step === 'FIGHT' && E && !this.failed && !this.error) {
      /* the fight starts only once its own checkpoint holds */
      if (E.state === 'IDLE' && this.saved && this.saved.label === 'fight' && !this.confirm) {
        E.delay -= dt;
        if (E.delay <= 0) { E.state = 'SPAWNING'; out.push({ do: 'spawn', kinds: KINDS }); }
      }
      if (E.state === 'ACTIVE') E.quietT += dt;
    }
    /* the way up: getting a block higher than ever is progress; anything
       else, for long enough, gets the hint */
    if (this.step === 'ASCENT' && !this.down && n.seen && n.y != null) {
      if (n.y > this.bestY + 0.9) { this.bestY = n.y; this.upT = 0; }
      else this.upT += dt;
    }
    /* "A little later...": a beat, then the recognition */
    if (this.step === 'ENDING' && this.stepT >= LATER) this.cue(out, 'E1');
    return out;
  },

  /* one goal, one hint, the buttons that work, a question if one is open,
     and what to mark in the world */
  view() {
    const n = this.now, E = this.enc;
    const v = { obj: '', hint: '', notice: '', left: 0, buttons: [], modal: null, mark: '' };
    switch (this.step) {
      case 'TO_EXIT':
        v.obj = 'C06_H01'; v.mark = 'stair';
        if (this.noticeT > 0) v.notice = Story.EXTRA.C06_RESET;
        break;
      case 'FIGHT':
        v.obj = 'C06_H02';
        v.left = E && E.state === 'ACTIVE' ? E.roster.length - E.resolved.length : KINDS.length;
        if (E && (E.lost || E.quietT > STALL)) v.hint = 'M01_H13';
        break;
      case 'ASCENT':
        /* B blocked now: that first, and what is in the way marked */
        if (n.seen && !n.open) { v.obj = 'C06_H08'; v.mark = 'blockers'; }
        else { v.obj = 'C06_H03'; v.mark = 'exit'; if (this.upT >= UP_HELP) v.hint = 'C06_H04'; }
        break;
    }
    if (this.noteT > 0 && this.note) v.hint = this.note;
    if (this.playing && !this.failed) {
      if (this.saved) v.buttons.push({ id: 'restart', cue: 'M00_H09' });
      v.buttons.push({ id: 'reset', label: Story.EXTRA.C06_RESET_BTN });
      v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    }
    if (this.confirm === 'restart')
      v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.confirm === 'reset')
      v.modal = { note: Story.EXTRA.C06_RESET_ASK, buttons: [{ id: 'yes', label: Story.EXTRA.C06_RESET_BTN, primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.failed)
      v.modal = { title: 'M00_H11', buttons: [{ id: 'retry', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    else if (this.error)
      v.modal = { text: this.error, buttons: [{ id: 'again', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    return v;
  }
};

/* what the session hands the presenter for an exchange the runner asked for */
function talk(run, f) {
  return { guard: () => run.cueOk(f.name) };
}

/* ---------------- the world side ---------------- */

const { roomAt, place, face, actor, garySpot, spawnAt, snapshot, restoreSnap } = C05;
const over = (b, p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.z >= b.z0 && p.z < b.z1 + 1;

/* the authored blocks back in, B open, and nothing left over from before */
function author(S, w) {
  w.vox.set(C05.voxels(S, { open: true }));
  w.dirty.fill(1);
  w.bdmg.clear(); w.edits.length = 0;
  w.enemies = []; w.bullets = []; w.items = []; w.fx.length = 0; if (w.log) w.log.length = 0;
}

/* The section: B open as authored, Gary at his anchor, Hanky next to him
   with chapter 05's loadout — full health, its blocks, the pea-shooter —
   and nobody else. True when all of it stands. */
function load(S, w) {
  author(S, w);
  S.removePlayer(w, TREADY);
  let h = S.getPlayer(w, HANKY);
  if (!h) h = S.addPlayer(w, { id: HANKY, name: 'HANKY', color: 'red', home: { x: L.c06.x, z: L.c06.z } });
  place(h, L.c06.x, L.c06.stand, L.c06.z, Math.PI / 2);
  h.inv = L.stock; h.gun = ''; h.ammo = 0; h.hp = S.HP_MAX;
  h.downT = 0; h.protT = S.PROTECT; h.stun = 0; h.grab = 0; h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
  S.removePlayer(w, GARY);
  const s = garySpot(S, w);
  if (!s) return false;
  const g = actor(S, w, GARY);
  place(g, s.x, s.y, s.z);
  face(g, h); face(h, g);
  return roomAt(S, w, h.x, h.y, h.z) && Shaft.openNow(S, w, L);
}

/* "A little later...": the three of them on the high ground north of the
   old entrance, a quiet world with B open as authored. Every anchor is
   checked before anything counts; `fault` puts a block where Gary should
   stand, so a test can see a failed load being retried (A26). */
function stageEpilogue(S, w, fault) {
  author(S, w);
  const A = L.epi, h = S.getPlayer(w, HANKY), g = actor(S, w, GARY), t = actor(S, w, TREADY);
  if (fault) S.setVoxel(w, Math.floor(A.gary.x), A.gary.stand, Math.floor(A.gary.z), MAT.PILLAR, true);
  place(h, A.hanky.x, A.hanky.stand, A.hanky.z);
  place(g, A.gary.x, A.gary.stand, A.gary.z);
  place(t, A.tready.x, A.tready.stand, A.tready.z);
  h.downT = 0; h.hp = S.HP_MAX; h.protT = Infinity; h.stun = 0; h.grab = 0;
  face(h, g); face(g, h); face(t, h);
  return [[h, A.hanky], [g, A.gary], [t, A.tready]].every(([p, a]) =>
    !!p && p.x === a.x && p.z === a.z && roomAt(S, w, a.x, a.stand, a.z) && !over(L.foot, p));
}

/* The runner's effects, carried out on a world: the same code for the
   tests and for the browser. What is shown or said is the session's:
   hooks.say(cue), seq(name), hush(), held(), restored(), moved() (the
   world was put back or loaded under the camera), later(), complete(). */
function Stage(S, w, run, hooks) {
  this.S = S; this.w = w; this.run = run; this.hooks = hooks || {};
  this.snap = null;
  this.faults = { load: 0, epilogue: 0, spawn: 0 };     /* tests: how many of each to fail */
}
Stage.prototype = {
  get hanky() { return this.S.getPlayer(this.w, HANKY); },
  get gary() { return this.S.getPlayer(this.w, GARY); },
  get tready() { return this.S.getPlayer(this.w, TREADY); },
  hook(name, a) { if (this.hooks[name]) this.hooks[name](a); },

  step() {
    this.apply(this.run.batch(observe(this.S, this.w, { epoch: this.run.epoch })));
  },

  apply(effects) {
    const S = this.S, w = this.w, run = this.run;
    for (const f of effects) {
      const h = this.hanky;
      switch (f.do) {
        case 'say': this.hook('say', f.cue); break;
        case 'seq': this.hook('seq', f.name); break;
        case 'hush': this.hook('hush'); break;
        case 'holdDown': if (h) h.downT = Infinity; this.hook('held'); break;
        case 'checkpoint': {
          let ok = false;
          try { this.snap = snapshot(S, w); ok = this.snap.vox.length === w.vox.length; } catch (e) { this.snap = null; }
          this.apply(run.dispatch({ type: 'checkpoint', ok }));
          break;
        }
        case 'restore':
          if (this.snap) restoreSnap(S, w, this.snap);
          else if (h) { h.downT = 0; h.hp = S.HP_MAX; h.protT = S.PROTECT; w.enemies = []; }   /* nothing to go back to: up where he is */
          this.apply(run.restored());
          this.hook('restored');
          break;
        case 'load': {
          let ok = load(S, w);
          if (this.faults.load > 0) { this.faults.load--; ok = false; }
          this.snap = null;
          this.hook('moved');
          this.apply(run.dispatch({ type: 'loaded', ok }));
          break;
        }
        case 'spawn': {
          const short = this.faults.spawn > 0 && this.faults.spawn--;      /* tests: only one of them comes */
          const ids = spawnAt(S, w, L.spawns.c06, short ? f.kinds.slice(0, 1) : f.kinds);
          this.apply(run.dispatch({ type: 'spawned', ids }));
          break;
        }
        case 'despawn': w.enemies = w.enemies.filter(e => f.ids.indexOf(e.id) < 0); break;
        case 'later': this.hook('later'); break;
        case 'epilogue': {
          const fault = this.faults.epilogue > 0;
          if (fault) this.faults.epilogue--;
          const ok = stageEpilogue(S, w, fault);
          this.snap = null;
          this.hook('moved');
          this.apply(run.dispatch({ type: 'epilogue', ok }));
          break;
        }
        case 'complete': this.hook('complete'); break;
      }
    }
  }
};

return { L, HANKY, GARY, TREADY, MAT, KINDS, ORDER, PLAYING, UP_HELP, STALL, NOTICE, LATER,
         observe, Runner, talk, author, load, stageEpilogue, Stage };
});
