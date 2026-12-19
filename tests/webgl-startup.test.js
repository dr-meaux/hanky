/* Exercise actual main/render startup failure wiring with a minimal DOM.
   Browser rendering and browser reload are separate manual/suite checks. */
'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'),path=require('node:path');
for(const kind of ['null-context','startup-exception']){
  const nodes=new Map();
  const classList={add(){},remove(){},toggle(){}};
  function el(id){if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:'',classList});return nodes.get(id);}
  el('gl').getContext=()=>{if(kind==='startup-exception')throw Error('GPU blocked');return null;};
  let reloads=0, raf=0, attaches=0;
  const sandbox={console:{warn(){}},performance,matchMedia:()=>({matches:false}),devicePixelRatio:1,
    document:{getElementById:el,body:{classList},hidden:false},location:{search:'',reload(){reloads++;}},
    navigator:{},Input:{unlock(){},attach(){attaches++;}},StoryPlay:{active:false},Net:{on(){return this;}},
    Sound:{},HankyPerf:{},requestAnimationFrame(){raf++;}};
  sandbox.window=sandbox;sandbox.self=sandbox;
  const c=vm.createContext(sandbox);
  for(const name of ['sim','mesh','render','main'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../game/'+name+'.js'),'utf8'),c,{filename:name+'.js'});
  assert.equal(c.HANKY.phase,'busy');
  assert.equal(el('scrBusy').hidden,false);assert.equal(el('scrName').hidden,true);
  assert.equal(el('busyTitle').textContent,'NO 3D');assert.match(el('busyMsg').textContent,/WebGL.*retry/i);
  assert.equal(el('bBusyBack').hidden,false);assert.equal(el('bBusyBack').textContent,'RETRY 3D');
  el('bBusyBack').onclick();assert.equal(reloads,1);assert.equal(raf,0);assert.equal(attaches,0);
  console.log('PASS '+kind+' produces NO 3D and retry reload without starting the animation loop');
}
