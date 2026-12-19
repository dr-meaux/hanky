/* Exact embedded-script probes (Node VM, no DOM/render/audio). Run:
   node standalone-probe.cjs /path/to/HANKY-silent.html /path/to/1.2-silent/hanky
   The uploaded game is never rewritten. Main's switch initializer is evaluated
   verbatim with only its named module dependencies present. This is not a browser run. */
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto'), assert = require('assert/strict');
const html = fs.readFileSync(process.argv[2], 'utf8'), source = process.argv[3];
const parts = new Map([...html.matchAll(/<script data-part="([^"]+)">([\s\S]*?)<\/script>/g)].map(m=>[m[1],m[2]]));
const boot = html.match(/<script>(\/\* Local copies[\s\S]*?)<\/script>/)[1];
const main = parts.get('game/main.js');
const flags = main.slice(main.indexOf('const STORY_ON'), main.indexOf('let storyChapter'));
function env(search) {
  const x = vm.createContext({location:{search},atob,Uint8Array,Blob,URL});
  x.window=x; x.self=x;
  vm.runInContext(boot,x);
  for (const n of ['sim','cues','story','presenter','rebellion','c02','c03','c04','shaft','c05','c06','finale']) 
    vm.runInContext(parts.get('game/'+n+'.js'),x);
  vm.runInContext(flags,x);
  return x;
}
function test(label,fn) {try {console.log('PASS '+label,fn()??'')}catch(e){console.error('FAIL '+label,e.message);process.exitCode=1;}}
const base=env(''), off=env('?rebellion=off'), forced=env('?rebellion=on'), hidden=env('?story=0'), flyers=env('?chapter=c04&flyers=on');
function twoHits(x) {
 const r=new x.Story.Runner({rebellion:!!x.Story.FEATURES.rebellion});
 let effects=r.start();
 for(let i=0;i<2;i++) effects=effects.concat(r.batch([{type:'hit',kind:'slam',real:30,epoch:r.epoch}]));
 effects=effects.concat(r.batch([{type:'talked',name:'RB_N02',epoch:r.epoch}]));
 for(let i=0;i<120;i++)effects=effects.concat(r.tick(1/60,{}));
 return {stage:r.reb.stage,detour:r.detour,seq:effects.filter(f=>f.do==='seq').map(f=>f.name),swaps:effects.filter(f=>f.do==='stage').map(f=>f.stage)};
}
test('A44 live plain URL flags',()=>{assert.equal(base.Story.FEATURES.rebellion,true);assert(Object.entries(base.Cues.defaults).filter(([k])=>k!=='rebellion').every(([,v])=>v===false));return JSON.stringify(base.Story.FEATURES)});
test('A44 explicit all optional off',()=>{assert(Object.entries(off.Story.FEATURES).filter(([k])=>k!=='story').every(([,v])=>!v));return JSON.stringify(off.Story.FEATURES)});
test('A44 OFF runner: repeated confirmed slam events cannot schedule rebel scene',()=>{const r=twoHits(off);assert.equal(r.stage,'none');assert.equal(r.swaps.length,0);assert(!r.seq.some(s=>s.startsWith('RB_')));return JSON.stringify(r)});
test('A44 ordinary defaults: same events schedule cage',()=>{const r=twoHits(base);assert(r.swaps.includes('cage'));return JSON.stringify(r)});
test('A44 forced-on and flyers query controls vs story hidden',()=>{assert.equal(vm.runInContext('FORCE_CHAPTER',forced),'C01');assert.equal(flyers.Story.FEATURES.flyers,true);assert.equal(vm.runInContext('STORY_ON',hidden),false);return 'force C01 / flyers true / STORY hidden'});
test('A44 gate rejects all optional cue IDs (presenter)',()=>{let n=0;for(const [id,c] of Object.entries(off.Cues.cues))if(c.gate){const p=new off.Presenter.Presenter({cues:off.Cues,features:off.Story.FEATURES,dwell:off.Story.dwell});assert.equal(p.play(id),false,id);n++}return n+' gated cues rejected'});
test('A33 local wrapper persists progress within document only',()=>{const p=new base.Story.Progress(base.HankyLocal.store);assert(p.complete('C01'));assert(new base.Story.Progress(base.HankyLocal.store).done('C01'));const clean=env('');assert(!new clean.Story.Progress(clean.HankyLocal.store).done('C01'));return 'C01 readable in same wrapper; fresh bootstrap loses it'});
test('A33 corrupt wrapper record and unrelated mode preference',()=>{const s=base.HankyLocal.store;s.setItem('bb.solo','free');s.setItem(base.Story.PROGRESS_KEY,'{bad');const p=new base.Story.Progress(s);assert(!p.done('C01'));p.complete('C01');assert.equal(s.getItem('bb.solo'),'free');return 'no throw; preference preserved in same document'});
(async()=>{
 for(const f of fs.readdirSync(path.join(source,'audio/voice')).map(x=>'audio/voice/'+x).concat('audio/music/i-think-therefore-i-tank.mp3')){
  const a=await base.HankyLocal.read(f), b=Buffer.from(await a.arrayBuffer()), s=fs.readFileSync(path.join(source,f));test('embedded asset '+f,()=>{assert(a.ok&&b.equals(s));return crypto.createHash('sha256').update(b).digest('hex')})
 }
 const missing=await base.HankyLocal.read('audio/voice/NOT_THERE.mp3');test('A45 absent local audio returns not ok (not playback)',()=>assert.equal(missing.ok,false));
})().catch(e=>{console.error(e);process.exitCode=1;});
