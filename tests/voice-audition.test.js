/* 5.3: real StoryPlay + simulation + Presenter + voice manager, deterministic
   clock and mock audio/DOM/render. No human listening or browser playback. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const S=global.Sim=require('../game/sim.js'), Story=global.Story=require('../game/story.js');
global.Cues=require('../game/cues.js');global.Presenter=require('../game/presenter.js');
global.Rebellion=require('../game/rebellion.js');
const root=path.join(__dirname,'..'), clipLengths={};
let clock=0, w=null, started=[];
const store=new Map(), listeners={};
global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
global.document={hidden:false,getElementById(id){if(!els[id])els[id]={id,hidden:false,textContent:'',innerHTML:'',dataset:{},addEventListener(){}};return els[id];},
 addEventListener(ev,fn){(listeners[ev]||=[]).push(fn);}};
const els={};global.window=global;global.addEventListener=()=>{};global.removeEventListener=()=>{};
global.Render={cam:{yaw:0,pitch:.42,dist:9},pointAt(){},setHint(){},setWorld(){},burst(){},banner(){},shake(){}};
global.Input={unlock(){}};
global.Music={on:true,playing:true,paused:false,time:2,enterStory(){this.playing=false;this.paused=true;}};
global.Sound={on:true,state:'running',unlock(){},decode(b){return Promise.resolve(b);},clip(b){
 const id=Object.keys(clipLengths).find(k=>clipLengths[k]===b.byteLength);
 const handle={stopAt:null,get playing(){return this.stopAt===null&&clock<(this.end-1e-8);},end:clock+(global.Voice.LINES[id]||1),stop(){this.stopAt=clock;}};
 started.push({id,handle,at:clock});return handle;}};
global.fetch=async f=>{const b=fs.readFileSync(path.join(root,f));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
performance.now=()=>clock*1000;
const Voice=global.Voice=require('../game/voice.js');
// Two different clips have same byte length, so encode a test-only marker into their decoded buffers.
const files=Object.keys(Voice.LINES);
global.fetch=async f=>{const id=path.basename(f,'.mp3');const b=fs.readFileSync(path.join(root,f));assert.ok(b.length>100);return {ok:true,arrayBuffer:async()=>({byteLength:5000+files.indexOf(id)})};};
for(const id of files)clipLengths[id]=5000+files.indexOf(id);
require('../game/storyplay.js');
const SP=global.StoryPlay;
const DT=1/60;
const ctx={touchy:false,play(x){w=x;},clearActions(){},menu(){SP.stop();},waves(){},chapter(){}};
const start=(mode,kind,muted=false)=>{
  if(SP.active)SP.stop();started=[];Sound.on=!muted;document.hidden=false;
  Music.playing=true;Music.paused=false;
  Voice.beginTrial(mode,{route:kind,output:'mock',clock:'scripted'});
  SP.start(ctx);
};
function tick(sec,fn){
 for(let i=0;i<Math.round(sec/DT);i++){
  if(fn)fn(i);
  clock+=DT;S.step(w,DT);SP.afterStep(w);SP.frame(DT,w.players[0],0);w.fx.length=0;w.edits.length=0;
 }
}
const capture=()=>{SP.stop();const r=Voice.finishTrial();assert.equal(Voice.mode,'existing');return r;};
const fire=()=>{const h=w.players[0],g=w.players[1],dx=g.x-h.x,dy=g.y+.8-(h.y+S.MUZZLE),dz=g.z-h.z,l=Math.hypot(dx,dy,dz);Object.assign(h.in,{ax:dx/l,ay:dy/l,az:dz/l});h.pf=true;};
function slam(){
 const h=w.players[0],g=w.players[1];
 // Assisted positioning; actual Sim slam and scene swap.
 h.x=g.x;h.z=g.z-1.6;h.y=g.y;h.vx=h.vz=0;Object.assign(h.in,{ax:0,ay:0,az:1});h.ps=true;
}
const ev=(log,type)=>log.events.filter(x=>x.type===type);
const captions=log=>ev(log,'caption-enter').map(e=>[e.id,e.who,e.text,e.atMs]);
const has=(log,type,p)=>log.events.some(x=>x.type===type&&p(x));
function save(log,stem){if(process.env.AUDITION_OUT){fs.mkdirSync(process.env.AUDITION_OUT,{recursive:true});fs.writeFileSync(path.join(process.env.AUDITION_OUT,stem+'.json'),JSON.stringify(log,null,2));}}
(async()=>{
 Voice.preload();for(let i=0;i<10&&Voice.ready.length<6;i++)await new Promise(r=>setImmediate(r));
 assert.equal(Voice.ready.length,6);
 const slow={};
 for(const mode of ['existing','captions']){
  start(mode,'slow');tick(32);slow[mode]=capture();save(slow[mode],'slow-'+mode);
  const c=captions(slow[mode]);assert.deepEqual(c.slice(0,8).map(x=>x[0]),Cues.sequences.I1.concat(Cues.sequences.G1));
  assert.equal(ev(slow[mode],'voice-start').length,mode==='existing'?6:0);
  assert.ok(has(slow[mode],'music-handoff',e=>e.musicAfter.paused===true&&e.musicAfter.playing===false));
  assert.ok(ev(slow[mode],'voice-start').every(e=>e.musicPaused===true));
  assert.equal(ev(slow[mode],'voice-request').filter(e=>e.reason==='missing-take'&&['C01_N02','C01_N04'].includes(e.id)).length,2);
  assert.equal(ev(slow[mode],'voice-end').filter(x=>x.outcome==='natural-handle-end').length,mode==='existing'?6:0);
 }
 assert.deepEqual(captions(slow.existing),captions(slow.captions),'same caption text, labels and schedule in A and B');
 console.log('PASS slow listening route: identical exact caption order/timing, six starts vs zero, all six handles naturally end, music handoff logged');
 for(const mode of ['existing','captions']){
  start(mode,'movement and skip');tick(.35);w.players[0].in.mx=1;tick(.4);w.players[0].in.mx=0;
  assert.ok(SP.debug.talk.line==='C01_N01','moving need not skip');
  SP.debug.press('skipIntro');tick(.25);
  assert.ok(SP.debug.talk.line==='M00_H03'||SP.debug.talk.heard.includes('M00_H03'));
  const r=capture();save(r,'movement-skip-'+mode);
  assert.ok(has(r,'first-movement-or-look',e=>e.introActive));
  assert.ok(has(r,'intro-action',e=>e.reason==='deliberate-skip'&&e.introActive));
  assert.ok(!ev(r,'voice-start').some(e=>e.id==='C01_N03'||e.id==='C01_N05'));
  if(mode==='existing')assert.ok(has(r,'voice-end',e=>e.id==='C01_N01'&&e.outcome==='stop-request'));
 }
 console.log('PASS movement and deliberate skip in both: control remains available, recap appears, no queued old intro voices');
 for(const mode of ['existing','captions']){
  start(mode,'fast first hit');tick(.05);fire();tick(.6);
  assert.ok(w.players[1].hp<S.HP_MAX,'actual shot lands');
  assert.ok(SP.debug.facts.metGary);
  const r=capture();save(r,'fast-hit-'+mode);
  assert.ok(has(r,'intro-action',e=>e.reason==='first-real-hit'&&e.introActive));
  assert.ok(has(r,'caption-enter',e=>e.id==='M00_H03'));
  assert.ok(!ev(r,'voice-start').some(e=>e.id==='C01_N03'));
 }
 console.log('PASS real fast first shot (aim assisted): damage and gameplay fact, shortened intro and caption recap in both conditions');
 for(const mode of ['existing','captions']){
  start(mode,'cage');tick(.5);slam();tick(1.2);slam();tick(7);
  assert.equal(SP.debug.reb.stage,'cage','actual scene swap');
  const r=capture();save(r,'cage-'+mode);
  assert.ok(has(r,'caption-enter',e=>e.id==='RB_N03'&&e.who==='NARRATOR'&&e.text==="There. I've made it simpler."));
  assert.ok(has(r,'voice-request',e=>e.id==='RB_N03'&&e.reason==='missing-take'));
  assert.ok(!has(r,'voice-start',e=>e.id==='RB_N03'));
  assert.ok(has(r,'scene-change',e=>e.stage==='cage'));
 }
 console.log('PASS actual assisted slams into cage: RB_N03 caption is correct and remains unrecorded in both conditions');
 start('existing','mute replay',true);tick(1);fire();tick(.6);let r=capture();save(r,'mute-replay');
 assert.equal(ev(r,'voice-start').length,0);assert.ok(has(r,'intro-action',e=>e.reason==='first-real-hit'));
 console.log('PASS full mute replay: no voice source, fast hit still advances/recaps');
 start('existing','mid-line mute and hidden');tick(.35);Sound.on=false;tick(.1);Sound.on=true;tick(.2);
 document.hidden=true;for(const f of listeners.visibilitychange||[])f();tick(.1);document.hidden=false;for(const f of listeners.visibilitychange||[])f();tick(.1);
 r=capture();save(r,'mute-background');
 assert.ok(has(r,'voice-end',e=>e.id==='C01_N01'&&e.outcome==='stop-request'&&e.reason==='mute'));
 assert.equal(ev(r,'voice-start').filter(e=>e.id==='C01_N01').length,1);
 console.log('PASS muted/hidden intro does not restart stale voice when sound or visibility returns');
})().catch(err=>{console.error(err);process.exitCode=1;});
