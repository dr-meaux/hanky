/* HANKY BMAD 6.2: repeatable, paired simulation probe; not a playtest.
   Real world generation, build/dig, scheduler, enemies, weapons and damage.
   Trial positions/aim are assisted, enemy defeats use real shots; paired runs share seed and
   input until the first predeclared threat cue. No player preference inferred.
   node tests/probe-wave62.js > wave62-runs.json
*/
'use strict';
const S=require('../game/sim.js'), Story=require('../game/story.js');
const seeds=[1,2,3,4,5,6];
const routes=['fresh','handoff','coop'];
const round=x=>Math.round(x*100)/100;
function rng(seed){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
function body(w,id,name){return S.addPlayer(w,{id,name,color:id===1?'red':'blue'});}
function position(p,x,y,z){Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,onGround:true});}
function edit(w,p){
  const a=S.anchorOf(p,1), cells=S.plan(w,1,...a,1,w.players);
  const rejected=S.build(w,p,1,...a,1,cells,w.players,{});
  return cells.filter(c=>!rejected.some(r=>r.join()===c.join()));
}
function active(w){return w.enemies.filter(e=>!e.hidden&&!e.dead);}
function counts(list){return Object.fromEntries([...new Set(list.map(e=>e.kind))].sort().map(k=>[k,list.filter(e=>e.kind===k).length]));}
function make(route,seed){
  let w,h,wall,dug=null;
  if(route==='handoff'){
    w=Story.buildC01(S);h=body(w,1,'HANKY');const g=body(w,2,'GARY');
    position(h,64.5,40,67.5);position(g,61.5,40,66.5);
    h.inv=Story.C01.stock;
    dug=[64,39,68];if(!S.dig(w,h,...dug,{}))throw Error('dig rejected');
    wall=edit(w,h);if(wall.length!==9)throw Error('wall rejected');
    // Assisted positioning at the side of the player's wall gives a clear
    // firing lane. The original C01 roster is actually fought with shots.
    position(h,66.5,40,66.5);
    S.removePlayer(w,2); // READY: Gary leaves the practice arena.
    const roster=Story.C01.spawns.map(([x,z])=>({kind:'walker',x,z}));
    Story.spawnRoster(S,w,roster);
    for(let i=0;i<60*45 && active(w).length && h.downT===0;i++){
      const target=active(w).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y,a.z-h.z)-Math.hypot(b.x-h.x,b.y-h.y,b.z-h.z))[0];
      const dx=target.x-h.x,dy=target.y+target.h/2-h.y-S.MUZZLE,dz=target.z-h.z,d=Math.hypot(dx,dy,dz)||1;
      h.in.ax=dx/d;h.in.ay=dy/d;h.in.az=dz/d;h.in.fire=true;
      w.fx.length=0;w.edits.length=0;S.step(w,S.TICK);
    }
    h.in.fire=false;
    if(active(w).length||h.downT>0||w.kills!==4)throw Error('trial script did not clear seed '+seed);
    const survived=wall.filter(c=>S.voxAt(w,...c)===S.BRICK);
    if(!survived.length)throw Error('no surviving wall in seed '+seed);
    const digState=S.voxAt(w,...dug);
    const after=body(w,2,'GARY');position(after,61.5,40,66.5);after.protT=Infinity; // result scene
    const stock=h.inv;
    Story.handOff(S,w,2,1);
    if(w.players.length!==1||w.log!==null||h.inv!==stock||S.voxAt(w,...dug)!==digState||!survived.every(c=>S.voxAt(w,...c)===S.BRICK))throw Error('handoff lost data');
    wall=survived;
    // Sim step removes dead enemies and starts the ordinary clear/rest.
    w.fx.length=0;w.edits.length=0;
  }else{
    w=S.createWorld({mode:'coop',seed});h=body(w,1,'A');
    if(route==='coop')body(w,2,'B');
    // No repositioning for the fresh/coop routes. One legal build attempt by A.
    wall=edit(w,h);
  }
  const start={phase:route==='handoff'?'C01 clear → normal Wave 2':'new normal Wave 1',
    wave:w.wave,timer:w.waveT,heads:w.players.length,stock:w.players.map(p=>p.inv),health:w.players.map(p=>p.hp),
    score:w.score,kills:w.kills,trialSeconds:route==='handoff'?round(w.time):null,chests:w.chests.length,sleepingMoles:w.enemies.filter(e=>e.hidden).length,
    wallCells:wall.length,dugCell:!!dug,gary:w.players.some(p=>p.name==='GARY'),storyLog:w.log!==null,
    position:w.players.map(p=>[round(p.x),round(p.y),round(p.z)])};
  return {w,h,wall,dug,start};
}
function run(route,seed,tactic){
  const original=Math.random;Math.random=rng(seed);
  try{
    const {w,h,wall,dug,start}=make(route,seed);
    let wave2At=null, change=null, firstThreat=null, firstHit=null, firstKO=null, lastHit={}, chest=null, clear2=false, rest2=null;
    const waves=[], clears=[], koEvents=[];let initialWaveAt=null;
    const begin=w.time;
    for(let i=0;i<60*60;i++){
      const dt=w.time-begin, foes=active(w);
      for(const p of w.players){
        p.in.mx=p.in.mz=0;p.in.fire=foes.length>0&&!(p.downT>0);
        const t=foes.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)-Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z))[0];
        if(!t)continue;
        const dx=t.x-p.x,dy=t.y+t.h/2-p.y-S.MUZZLE,dz=t.z-p.z,d=Math.hypot(dx,dy,dz)||1;
        const threat=d<=12&&(t.kind==='hopper'||dz/d<0.5);
        if(threat&&!firstThreat)firstThreat={t:round(dt),kind:t.kind,reason:t.kind==='hopper'?'near jumping enemy':'enemy outside +z firing lane',actor:p.id};
        // Both policies fire +z until the same observed threat. Adaptation is
        // a specified script, not a spontaneous human plan change.
        if(tactic==='adapt'&&firstThreat){
          if(!change)change={...firstThreat,action:'track nearest threat; retreat inside 3 blocks'};
          p.in.ax=dx/d;p.in.ay=dy/d;p.in.az=dz/d;
          if(d<3){const ground=Math.hypot(dx,dz)||1;p.in.mx=-dx/ground;p.in.mz=-dz/ground;}
        }else{p.in.ax=0;p.in.ay=0;p.in.az=1;}
      }
      w.fx.length=0;w.edits.length=0; S.step(w,S.TICK);
      const t=round(w.time-begin);
      for(const f of w.fx){
        if(f[0]==='wave'){
          if(initialWaveAt===null)initialWaveAt=t;if(f[1]===2)wave2At=t;
          waves.push({n:f[1],t,roster:counts(active(w)),chests:w.chests.length,sleepingMoles:w.enemies.filter(e=>e.hidden).length,wallCells:wall.filter(c=>S.voxAt(w,...c)===S.BRICK).length});
        }
        if(f[0]==='clear'){
          clears.push({n:f[1],t,chests:w.chests.length,sleepingMoles:w.enemies.filter(e=>e.hidden).length});if(f[1]===1)rest2=t;if(f[1]===2)clear2=true;
        }
        if(f[0]==='hit'&&f[6]>0){
          lastHit[f[1]]={by:f[5],damage:f[6],t};
          if(!firstHit)firstHit={actor:f[1],...lastHit[f[1]]};
        }
        if(f[0]==='ko'){
          const victim=S.getPlayer(w,f[1]);
          const near=active(w).filter(e=>Math.hypot(e.x-victim.x,e.z-victim.z)<2.5).map(e=>e.kind);
          // Sim's KO wire event contains the credited killer, not an enemy id.
          // Preserve attribution limits. A nearby enemy is evidence, not proof.
          const k={actor:f[1],t,creditedPlayer:f[2]||null,lastHit:lastHit[f[1]]||null,nearbyEnemyKinds:near,
            cause:f[2]?'credited player':'uncredited (enemy/environment not uniquely encoded)'};
          if(!firstKO)firstKO=k;koEvents.push(k);
        }
        if(f[0]==='chest'&&!chest)chest={actor:f[4],t,item:S.itemName(f[5])};
      }
      if(w.over||clear2||(wave2At!==null&&t-wave2At>=35))break;
    }
    return {route,seed,tactic,start,initialWaveAt,wave2At,rest2,waves,clears,firstThreat,firstChange:change,firstHit,firstKO,koEvents,chest,
      outcome:w.over?'team KO':clear2?'wave 2 cleared':'timeout',duration:round(w.time-begin),kills:w.kills,score:w.score,
      hp:w.players.map(p=>p.hp),wallRemaining:wall.filter(c=>S.voxAt(w,...c)===S.BRICK).length,
      dugStillOpen:dug?S.voxAt(w,...dug)===0:null,voluntaryRetry:'not observed; script stops'};
  }finally{Math.random=original;}
}
const results=[];
for(const route of routes)for(const seed of seeds)for(const tactic of ['fixed','adapt'])results.push(run(route,seed,tactic));
for(let i=0;i<results.length;i+=2){
  const a=results[i],b=results[i+1];
  if(JSON.stringify(a.start)!==JSON.stringify(b.start)||JSON.stringify(a.firstThreat)!==JSON.stringify(b.firstThreat))
    throw Error('pair diverged before adaptation '+a.route+'/'+a.seed);
  if(a.waves[0]?.n!==b.waves[0]?.n||JSON.stringify(a.waves[0]?.roster)!==JSON.stringify(b.waves[0]?.roster))
    throw Error('initial spawn differs '+a.route+'/'+a.seed);
  const w2=r=>r.waves.find(w=>w.n===2);
  if(!w2(a)||!w2(b)||JSON.stringify(w2(a).roster)!==JSON.stringify(w2(b).roster))
    throw Error('Wave 2 roster differs or not reached '+a.route+'/'+a.seed);
}
console.log(JSON.stringify({version:1,seeds,results},null,2));
