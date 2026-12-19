/* C01 yard, fixed alignments from the December comparison. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

function yard(offset = 0) {
  const w = Story.buildC01(S);
  const h = S.addPlayer(w, { id: 1, name: 'HANKY', color: 'red' });
  Object.assign(h, { x: 64.5 + offset, y: 37, z: 55.5, inv: 30 });
  const r = new Story.Runner();
  r.start();
  const effects = [];
  function tick() {
    S.step(w, S.TICK);
    const o = Story.observe(S, w, { hanky: 1, gary: 2, epoch: r.epoch });
    effects.push(...r.batch(o.ev));
    w.edits.length = w.fx.length = 0;
  }
  tick();
  function walk(before) {
    h.in.mz = 1;
    const heights = new Set([Math.round(h.y)]);
    for (let i = 0; i < 120 && h.z < 61.2; i++) {
      if (before) before(i);
      tick();
      if (h.onGround) heights.add(Math.round(h.y));
    }
    return [...heights].join(',');
  }
  return { w, h, r, effects, tick, walk };
}

{
  const { w } = yard();
  ok([62,63,64,65,66].map(x => S.MAT[S.voxAt(w, x, 38, 58)].id).join() === 'soil,dirt,dirt,dirt,soil',
    'only three contrasting lip cells between intact shoulders');
}
for (const width of [1, 3]) {
  const results = [];
  for (const dx of [0, 0.1, 0.2, 0.4, 0.8]) {
    const { w, h, r, walk } = yard(dx);
    for (const x of width === 1 ? [64] : [63,64,65]) S.dig(w, h, x, 38, 58);
    const heights = walk();
    results.push(h.z >= 61 && heights === '37,38,39,40' && r.facts.reachedClearing &&
      r.facts.digCollected && !r.facts.jumpSeen && h.inv === 30 + width);
  }
  ok(results.filter(Boolean).length === (width === 1 ? 2 : 5), width + ' wide, walks to clearing: ' + results.join());
}
{
  const { h, walk } = yard();
  walk();
  ok(h.z < 58, 'no pre-cut shortcut');
}
for (const twice of [false, true]) {
  const { h, r, walk } = yard(0.4);
  walk(i => { if (i === 8 || (twice && i === 22)) h.pj = true; });
  ok(r.facts.reachedClearing && r.facts.jumpSeen && r.facts.doubleJumpSeen === twice && !r.facts.digCollected,
    'jump' + (twice ? ' twice' : '') + ' without digging still leaves DIG to learn');
}
{
  const { w, h, r, walk } = yard();
  h.z = 53.5;
  const cells = S.plan(w, 3, 64, 37, 55, 1, w.players);
  S.build(w, h, 3, 64, 37, 55, 1, cells, w.players);
  walk();
  ok(h.z >= 61 && r.facts.reachedClearing && !r.facts.jumpSeen && !r.facts.digCollected, 'walk up built STAIRS');
}
