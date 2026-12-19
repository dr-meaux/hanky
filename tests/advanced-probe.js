/* Story 2.3 deterministic simulation probe. Setup is a fixture at advanced
   preparation; thereafter only physical player input vectors/fire/slam and
   legal build API are used. Not a human or browser playtest. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js'), R = require('../game/rebellion.js');
const seedRandom = seed => () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const round = x => Math.round(x * 100) / 100;
function probe(tactic, seed) {
  const orig = Math.random; Math.random = seedRandom(seed);
  try {
    const w = Story.buildC01(S), h = S.addPlayer(w, { id: 1, name: 'HANKY', color: 'red' });
    const start = R.STAGES.adv.hanky;
    R.load(S, w, 'adv', { hanky: h, gary: null }, false);
    const r = new Story.Runner({ rebellion: true }); r.reb.stage = 'adv';
    const roster = r.roster;
    let blocks = 0;
    if (tactic === 'fort') {
      const a = S.anchorOf(h, 1), claim = S.plan(w, 3, ...a, 1, w.players);
      S.build(w, h, 3, ...a, 1, claim, w.players, {}); blocks = 45 - h.inv;
      for (let i=0;i<36;i++) { h.in.mz = i < 32 ? 1 : 0; S.step(w, S.TICK); }
      h.in.mz=0;
    }
    const ids = Story.spawnRoster(S,w,roster), spawn = w.enemies.map(e => ({ id:e.id,kind:e.kind,x:e.x,y:e.y,z:e.z,heading:round(Math.atan2(e.x-start.x,e.z-start.z)*180/Math.PI) }));
    const t0 = w.time, hits = [], kills = [], distance = (e) => Math.hypot(e.x-h.x,e.z-h.z);
    const initial = {x:h.x,y:h.y,z:h.z,inv:h.inv};
    let oldHP=h.hp;
    for (let frame=0; frame<60*90 && h.hp>0 && w.enemies.length; frame++) {
      const foes = w.enemies.filter(e=>!e.dead).sort((a,b)=>distance(a)-distance(b));
      const target = foes.find(e=>{ const dx=e.x-h.x,dy=e.y+e.h/2-h.y-S.MUZZLE,dz=e.z-h.z,l=Math.hypot(dx,dy,dz); return !S.raycast(w,h.x,h.y+S.MUZZLE,h.z,dx/l,dy/l,dz/l,Math.max(0,l-e.hw)); }) || foes[0];
      if(target && tactic!=='idle') {
        const l=Math.hypot(target.x-h.x,target.y+target.h/2-h.y-S.MUZZLE,target.z-h.z), lead=Math.min(.55,l/S.BULLET_SPEED);
        const a=[target.x+target.vx*lead-h.x,target.y+target.h/2+target.vy*lead-h.y-S.MUZZLE,target.z+target.vz*lead-h.z]; const d=Math.hypot(...a)||1;
        [h.in.ax,h.in.ay,h.in.az]=a.map(v=>v/d); h.in.fire=true;
        if(distance(target)<2.4 && Math.abs(h.y-target.y)<1.8 && h.slamCd<=0)h.ps=true;
        if(tactic==='mobile') {
          let best=-Infinity, dir=[0,0];
          for(let i=0;i<16;i++) { const dx=Math.cos(i*Math.PI/8),dz=Math.sin(i*Math.PI/8),x=h.x+dx*4,z=h.z+dz*4,y=Story.groundAt(S,w,x,z); if(x<49||x>79||z<62||z>90||Math.abs(y-h.y)>2)continue;
            const score=Math.min(...foes.map(e=>Math.hypot(x-e.x,z-e.z))) - .03*Math.hypot(x-64.5,z-77);
            if(score>best){best=score;dir=[dx,dz];}
          }
          if(distance(foes[0])<13 || h.x<49||h.x>79||h.z<62||h.z>90) [h.in.mx,h.in.mz]=dir; else h.in.mx=h.in.mz=0;
          if(h.onGround && h.stun<=0 && Math.hypot(...dir)>0 && distance(foes[0])<1.6)h.pj=true;
        }
      }
      S.step(w,S.TICK);
      for(const e of w.fx)if(e[0]==='ek')kills.push({t:round(w.time-t0),id:e[1],kind:S.EKINDS[e[2]]});
      if(h.hp<oldHP){const hit=w.fx.find(x=>x[0]==='hit'&&x[1]===h.id&&x[6]>0),dmg=hit?hit[6]:Math.round(oldHP-h.hp),e=foes.find(v=>S.ENEMY[v.kind].dmg===dmg)||foes[0], kb=w.fx.find(x=>x[0]==='kb'&&x[1]===h.id);hits.push({t:round(w.time-t0),hp:h.hp,dmg,kind:e&&e.kind,heading:kb?round(Math.atan2(-kb[2],-kb[4])*180/Math.PI):e&&round(Math.atan2(e.x-h.x,e.z-h.z)*180/Math.PI),direction:kb?'knockback inverse':'nearest matching enemy'});}
      oldHP=h.hp; w.fx.length=w.log.length=w.edits.length=0;
    }
    return {seed,tactic,blocks,initial,spawn,roster:ids.length,firstDamage:hits[0]||null,death:h.hp<=0?hits[hits.length-1]:null,hp:h.hp,kills:kills.length,left:w.enemies.length,elapsed:round(w.time-t0),hits,killsLog:kills};
  } finally { Math.random=orig; }
}
const result=[];
for(const tactic of ['idle','fort','mobile'])for(const seed of [1,2,3,4,5])result.push(probe(tactic,seed));
process.stdout.write(JSON.stringify(result,null,2)+'\n');
