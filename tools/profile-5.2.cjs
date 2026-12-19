const {performance}=require('node:perf_hooks'),path=require('node:path'),os=require('node:os');
const glHarness=require('../tests/helpers/gl-harness.cjs'), root=path.resolve(process.argv[2]||path.join(__dirname,'..')),mode=process.argv[3]||'auto';
const S=require(path.join(root,'game/sim.js')), M=require(path.join(root,'game/mesh.js')), Story=require(path.join(root,'game/story.js')), R=require(path.join(root,'game/render.js'));
const Reb=require(path.join(root,'game/rebellion.js')),C05=require(path.join(root,'game/c05.js'));
const harness=glHarness({width:1280,height:800,dpr:2});if(!R.init(harness.canvas,harness.hud,S,M))throw Error('init'); R.setQuality(mode);
const w=Story.buildC01(S), h=S.addPlayer(w,{id:1,name:'HANKY',color:'red'}),g=S.addPlayer(w,{id:2,name:'GARY',color:'dummy'});
const s0=Reb.load(S,w,'normal',{hanky:h,gary:g},false);R.setWorld(w);
const stats=(a)=>{const s=a.slice().sort((x,y)=>x-y);return {n:s.length,median:+((s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2).toFixed(3),p95:+s[Math.ceil(s.length*.95)-1].toFixed(3),max:+s.at(-1).toFixed(3)}};
let stages={},resources=[];
function swap(scene,measure){const before=harness.metrics(),t=performance.now(),snap=R.beginReplacement?R.beginReplacement(w):null;const result=Reb.load(S,w,scene,{hanky:h,gary:g},true);if(!result.ok)throw Error(scene);
const t2=performance.now();R.setWorld(w,snap);const t3=performance.now(),after=harness.metrics();
if(measure){(stages[scene]??=[]).push({total:t3-t,terrain:t2-t,renderer:t3-t2,created:after.created-before.created,deleted:after.deleted-before.deleted,uploads:after.uploaded-before.uploaded,uploadBytes:after.uploadedBytes-before.uploadedBytes,live:after.live,liveBytes:after.liveBytes});}}
for(let i=0;i<4;i++)for(const st of ['cage','wall','gap','normal'])swap(st,false);
for(let i=0;i<15;i++)for(const st of ['cage','wall','gap','normal'])swap(st,true);
for(let i=0;i<10;i++){swap('cage',false);swap('cage',false);resources.push(harness.metrics());}
let rows={};for(const [scene,list] of Object.entries(stages)){rows[scene]={totalMs:stats(list.map(x=>x.total)),terrainMs:stats(list.map(x=>x.terrain)),rendererMs:stats(list.map(x=>x.renderer)),uploads:stats(list.map(x=>x.uploads)),uploadBytes:stats(list.map(x=>x.uploadBytes)),created:stats(list.map(x=>x.created)),deleted:stats(list.map(x=>x.deleted)),live:list.at(-1).live,liveBytes:list.at(-1).liveBytes}}

// Camera probe: actual renderer's camera maths, no GL raster. Use placed valid shaft ledges and rotate continuously.
const shaft=C05.build(S); const L=C05.L;
const p=S.addPlayer(shaft,{id:1,name:'HANKY',color:'red'});
for(let z=L.foot.z0;z<=L.foot.z1;z++)for(let x=L.foot.x0;x<=L.foot.x1;x++)S.setVoxel(shaft,x,L.capY||L.shaftHi,z,0,false);
R.setWorld(shaft);
let frameCpu=[]; let counts={n:0,eyeInSolid:0,aimStartInSolid:0,selfHidden:0,minEyeDistance:Infinity,examples:[]};
for(const l of L.ledges)for(const [x,z] of [l.cells[0],l.cells.at(-1)]) {
  p.x=x+.5;p.y=l.stand;p.z=z+.5;p.teleport++;
  if(S.bodySolid(shaft,p))continue;
  R.cam.ready=false;
  for(const pitch of [.42,1.0]) for(let i=0;i<32;i++){
    R.cam.pitch=pitch; R.cam.yaw=i*Math.PI/16;
    const t=performance.now(); R.frame({players:[p]}, {me:p,dt:1/60,cross:true});frameCpu.push(performance.now()-t);
    const c=R.cam, d=Math.hypot(c.ex-c.tx,c.ey-c.ty,c.ez-c.tz);
    counts.n++;counts.minEyeDistance=Math.min(counts.minEyeDistance,d); if(R.selfHidden)counts.selfHidden++;
    const eye=S.voxAt(shaft,Math.floor(c.ex),Math.floor(c.ey),Math.floor(c.ez)), a=R.aim();
    if(eye){counts.eyeInSolid++;if(counts.examples.length<5)counts.examples.push({p:[p.x,p.y,p.z],pitch,yaw:c.yaw,eye:[c.ex,c.ey,c.ez],mat:eye});}
    if(S.voxAt(shaft,Math.floor(a.ox),Math.floor(a.oy),Math.floor(a.oz)))counts.aimStartInSolid++;
  }
}
console.log(JSON.stringify({test:'Node mocked GL, no rasterization or real frame interval',mode,environment:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,viewport:[1280,800],dpr:2},scenes:rows,retryCycles:resources,camera:counts,shaftRenderCallCpuMs:stats(frameCpu)},null,2));
