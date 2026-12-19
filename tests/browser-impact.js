/* Story 2.1: matched first consequence frames. Requires a running HANKY
   server, Playwright and Chromium. Tests use real fire/slam inputs from
   controlled positions; these are not independent player observations.
   BASE_URL=http://localhost:8081/ HANKY_URL=http://localhost:8082/
   OUT=... CHROMIUM=/usr/bin/chromium node tests/browser-impact.js */
'use strict';
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs'), path = require('path'), assert = require('assert');
const out = process.env.OUT || path.join(require('os').tmpdir(), 'hanky-impact');
fs.mkdirSync(out, { recursive: true });
const variants = [
  ...(process.env.BASE_URL ? [['before', process.env.BASE_URL]] : []),
  ['after', process.env.HANKY_URL || 'http://localhost:8080/']
];
const profiles = [
  ['desktop-muted', false, false, 'no-preference'],
  ['phone-muted', true, false, 'reduce'],
  ['desktop-audible', false, true, 'no-preference'],
  ['phone-audible', true, true, 'no-preference']
];
const cases = ['body-shot', 'earth-shot', 'empty-slam', 'launch-slam', 'knockout', 'protected-shot'];
const rows = [];
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.env.CHROMIUM ? ['--no-zygote', '--in-process-gpu'] : [])], ignoreDefaultArgs: ['--mute-audio']
  });
  try {
    for (const [variant, url] of variants) for (const [profile, phone, audible, reducedMotion] of profiles) {
      const ctx = await browser.newContext({
        ...(phone ? devices['iPhone 13'] : { viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 }),
        reducedMotion, serviceWorkers: 'block'
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.addInitScript(({audible}) => {
        localStorage.setItem('bb.quality', 'low');
        const raf = window.requestAnimationFrame.bind(window);
        let parked;
        window.requestAnimationFrame = cb => window.__frozen ? (parked = cb, 0) : raf(cb);
        window.__resume = () => { window.__frozen = false; if (parked) { const cb = parked; parked = null; raf(cb); } };
      }, {audible});
      await page.goto(url + '?rebellion=off');
      await page.waitForFunction(() => window.HANKY && HANKY.phase === 'name');
      if (await page.evaluate(() => Sound.on) !== audible) await page.click('#bSound');
      if (await page.evaluate(() => Music.on)) await page.click('#bMusic');
      await page.addStyleTag({ content: '#story {visibility:hidden!important}' });
      await page.evaluate(() => {
        // Narrator silent in both sound conditions; real combat audio remains.
        Voice.line = () => {}; Voice.sync = () => {};
        const trace = window.__probe = { events: [], effects: [], result: null, test: null, started: 0 };
        const st = Sim.step;
        Sim.step = (w, dt) => {
          const n = w.fx.length;
          st(w, dt);
          if (trace.test) trace.events.push(...w.fx.slice(n).map(e => ({ tick: w.time, e: e.slice() })));
        };
        for (const name of ['burst','ring','marker','contact','clearContact','shake']) {
          if (!Render[name]) continue;
          const orig = Render[name];
          Render[name] = (...a) => { if (trace.test) trace.effects.push({ name, a: name === 'contact' ? [a[0]?.id, a[1]] : a }); return orig(...a); };
        }
        let strokes = 0;
        const stroke = CanvasRenderingContext2D.prototype.stroke;
        CanvasRenderingContext2D.prototype.stroke = function (...args) {
          if (this.canvas.id === 'hud' && this.strokeStyle === '#ffffff' && this.lineWidth === 2.5) strokes++;
          return stroke.apply(this, args);
        };
        const frame = Render.frame;
        Render.frame = (v, o) => {
          strokes = 0;
          const t = performance.now();
          frame(v, o);
          window.__drawnContact = strokes;
          if (!trace.test || trace.result) return;
          const keys = trace.events.map(x => x.e[0]);
          const wanted = trace.test === 'earth-shot' ? keys.includes('chip') || keys.includes('break') :
            trace.test.endsWith('slam') ? keys.includes('slam') :
            trace.test === 'knockout' ? keys.includes('ko') : keys.includes('hit');
          if (!wanted) return;
          const w = HANKY.world, g = w.players.find(p => p.id === 2);
          const terrain = w.vox.reduce((n, m) => n + (m !== 0), 0);
          trace.result = {
            eventTick: trace.events.find(x => x.e[0] === (trace.test.endsWith('slam') ? 'slam' : trace.test === 'knockout' ? 'ko' : trace.test === 'earth-shot' ? (keys.includes('chip') ? 'chip' : 'break') : 'hit')).tick,
            renderedAtTick: w.time, inputToFrameMs: performance.now() - trace.started,
            renderMs: performance.now() - t, hp: g.hp, vy: g.vy, stun: g.stun, down: g.downT,
            craterCells: trace.terrain - terrain, damagedBlocks: w.bdmg.size, shakiness: Render.shaking,
            strokes, events: trace.events.slice(), effects: trace.effects.slice(), stats: {...Render.stats}
          };
          window.__frozen = true;
        };
      });
      for (const scenario of cases) {
        await page.click('#bSoloStory');
        await page.click('#bSolo');
        await page.waitForFunction(() => HANKY.phase === 'play' && HANKY.story);
        await page.evaluate(scenario => {
          const w = HANKY.world, h = w.players[0], g = w.players[1];
          if (scenario === 'launch-slam') { h.x = g.x; h.y = g.y; h.z = g.z - 1.8; h.vx = h.vy = h.vz = 0; }
          if (scenario === 'knockout') g.hp = 10;
          if (scenario === 'protected-shot') g.protT = Infinity;
          if (scenario === 'earth-shot') Render.pointAt(h, h.x, h.y - 0.6, h.z + 4);
          else Render.pointAt(h, g.x, g.y + 0.8, g.z);
          // Match the random sequence of the existing effects at the contact.
          let seed = 1337; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        }, scenario);
        await page.waitForTimeout(350);
        await page.evaluate(scenario => {
          const trace = window.__probe;
          Object.assign(trace, { test: scenario, events: [], effects: [], result: null, started: performance.now(),
            terrain: HANKY.world.vox.reduce((n,m) => n + (m !== 0),0) });
        }, scenario);
        const slam = scenario.endsWith('slam');
        if (phone) await page.tap(slam ? '#bAct2' : '#bAct1');
        else await page.keyboard.press(slam ? 'r' : 'f');
        await page.waitForFunction(() => window.__probe.result, null, {timeout: 10000});
        const r = await page.evaluate(() => window.__probe.result);
        const file = variant + '-' + profile + '-' + scenario + '.png';
        await page.screenshot({path: path.join(out, file)});
        rows.push({variant, profile, scenario, file, ...r});
        fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify(rows, null, 2));
        console.log(variant,profile,scenario,'hp',r.hp,'vy',r.vy,'crater',r.craterCells,'cue',r.strokes,'fx',r.events.map(x=>x.e[0]).join('/'));
        assert.equal(r.strokes, variant === 'after' && ['body-shot','launch-slam'].includes(scenario) ? 1 : 0, 'contact cue visibility');
        assert.equal(r.hp, scenario === 'body-shot' ? 90 : scenario === 'launch-slam' ? 70 : scenario === 'knockout' ? 0 : 100);
        if (scenario === 'launch-slam') assert(r.stun > 0 && r.vy > 0);
        if (slam) assert(r.craterCells > 0);
        if (scenario === 'earth-shot') assert(r.damagedBlocks > 0 || r.craterCells > 0);
        if (reducedMotion === 'reduce') assert.equal(r.shakiness,0);
        await page.evaluate(() => { window.__probe.test = null; window.__resume(); });
        if (variant === 'after' && scenario === 'body-shot') {
          await page.waitForFunction(() => window.__drawnContact === 0, null, {timeout:3000});
          console.log('PASS contact cue retires after a single hit');
        }
        if (scenario === 'launch-slam') {
          // A lost partner is a recovery fixture, not evidence that the
          // ordinary slam necessarily sends him beyond the recovery radius.
          await page.evaluate(() => {
            const g = HANKY.world.players[1]; g.x += 12; g.vx = g.vy = g.vz = 0;
            document.getElementById('story').style.setProperty('visibility','visible','important');
          });
          await page.locator('#story [data-id="reset"]').click();
          await page.waitForFunction(() => HANKY.world.players[1].hp === 100 && HANKY.world.players[1].x === Story.C01.gary.x);
          await page.evaluate(() => document.getElementById('story').style.removeProperty('visibility'));
          console.log('PASS reset lost Gary through existing recovery button');
        }
        await page.click('#quit');
        await page.waitForFunction(() => HANKY.phase === 'name');
      }
      assert.equal(errors.length, 0, errors.join('\n'));
      await ctx.close();
    }
    if (variants.length === 2) for (const a of rows.filter(r=>r.variant==='after')) {
      const b = rows.find(r=>r.variant==='before'&&r.profile===a.profile&&r.scenario===a.scenario);
      // A real press may be consumed one fixed tick later, so coordinates
      // and the precise flight vector can vary. Compare consequence classes,
      // damage and effects budgets, not the sub-frame position or timing.
      const semantic = r => r.events.map(({e}) => e[0] === 'hit' ? [e[0], e[1], e[5], e[6]] :
        e[0] === 'ko' ? e.slice(0,3) : e[0] === 'kb' ? [e[0],e[1],e[3], Math.round(Math.hypot(e[2],e[4]))] : [e[0]]);
      assert.deepEqual(semantic(a), semantic(b), 'same authoritative consequences');
      assert.equal(a.craterCells,b.craterCells);
      const budget = r => r.effects.filter(x=>x.name==='burst').map(x=>x.a[4]);
      assert.deepEqual(budget(a),budget(b), 'same burst particle counts');
      for (const type of ['ring','shake','marker']) assert.equal(a.effects.filter(x=>x.name===type).length,b.effects.filter(x=>x.name===type).length, 'same '+type);
      assert.deepEqual(a.effects.filter(x=>x.name==='marker').map(x=>x.a),b.effects.filter(x=>x.name==='marker').map(x=>x.a));
    }
    console.log('PASS matched frames / unchanged effect counts; actual player/device observation pending');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
