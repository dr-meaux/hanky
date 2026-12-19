/* Bundle structure + actual C05Play in a minimal DOM/Render stub. No WebGL,
   actual audio, hardware or visual measurements are claimed. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const chars=filename=>fs.readFileSync(filename,'utf8');
const parts=html=>[...html.matchAll(/<script data-part="([^"]+)">\n([\s\S]*?)\n<\/script>/g)];
const revised=parts(chars(process.argv[2]||'HANKY-4.3.html')),base=parts(chars(process.argv[3]||'HANKY-4.2.html'));
assert.equal(revised.length,base.length);for(const p of revised)new vm.Script(p[2],{filename:p[1]});
assert.deepEqual(revised.filter(p=>p[2]!==base.find(q=>q[1]===p[1])[2]).map(p=>p[1]),['game/cues.js','game/c05.js','game/c05play.js']);
console.log('PASS '+revised.length+' bundled game scripts parse; only the 3 intended script parts differ from 4.2');
const els=new Map(),storage=new Map(),marks=[],listeners=[],visited=[];
const element=id=>{if(!els.has(id))els.set(id,{dataset:{},hidden:true,innerHTML:'',textContent:'',addEventListener:(...args)=>listeners.push([id,...args])});return els.get(id);};
const io={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const context=vm.createContext({console,window:null,self:null, document:{getElementById:element,addEventListener(){},hidden:false},addEventListener(){},
  Render:{cam:{},setHint(){},banner(){},shake(){},setWorld(){},pop(...args){marks.push(args);}},
  Input:{unlock(){}},Sound:{on:false},HankyLocal:{store:io,read:()=>{throw Error('audio not available in silent fixture');}}});
context.window=context.self=context;
for(const name of ['game/sim.js','game/cues.js','game/story.js','game/presenter.js','game/c03.js','game/c04.js','game/shaft.js','game/c05.js','game/c05play.js','game/c06.js']){
 const p=revised.find(p=>p[1]===name);assert(p,name);vm.runInContext(p[2],context,{filename:name});
}
const {Sim:S,C05,C05Play:P,Cues,Story,C04}=context,L=C05.L;
assert.equal(C04.L.stubs.length,4);assert.equal(Cues.cues.C05_S01.delay,1250);
let w;
const start=()=>P.start({touchy:false,play(v){w=v;},menu(){visited.push('menu');},chapter(id){visited.push(id);}});
const d=()=>P.debug, card=()=>element('story').innerHTML;
const tick=(n=1)=>{for(let i=0;i<n;i++){S.step(w,S.TICK);P.afterStep(w);P.frame(S.TICK);w.fx.length=0;w.edits.length=0;}};
const until=(pred,limit=600)=>{for(let i=0;i<limit&&!pred();i++)tick();assert(pred(),'condition timed out');};
const put=(x,y,z)=>{let h=S.getPlayer(w,C05.HANKY);C05.place(h,x,y,z);};
const kill=()=>w.enemies.slice().forEach(e=>S.killEnemy(w,e,C05.HANKY));
const prepare=()=>{
 start(); assert.match(card(),/OPEN THE OLD ENTRANCE/);P.debug.press('controls');assert.match(card(),/class="keys"/);
 put(64.5,49,73.5);tick(10);assert(S.dig(w,S.getPlayer(w,C05.HANKY),64,L.capY,73,{}));
 until(()=>d().step==='DESCEND'&&d().checkpoint==='opened');put(64.5,31,92.5);until(()=>d().enc?.state==='ACTIVE');
 assert.match(card(),/CLEAR THE AREA/);assert.match(card(),/4 LEFT/);put(51.5,31,98.5);tick(10);assert.equal(d().gary,undefined);
 assert.equal(d().step,'FIGHT');P.note('build',{ok:false,reason:'material'});kill();until(()=>d().step==='DONE');
 assert.equal(d().facts.garyFound,true);assert.equal(d().gary.x,53.5);
 assert.doesNotMatch(card(),/class="(?:obj|left|hint|keys|say)"/);assert.match(card(),/SKIP DIALOGUE/);
 assert.equal(element('stModal').hidden,true);
};
const recap='Gary found the other end of the passage. Clear the way back.';
prepare();tick(55);assert.doesNotMatch(card(),/Hello again/);
until(()=>d().talk.line==='C05_G01',60);assert.match(card(),/<b>GARY<\/b> Hello again\./);
assert.equal(element('stModal').hidden,true);
until(()=>d().result,3600);assert.equal(element('stmText').textContent,recap);
assert.match(element('stmTitle').textContent,/GARY FOUND/);
assert.match(element('stmBtns').innerHTML,/CONTINUE STORY/);
assert.deepEqual(JSON.parse(io.getItem(Story.PROGRESS_KEY)).completedChapterIds,['C05']);
assert.deepEqual(JSON.parse(io.getItem(Story.PROGRESS_KEY)).receipts,[]);
console.log('PASS actual bundled C05Play + real sim, silent/stubbed DOM: clear fight UI, 1.25s quiet beat, caption, return goal and save without any C01 receipt');
P.debug.press('next');assert.deepEqual(visited,['C06']);P.stop();assert.equal(P.active,false);assert.equal(element('story').hidden,true);
prepare();P.debug.press('skipTalk');assert(!d().talk.heard.includes('C05_G01'));until(()=>d().result,180);assert.equal(element('stmText').textContent,recap);
console.log('PASS skip during silence reaches same result without false greeting delivery; C06 handoff and session stop work');
console.log('NOTE Renderer, DOM, storage and sound are stubs. Setup uses teleports and staged kills. This is not a browser or player trial.');
