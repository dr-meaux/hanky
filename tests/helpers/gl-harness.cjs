/* Fake WebGL/HUD for CPU-only tests. No rasterization, GPU transfer, or
   browser timings. Accurate ownership bookkeeping for buffer calls. */
function glHarness({capture=false, width=1280,height=800,dpr=1}={}) {
  global.innerWidth=width;global.innerHeight=height;global.devicePixelRatio=dpr;
  global.matchMedia=()=>({matches:false});
  let id=0,created=0,deleted=0,uploaded=0,bytes=0;const live=new Map(),bound=new Map();
  const g={
    createBuffer(){const b={id:++id};live.set(b,{size:0});created++;return b;},
    deleteBuffer(b){if(!live.delete(b))throw Error('double/unknown delete');deleted++;},
    bindBuffer(target,b){bound.set(target,b);},
    bufferData(target,data){const b=bound.get(target),rec=live.get(b);if(!rec)throw Error('unknown bound buffer');const size=typeof data==='number'?data:data.byteLength;rec.size=size;if(capture&&typeof data!=='number')rec.data=Buffer.from(data.buffer,data.byteOffset,data.byteLength).slice();uploaded++;bytes+=size;},
    bufferSubData(target,offset,data){const rec=live.get(bound.get(target));if(!rec||offset+data.byteLength>rec.size)throw Error('invalid subdata');},
    getProgramParameter:()=>true,getShaderParameter:()=>true,createProgram:()=>({}),createShader:()=>({}),getAttribLocation:()=>0,getUniformLocation:()=>({}),
  };
  const enums=new Map();const gl=new Proxy(g,{get(t,k){if(k in t)return t[k];if(/^[A-Z_]+$/.test(k)){if(!enums.has(k))enums.set(k,++id);return enums.get(k);}return ()=>{};}});
  const hx=new Proxy({measureText:t=>({width:String(t).length*7}),createRadialGradient:()=>({addColorStop(){}})},{get(t,k){return k in t?t[k]:()=>{};}});
  const listeners={};
  return {gl,canvas:{getContext:()=>gl,addEventListener:(ev,fn)=>listeners[ev]=fn},hud:{getContext:()=>hx},trigger(ev){listeners[ev]?.({preventDefault(){}})},live,
    metrics(){return {live:live.size,liveBytes:[...live.values()].reduce((s,r)=>s+r.size,0),created,deleted,uploaded,uploadedBytes:bytes}}};
}
module.exports=glHarness;
