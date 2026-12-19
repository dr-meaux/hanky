/* Real Node WebSocket server integration: two independent Net adapters,
   actual lobby, snapshots, packed terrain, shared edits, late entry and
   mode transitions. Explicit test-only IPC assists KO timing (not a human
   game, nor unassisted combat). No production files or protocol changed.
   npm ci && node tests/server-wave62.js
*/
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),net=require('node:net');
const {fork}=require('node:child_process'),{WebSocket}=require('ws');
const S=require('../game/sim.js'),root=path.join(__dirname,'..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,timeout=12000){
  const start=Date.now();
  while(Date.now()-start<timeout){const r=fn();if(r)return r;await sleep(25);}
  throw Error('timed out: '+label);
}
function pickPort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});}
const check=(condition,label)=>{assert(condition,label);console.log('PASS '+label);};
const game=fs.readFileSync(path.join(root,'game/net.js'),'utf8');
function client(url,name){
  const storage=new Map();
  const c=vm.createContext({WebSocket,ArrayBuffer,Uint8Array,performance,URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},location:{protocol:'http:',search:'',hostname:'localhost'}});
  vm.runInContext(game,c,{filename:'net.js'});const N=c.Net;
  let vox=null,latest=null,lobby=null,begin=null,ends=[],worlds=0,ko=[],allModes=[],messages=[],error=null,rawKeys=new Set();
  const edit=edits=>{if(vox)for(const e of edits||[])vox[S.idx(e[0],e[1],e[2])]=e[3];};
  N.on('world',pack=>{vox=S.unpackWorld(pack);worlds++;});
  N.on('begin',m=>{begin=m;latest=null;});
  N.on('lobby',m=>{lobby=m;});
  N.on('s',m=>{latest=S.decode(m.d);edit(latest.edits);allModes.push(latest.mode);
    for(const k of Object.keys(m.d))rawKeys.add(k);
    for(const f of latest.fx)if(f[0]==='ko')ko.push({id:f[1],killer:f[2],time:latest.time});});
  N.on('end',m=>ends.push(m.result||null));
  N.on('fx',m=>edit(m.c));
  N.on('err',m=>messages.push(m.msg));
  N.on('error',m=>error=m);
  N.connect(url,{name,room:'PROBE',color:name==='A'?'red':'blue'});
  return {N,send:m=>N.send(m),get id(){return N.id;},get lobby(){return lobby;},get begin(){return begin;},
    get latest(){return latest;},get vox(){return vox;},get worlds(){return worlds;},get ends(){return ends;},
    get ko(){return ko;},get errors(){return messages;},get rawKeys(){return [...rawKeys];},get error(){return error;},
    get me(){return latest&&latest.players.find(p=>p.id===N.id);},voxel:c=>vox&&vox[S.idx(...c)]};
}
function buildable(c){
  const p=c.me,w={vox:c.vox};const a=S.anchorOf(p,1);
  // Try the same placement rules, then alternative near cells.
  for(const z of [a[2],a[2]+1,a[2]-2])for(const x of [a[0],a[0]-1,a[0]+1])for(const y of [a[1],a[1]+1,a[1]+2])
    if(S.canPlace(w,x,y,z,c.latest.players)&&S.inReach(p,x,y,z,0))return [x,y,z];
  throw Error('no reachable build cell');
}
async function run(){
 const port=await pickPort(),url='ws://127.0.0.1:'+port;
 const child=fork(path.join(root,'server/index.js'),[],{env:{...process.env,PORT:String(port)},execArgv:['--require',path.join(__dirname,'server-wave62-fixture.cjs')],stdio:['ignore','pipe','pipe','ipc']});
 let output='',errors='',a,b;
 child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>errors+=d);
 const assisted=(kind,id)=>child.send({wave62Fixture:true,kind,id});
 try{
  await until(()=>output.includes('HANKY server on'),'actual server listening',6000);
  a=client(url,'A');await until(()=>a.lobby&&a.id,'A lobby');
  b=client(url,'B');await until(()=>a.lobby?.players.length===2&&b.lobby?.players.length===2,'two-client fresh lobby');
  check(a.id!==b.id&&a.lobby.mode==='coop'&&a.lobby.state==='lobby'&&a.lobby.players.find(p=>p.id===a.id).host,'fresh two-client co-op lobby, unique ids and host');
  a.send({t:'start'});await until(()=>a.me&&a.begin.mode==='coop'&&a.latest.players.length===1,'host-only co-op start');
  check(a.latest.wave===0&&a.latest.waveT>0&&a.worlds===1,'host-only run starts before Wave 1, packed world delivered');
  const cell=buildable(a),oldStock=a.me.inv;
  a.send({t:'b',k:0,r:1,x:cell[0],y:cell[1],z:cell[2],c:[cell],s:1});
  await until(()=>a.voxel(cell)===S.BRICK&&a.me.inv===oldStock-1&&a.me.seq>=1,'A builds one real shared cell');
  check(true,'A build accepted by server and inventory decremented');
  console.log('TRACE A build at sim t='+a.latest.time.toFixed(2)+'s, cell='+cell.join(',')+', stock='+oldStock+'→'+a.me.inv);
  b.send({t:'ready',v:true});
  await until(()=>b.me&&b.latest.mode==='coop'&&a.latest.players.length===2&&b.latest.players.length===2,'B joins active run');
  check(b.worlds===1&&b.voxel(cell)===S.BRICK&&a.voxel(cell)===S.BRICK,'late join receives live packed terrain including A build');
  const oldB=b.me.inv;
  check(S.inReach(b.me,...cell,2),'shared A-built cell within B server reach');
  b.send({t:'d',x:cell[0],y:cell[1],z:cell[2],s:1});
  await until(()=>a.voxel(cell)===0&&b.voxel(cell)===0&&b.me.inv===oldB+1&&b.me.seq>=1,'B digs A cell');
  check(true,'B dig replicated back to both clients, B credited stock');
  console.log('TRACE B shared dig at sim t='+b.latest.time.toFixed(2)+'s, cell='+cell.join(',')+', stock='+oldB+'→'+b.me.inv);
  // Record actual Wave 1 after late join; two active heads before spawn.
  await until(()=>a.latest.wave===1&&a.latest.enemies.length===6&&b.latest.wave===1,'normal 6-enemy first wave');
  check(a.latest.mode==='coop'&&a.latest.enemies.every(e=>e.kind==='walker'),'two heads, Wave 1 starts with six Walkers');
  const oldTele=a.me.teleport;
  assisted('oneKO',a.id);
  await until(()=>a.me?.down>0&&b.latest?.players.find(p=>p.id===a.id)?.down>0,'assisted teammate KO visible on both');
  check(!a.latest.over&&b.me.hp>0,'one teammate down does not end run (assisted damage and safe mate)');
  await until(()=>a.me?.hp===100&&a.me.down===0&&a.me.teleport>oldTele,'timer respawn near surviving player',13000);
  const dist=Math.hypot(a.me.x-b.me.x,a.me.z-b.me.z);
  check(dist<6&&!a.latest.over,'teammate respawns next to upright teammate using normal recovery');
  assisted('teamKO');
  await until(()=>a.latest.over&&b.latest.over,'assisted team defeat replicated');
  check(a.latest.players.every(p=>p.down>0)&&b.latest.players.every(p=>p.down>0),'both down: authoritative co-op team defeat');
  await until(()=>a.ends.length===1&&b.ends.length===1&&a.lobby.state==='lobby','result and lobby after defeat',12000);
  check(a.ends[0]?.mode==='coop'&&b.ends[0]?.players.length===2&&JSON.stringify(a.ends[0])===JSON.stringify(b.ends[0]),'same team result for both clients, then lobby; no automatic restart');
  // Re-enter both modes on the very same sockets. Snapshot mode gate and
  // no chapter/voice fields are sent; client presentation needs browsers.
  for(const mode of ['free','vs']){
    a.send({t:'mode',v:mode});await until(()=>a.lobby?.mode===mode&&b.lobby?.mode===mode,'mode '+mode);
    b.send({t:'ready',v:true});await until(()=>a.lobby.players.find(p=>p.id===b.id).ready,'B ready in '+mode);
    const aw=a.worlds,bw=b.worlds;
    a.send({t:'start'});
    await until(()=>a.worlds>aw&&b.worlds>bw&&a.latest?.mode===mode&&b.latest?.mode===mode&&a.latest.players.length===2,'both in '+mode);
    check(a.begin.mode===mode&&b.begin.mode===mode&&a.latest.wave===0&&b.latest.wave===0,'fresh '+mode+' begin with both participants, no inherited Wave');
    const expectedLives=mode==='vs'?S.LIVES_VS:-1;
    check(a.me.lives===expectedLives&&b.me.lives===expectedLives,'correct lives in '+mode);
    await until(()=>a.latest.time>=4.5,'longer than Wave 1 delay in '+mode,9000);
    check(a.latest.wave===0&&b.latest.wave===0&&a.latest.enemies.length===0&&b.latest.enemies.length===0,'no scheduled Waves leak into '+mode);
    check(!a.rawKeys.some(k=>/story|chapter|voice|gary/i.test(k))&&!b.rawKeys.some(k=>/story|chapter|voice|gary/i.test(k)),'no chapter/voice fields in '+mode+' network snapshots');
    a.send({t:'leave'});b.send({t:'leave'});
    await until(()=>a.lobby.state==='lobby'&&b.lobby.state==='lobby','both back in lobby');
  }
  // Start with two ready clients from a fresh co-op lobby, not a late join.
  a.send({t:'mode',v:'coop'});await until(()=>a.lobby.mode==='coop'&&b.lobby.mode==='coop','back to co-op');
  b.send({t:'ready',v:true});await until(()=>a.lobby.players.find(p=>p.id===b.id).ready,'B ready again');
  const aw=a.worlds,bw=b.worlds;a.send({t:'start'});
  await until(()=>a.worlds>aw&&b.worlds>bw&&a.latest?.mode==='coop'&&b.latest?.mode==='coop','fresh two-ready co-op');
  check(a.latest.players.length===2&&b.latest.players.length===2&&a.latest.wave===0&&a.latest.waveT>0,'fresh two-ready co-op start, new arena and Wave 1 countdown');
  check(!a.error&&!b.error&&!errors,'no server/client errors');
  console.log('INFO KO and recovery timing assisted through test-only IPC; no human or browser play.');
 }finally{if(a)a.N.disconnect();if(b)b.N.disconnect();child.kill();if(errors)console.error(errors);}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
