/* Pure camera/GL ownership regression. Mock WebGL, not visual/GPU evidence. */
'use strict';
const assert=require('node:assert/strict');
const S=require('../game/sim.js'), M=require('../game/mesh.js'), Story=require('../game/story.js'), C05=require('../game/c05.js'), Reb=require('../game/rebellion.js');
const gl=require('./helpers/gl-harness.cjs')({dpr:2});
const R=require('../game/render.js');
assert.equal(R.init(gl.canvas,gl.hud,S,M),true);
const solid=(w,x,y,z)=>S.voxAt(w,Math.floor(x),Math.floor(y),Math.floor(z));
const render=(p,dt=1/60)=>R.frame({players:[p]}, {me:p,dt,cross:true});
function clear(w) {
  const c=R.cam,a=R.aim();
  assert.equal(solid(w,c.ex,c.ey,c.ez),0,'camera inside voxel');
  assert.equal(solid(w,a.ox,a.oy,a.oz),0,'aim origin inside voxel');
  assert.ok(Math.abs(Math.hypot(a.dx,a.dy,a.dz)-1)<1e-8,'finite normalized aim');
  assert.ok(Math.hypot(c.ex-c.tx,c.ey-c.ty,c.ez-c.tz) > 0.001,'non-degenerate eye');
}
for(const quality of ['auto','low']) {
  R.setQuality(quality);
  const shaft=C05.build(S), L=C05.L, p=S.addPlayer(shaft,{id:1,name:'HANKY',color:'red'});
  for(let z=L.foot.z0;z<=L.foot.z1;z++)for(let x=L.foot.x0;x<=L.foot.x1;x++)S.setVoxel(shaft,x,L.capY||L.shaftHi,z,0,false);
  R.setWorld(shaft);
  let n=0,hidden=0;
  for(const l of L.ledges) for(const [x,z] of [l.cells[0],l.cells.at(-1)]) {
    p.x=x+.5;p.y=l.stand;p.z=z+.5;p.teleport++;
    if(S.bodySolid(shaft,p))continue;
    R.cam.ready=false;
    for(const pitch of [.42,1.0]) for(let i=0;i<32;i++) {
      R.cam.pitch=pitch; R.cam.yaw=i*Math.PI/16;
      render(p); clear(shaft);n++;if(R.selfHidden)hidden++;
    }
  }
  assert.equal(n,640);
  assert.ok(hidden>0);
  // Controlled transfer from confined ledge to open air well above terrain.
  const yard=Story.buildC01(S), h=S.addPlayer(yard,{id:1,name:'HANKY',color:'red'});
  R.setWorld(yard); h.x=40.5;h.y=50;h.z=40.5;
  R.cam.pitch=.42;R.cam.yaw=0;R.cam.dist=9;
  for(let k=0;k<60;k++){render(h);clear(yard);}
  assert.ok(Math.hypot(R.cam.ex-R.cam.tx,R.cam.ey-R.cam.ty,R.cam.ez-R.cam.tz)>8.95,'camera recovers open-space distance');
  assert.equal(R.selfHidden,false,'Hanky visible again');
  console.log('PASS '+quality+' '+n+' authored shaft angles and open-space recovery ('+hidden+' near-body hides)');
  const g=S.addPlayer(yard,{id:2,name:'GARY',color:'dummy'});
  assert.equal(Reb.load(S,yard,'cage',{hanky:h,gary:g},true).ok,true); R.setWorld(yard);
  const start=gl.metrics();
  for(let cycle=0;cycle<10;cycle++){
    for(const stage of ['wall','gap','normal','cage']){
      assert.equal(Reb.load(S,yard,stage,{hanky:h,gary:g},true).ok,true);
      R.setWorld(yard); R.cam.pitch=.42; R.cam.yaw=(h.yaw||0)+Math.PI;
      render(h);clear(yard);
    }
    const now=gl.metrics(); assert.equal(now.live,start.live);assert.equal(now.liveBytes,start.liveBytes);
    assert.equal(R.resources().cameraEaseEntries,1);
  }
  console.log('PASS '+quality+' 10 synthetic cage/wall/gap/normal replacement cycles; stable buffer counts/bytes and camera cache');
}
