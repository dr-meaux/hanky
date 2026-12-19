/* BMAD 6.1: actual C01 browser session + real simulation, with DOM/view/audio
   stand-ins. Assisted finish: skip practice or deliver staged hit events,
   then resolve real spawned enemies. No claim of browser layout or human play. 
   CONTROL=1 prints the old decision screen without candidate assertions. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, 'game', name + '.js'), 'utf8');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const noop = () => {};
const CONTROL = process.env.CONTROL === '1';

function fixture({touchy = false, denied = false, storage = new Map(), next = true} = {}) {
  const events = {}, els = {};
  const doc = {hidden: false, activeElement: null, addEventListener: noop};
  function el(id) {
    return els[id] ||= {
      id, hidden: true, dataset: {}, attributes: {}, textContent: '', innerHTML: '',
      addEventListener(type, cb) { (events[id + ':' + type] ||= []).push(cb); },
      setAttribute(k,v) { this.attributes[k] = v; },
      removeAttribute(k) { delete this.attributes[k]; },
      focus() { doc.activeElement = this; },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
  }
  doc.getElementById = el;
  let world, carried, chap, menu = 0, count = 0;
  const c = vm.createContext({console, URLSearchParams, location:{search:''}, document: doc, addEventListener(type, cb) {(events['window:' + type] ||= []).push(cb);},
    localStorage: {getItem: k => {if (denied) throw Error('denied'); return storage.get(k) || null;},
      setItem: (k,v) => {if (denied) throw Error('denied'); storage.set(k,v);}},
    Render: {cam: {yaw:0, pitch:0, dist:9}, pointAt:noop, setHint:noop, burst:noop, banner:noop, setWorld:noop},
    Input: {unlock:noop}, Sound: {on:false}, Voice: {auditCaption:noop, preload:noop, reset:noop, length:()=>0, line:noop, sync:noop}
  });
  c.window = c; c.self = c;
  const html = process.env.HANKY_SINGLE_FILE && fs.readFileSync(process.env.HANKY_SINGLE_FILE,'utf8');
  if (html) c.HankyLocal = {store:c.localStorage, read:noop};
  for (const name of ['sim','cues','story','presenter','rebellion','storyplay','c02','c02play']) {
    const code = html ? html.match(new RegExp('<script data-part="game/' + name + '\\.js">\\n([\\s\\S]*?)\\n</script>'))[1] : source(name);
    vm.runInContext(code, c, {filename:name+'.js'});
  }
  if (!next) c.Story.INSTALLED.splice(c.Story.INSTALLED.indexOf('C02'),1);
  const s = c.Sim, p = c.StoryPlay;
  const ctx = {touchy, play:w=>world=w, clearActions:noop, slot:()=>0,
    menu:()=>{menu++; p.stop();},
    chapter:id=>{chap=id; count++; p.stop(); c.C02Play.start(ctx);},
    waves:w=>{carried=w; count++;}
  };
  p.start(ctx);
  function frame(secs=1/60) { for (let i=0; i<Math.ceil(secs*60);i++) p.frame(1/60,world.players[0],0); }
  function step() {s.step(world,s.TICK); p.afterStep(world); world.fx.length=0; world.edits.length=0;}
  function press(id) {p.debug.press(id);}
  function slam() {world.log.push(['hit',2,1,'slam',30]); p.afterStep(world);}
  function fire(type,id) {
    const b = {tagName:'BUTTON',dataset:{id},closest:()=>b};
    const e = {target:b, currentTarget:el('stModal'), key:'', preventDefault:noop, stopPropagation:noop};
    for (const f of events['stModal:'+type] || []) f(e);
  }
  function enter() {for (const f of events['window:keydown']||[]) f({key:'Enter',target:{tagName:'DIV'},stopImmediatePropagation:noop,preventDefault:noop});}
  function finish({advanced=false, build=false}={}) {
    if (advanced) {
      // Logged confirmed slam events are an assisted way through the existing
      // puzzle runner; the real browser session builds each requested stage.
      slam(); slam(); frame(25);
      for (const stage of ['cage','wall','gap']) {
        if(p.debug.reb.stage !== stage) throw Error('expected ' + stage + ', got ' + p.debug.reb.stage);
        slam(); frame(25);
      }
    } else {press('skip'); press('yes');}
    if (p.debug.step!=='PREPARE') throw Error('not in preparation: '+p.debug.step);
    if(build) {
      // Assisted positioning; legal dig and nine-cell wall via the real
      // sim methods (no direct voxel assignment or simulated button claim).
      const h=world.players[0];
      h.x=64.5; h.y=40; h.z=67.5; h.vx=h.vy=h.vz=0;
      if (!s.dig(world,h,64,39,68,{})) throw Error('fixture dig rejected');
      const anchor=s.anchorOf(h,1), claim=s.plan(world,1,...anchor,1,world.players);
      if (claim.length!==9 || s.build(world,h,1,...anchor,1,claim,world.players,{}).length) throw Error('fixture wall rejected');
      h.z=66.5;
    }
    press('ready'); press('now'); frame(0.1);
    if (p.debug.step!=='WAVE_1') throw Error('not in wave: ' + p.debug.step);
    const roster=world.enemies.length;
    for(const enemy of world.enemies) s.hurtEnemy(world,enemy,999,1,enemy.x,enemy.y,enemy.z);
    step(); frame(20);
    if(!p.debug.result) throw Error('result not shown: '+p.debug.step);
    return roster;
  }
  return {c,s,p,ctx,el,doc,storage,finish,press,fire,frame,enter,get world(){return world;},
    get carried(){return carried;},get chapter(){return chap;},get count(){return count;},get menu(){return menu;}};
}
function snapshot(f) {return f.el('stmTitle').textContent+' | '+f.el('stmText').textContent+' | '+f.el('stmBtns').innerHTML;}

if (CONTROL) {
  for (const build of [false,true]) {const f=fixture();f.finish({build}); console.log('CONTROL '+(build?'edited':'empty')+': '+snapshot(f));}
  process.exit(0);
}

for(const advanced of [false,true]) {
  const f=fixture({touchy:advanced});
  ok(f.finish({advanced,build:true})===(advanced?9:4), (advanced?'advanced':'ordinary')+' roster resolves to result');
  const screen=snapshot(f);
  ok(screen.includes('Wave 2') && screen.includes('Keep this arena') && screen.includes('Chapter 2') && screen.includes('Terrain changes are not carried over'), 'truthful choice text in '+(advanced?'advanced':'ordinary')+' result');
  ok(!screen.includes('class="pri"') && !screen.includes('<i>ENTER</i>') && screen.includes('MAIN MENU'), 'neutral destinations and menu exit');
  ok(f.el('stModal').attributes.role==='dialog' && f.doc.activeElement===f.el('stModal'), 'result focuses the dialog, not a destination');
  f.enter();
  ok(f.p.active && f.count===0, 'unfocused Enter does not make a choice');
  const w=f.world, h=w.players[0], score=w.score, stock=h.inv;
  f.fire('pointerdown','waves');
  ok(f.p.active && f.count===0, 'pointer down alone does not commit');
  f.fire('click','waves'); f.fire('click','waves');
  ok(f.carried===w && f.count===1 && !f.p.active && w.players.length===1 && w.players[0]===h && w.log===null && w.mode==='coop', 'one handoff, same world, no Gary or story log');
  ok(f.s.voxAt(w,63,40,68)===f.s.BRICK && f.s.voxAt(w,64,39,68)===0 && h.inv===stock, 'wall, dug cell and inventory survive');
  let clears=0, waves=0, spawns=0;
  h.protT=Infinity;
  for(let i=0;i<60*11;i++){
    w.fx.length=0; f.s.step(w,f.s.TICK);
    clears+=w.fx.filter(e=>e[0]==='clear'&&e[1]===1).length;
    waves+=w.fx.filter(e=>e[0]==='wave'&&e[1]===2).length;
    spawns+=w.fx.filter(e=>e[0]==='spawn').length;
  }
  ok(w.wave===2 && clears===1 && waves===1 && spawns===5 && w.score===score+250 && w.chests.length>0, 'exactly one normal wave 2, normal bonus, five enemies, chests');
  const prog=new f.c.Story.Progress(f.c.localStorage);
  ok(prog.done('C01') && prog.offer().next.id==='C02', 'C01 saved and C02 offered after survival');
}
{
  const f=fixture({touchy:true}); f.finish();
  const screen=snapshot(f);
  ok(!/your fort|your wall/i.test(screen) && screen.includes('any terrain changes'), 'no-build result does not invent a fort');
  const old=f.world; f.fire('click','next');
  ok(f.chapter==='C02' && f.c.C02Play.active && f.world!==old && old.log===null && !f.p.active, 'CONTINUE STORY really loads a fresh C02 world');
  ok(!f.el('stModal').dataset.result && !f.el('stModal').attributes.role, 'C01-specific dialog attributes cleared on transition');
  f.c.C02Play.stop(); f.p.start(f.ctx);
  ok(f.p.debug.step==='MEET' && new f.c.Story.Progress(f.c.localStorage).offer().next.id==='C02', 'C01 replay starts fresh and unlock is retained');
}
{
  const f=fixture(); f.finish(); f.fire('click','menu');
  ok(f.menu===1 && !f.p.active && new f.c.Story.Progress(f.c.localStorage).done('C01'), 'main menu ends run but preserves saved progress');
}
{
  const f=fixture({denied:true}); f.finish();
  ok(snapshot(f).includes('Progress could not be saved') && snapshot(f).includes('Chapter 2'), 'storage denied: honest warning and current session can continue');
  f.fire('click','next'); ok(f.chapter==='C02','denied storage does not prevent C02');
}
{
  const f=fixture({next:false}); f.finish();
  ok(!snapshot(f).includes('Chapter 2') && !snapshot(f).includes('data-id="next"') && snapshot(f).includes('Wave 2'), 'uninstalled chapter is never promised');
}

{
  const f=fixture({storage:new Map([['hanky.story','{broken']])}); f.finish();
  f.fire('click','waves');
  ok(f.carried && f.carried.players.length===1 && f.carried.wave===1 && new f.c.Story.Progress(f.c.localStorage).done('C01'), 'no-build survival is available even after corrupt save recovery');
}
{
  const f=fixture(); f.finish({advanced:true});
  f.fire('click','next');
  ok(f.chapter==='C02' && f.c.C02Play.active && !f.p.active, 'advanced result offers the real C02 destination too');
}
