/* HANKY 5.2: opt-in, local-only browser diagnostic recorder.
   rAF interval is elapsed visible time, not measured GPU execution. CPU is
   main-thread loop wall time, including WebGL API submission. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else root.HankyPerf=factory({now:()=>performance.now(), hidden:()=>document.hidden,
    environment:()=>({browser:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
      touch:matchMedia('(pointer: coarse)').matches})});
})(typeof self!=='undefined'?self:this,function createRecorder(opt){
'use strict';
const now=opt.now, hidden=opt.hidden, environment=opt.environment;
const cap=opt.maxSamples||180000, eventCap=opt.maxEvents||1000;
let recording=false, data=null, scene='menu', previous=null, hiddenAt=null, count=0;
const round=n=>Math.round(n*1000)/1000;
function summary(a){
  if(!a.length)return {n:0,medianMs:null,p95Ms:null,worstMs:null};
  const x=a.slice().sort((a,b)=>a-b), mid=x.length>>1;
  return {n:x.length,medianMs:round(x.length%2?x[mid]:(x[mid-1]+x[mid])/2),
    p95Ms:round(x[Math.ceil(x.length*.95)-1]),worstMs:round(x[x.length-1]),
    over50ms:x.filter(n=>n>=50).length,over100ms:x.filter(n=>n>=100).length};
}
function label(name){scene=String(name);}
function start(meta={}){
  const t=now();recording=true;previous=null;hiddenAt=hidden()?t:null;count=0;
  data={schema:1,meta:{...meta,...environment(),startedISO:new Date().toISOString()},start:t,
    hiddenMs:0,hiddenPeriods:hiddenAt===null?0:1,groups:new Map(),events:[],sampleLimit:cap,droppedSamples:0,droppedEvents:0};
}
function visibility(){
  if(!recording)return;
  const t=now();previous=null;
  if(hidden()&&hiddenAt===null){hiddenAt=t;data.hiddenPeriods++;}
  else if(!hidden()&&hiddenAt!==null){data.hiddenMs+=t-hiddenAt;hiddenAt=null;}
}
function group(q,w,h){
  const key=scene+'|'+q.mode+'|'+q.level+'|'+w+'x'+h;
  let row=data.groups.get(key);
  if(!row){row={scene,requestedQuality:q.mode,effectiveQuality:q.level,viewport:[w,h],
    intervals:[],cpu:[],mesh:[],frames:0,meshedChunks:0,
    delivered:{act1:0,act2:0,jump:0,pick:0,cycle:0,swap:0},maxDrawnChunks:0,maxDrawCalls:0,computedCameraClips:0};
    data.groups.set(key,row);}
  return row;
}
function frame(timestamp,cpuMs,q,s,edges,w,h,clipped){
  if(!recording)return;
  if(hidden()){visibility();return;}
  if(hiddenAt!==null)visibility();
  const g=group(q,w,h),dt=previous===null?null:timestamp-previous;previous=timestamp;
  g.frames++;g.meshedChunks+=s.meshed||0;g.maxDrawnChunks=Math.max(g.maxDrawnChunks,s.drawn||0);
  g.maxDrawCalls=Math.max(g.maxDrawCalls,s.calls||0);if(clipped)g.computedCameraClips++;
  if(edges){for(const k of ['act1','act2','jump'])if(edges[k])g.delivered[k]++;
    if(edges.slot>=0)g.delivered.pick++;g.delivered.cycle+=Math.abs(edges.cycle||0);g.delivered.swap+=edges.swap||0;}
  if(count>=cap){data.droppedSamples++;return;}
  count++;
  if(dt!==null&&dt>0)g.intervals.push(dt);  // visible hitches over 250 ms are intentionally preserved
  if(Number.isFinite(cpuMs)&&cpuMs>=0)g.cpu.push(cpuMs);
  if(s.meshed&&Number.isFinite(s.meshMs))g.mesh.push(s.meshMs);
}
function event(type,detail={}){
  if(!recording)return;
  if(data.events.length>=eventCap){data.droppedEvents++;return;}
  data.events.push({scene,type,atMs:round(now()-data.start),...detail});
}
function finish(resources){
  if(!data)return null;
  if(recording){
    const t=now();if(hiddenAt!==null)data.hiddenMs+=t-hiddenAt;
    data.end=t;recording=false;previous=null;hiddenAt=null;data.finalResources=resources||null;
  }
  return {schema:data.schema,meta:data.meta,totalMs:round(data.end-data.start),hiddenMs:round(data.hiddenMs),
    hiddenPeriods:data.hiddenPeriods,sampleLimit:data.sampleLimit,droppedSamples:data.droppedSamples,droppedEvents:data.droppedEvents,
    groups:[...data.groups.values()].map(({intervals,cpu,mesh,...g})=>({...g,interval:summary(intervals),loopCpu:summary(cpu),frameMeshCpu:summary(mesh)})),
    events:data.events,finalResources:data.finalResources,
    note:'Intervals are visible rAF elapsed time. CPU time is not GPU completion. Delivered edges are coalesced game-loop edges; do not infer missed physical inputs.'};
}
return {start,finish,label,visibility,frame,event,get active(){return recording;},get hasData(){return !!data;}};
});
