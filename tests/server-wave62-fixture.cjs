/* Test-only preload for server-wave62.js. Not loaded by npm start.
   Seed randomness and assist KO timing through explicit parent IPC only.
   All network routing, real damage, sim recovery, over/result and lobby
   transition are still processed by the unchanged production server.
   No test or admin commands enter the WebSocket protocol. */
'use strict';
const S=require('../game/sim.js');
let n=6202;
Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
let commands=[];
process.on('message',m=>{if(m&&m.wave62Fixture===true)commands.push(m);});
const step=S.step;
S.step=(w,dt)=>{
  if(commands.length&&w.mode==='coop'&&w.players.length===2){
    const c=commands.shift();
    if(c.kind==='oneKO'){
      const victim=S.getPlayer(w,c.id), mate=w.players.find(p=>p.id!==c.id);
      if(!victim||!mate)throw Error('fixture needs two players');
      // Keep the surviving teammate safe during the six-second recovery.
      // No manipulation of downT, spy, roster, result or scheduler.
      mate.protT=12;victim.protT=0;
      S.hurt(w,victim,victim.hp+1,0,victim.x,victim.y,victim.z,'fixture');
    }else if(c.kind==='teamKO'){
      for(const p of w.players){p.protT=0;S.hurt(w,p,p.hp+1,0,p.x,p.y,p.z,'fixture');}
    }else throw Error('unknown fixture command');
  }
  return step(w,dt);
};
