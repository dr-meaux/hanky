/* Local WebSocket smoke: two real peers on the real server, with a flat
   fixture spawn for reproducible aiming. Delay one authoritative snapshot
   and replay it to the browser; this deliberately tests the network edge. */
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { spawn } = require('child_process');
const WS = require('ws'), assert = require('assert');
const port = process.env.SMOKE_PORT || 8084;
const url = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['-e', `
  const S = require('./game/sim.js'), add = S.addPlayer, make = S.createWorld;
  S.createWorld = o => {
    const w = make(o);
    for(let z=50;z<80;z++)for(let x=50;x<80;x++)for(let y=39;y<S.SY;y++)
      w.vox[S.idx(x,y,z)] = y===39 ? 1 : 0;
    w.heartT = 1e9; return w;
  };
  S.addPlayer = (w,o) => {
    const p = add(w,o);
    p.x = 64.5; p.y=40; p.z=64.5 + (w.players.length-1)*6;
    p.vx=p.vy=p.vz=0; p.protT=0; p.onGround=true; return p;
  };
  require('./server/index.js');
`], { cwd: require('path').join(__dirname, '..'), env: {...process.env,PORT:port}, stdio: ['ignore','pipe','inherit'] });
(async () => {
  let browser, peer;
  try {
    await new Promise((resolve,reject) => { server.stdout.once('data',resolve); server.once('error',reject); });
    browser = await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.CHROMIUM?['--no-zygote','--in-process-gpu']:[])]});
    const page = await browser.newPage({viewport:{width:1000,height:700},serviceWorkers:'block'});
    const errors = []; page.on('pageerror', e=>errors.push(String(e)));
    await page.addInitScript(() => {
      const Native = WebSocket;
      window.WebSocket = class extends Native {
        set onmessage(fn) {
          this.recv = fn;
          super.onmessage = ev => {
            const msg = typeof ev.data==='string' ? JSON.parse(ev.data) : null;
            if (window.__delay && msg?.t==='s') {
              window.__held.push(ev);
              if (msg.d.fx.some(e=>e[0]==='hit'&&e[5]===Net.id)) window.__hit = ev;
              return;
            }
            fn(ev);
          };
        }
        get onmessage(){ return this.recv; }
        constructor(...args){ super(...args); window.__ws=this; }
      };
      window.__held=[];
      window.__release=()=>{window.__delay=false; for(const e of window.__held) window.__ws.recv(e);window.__held=[];};
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.HANKY);
    await page.fill('#fName','HANKY'); await page.fill('#fRoom','IMPACT');
    await page.click('#bJoin'); await page.waitForFunction(()=>HANKY.phase==='lobby');
    peer = new WS('ws://127.0.0.1:'+port);
    await new Promise((resolve,reject)=>{peer.once('open',resolve);peer.once('error',reject);});
    peer.send(JSON.stringify({t:'join',name:'GARY',room:'IMPACT'}));
    peer.send(JSON.stringify({t:'ready',v:true}));
    await page.click('#bFree'); await page.click('#bStart');
    await page.waitForFunction(()=>HANKY.phase==='play' && HANKY.view?.players.length===2);
    await page.evaluate(()=>{
      const a=HANKY.view.players.find(p=>p.id===Net.id),g=HANKY.view.players.find(p=>p.id!==Net.id);
      Render.pointAt(a,g.x,g.y+0.8,g.z);
      window.__calls={contact:0,mark:0};
      for(const [name,key] of [['contact','contact'],['marker','mark']]){
        const original=Render[name];Render[name]=(...a)=>{window.__calls[key]++;return original(...a);};
      }
    });
    await page.waitForTimeout(450);
    await page.evaluate(()=>window.__delay=true);
    await page.keyboard.press('f');
    await page.waitForFunction(()=>window.__hit,null,{timeout:10000});
    assert.deepEqual(await page.evaluate(()=>window.__calls),{contact:0,mark:0},'prediction cannot announce contact');
    const hits=await page.evaluate(()=>JSON.parse(window.__hit.data).d.fx.filter(e=>e[0]==='hit'));
    assert.equal(hits.length,1);assert.equal(hits[0][6],10);
    await page.evaluate(()=>window.__release());
    await page.waitForFunction(()=>window.__calls.contact===1);
    assert.deepEqual(await page.evaluate(()=>window.__calls),{contact:1,mark:1});
    await page.evaluate(()=>{window.__ws.recv(window.__hit);window.__ws.recv(window.__hit);});
    await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(()=>window.__calls),{contact:1,mark:1},'replayed authoritative packet cannot replay impact');
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS: predicted shot no cue; 10 damage confirmed by server; exactly one cue; duplicated packet does not replay feedback');
  } finally { if(peer)peer.terminate(); if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
