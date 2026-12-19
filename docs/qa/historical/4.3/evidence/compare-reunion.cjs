/* Controlled simulation comparison using the game scripts inside the two HTML builds.
   Same positions, actual dig, staged kills, fixed 60 Hz. No rendering/audio. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(path){
 const html=fs.readFileSync(path,'utf8'),parts=[...html.matchAll(/<script data-part="([^"]+)">\n([\s\S]*?)\n<\/script>/g)];
 const c=vm.createContext({console,window:null,self:null,HankyLocal:{store:{},read(){}}});c.window=c.self=c;
 for(const n of ['sim','cues','story','presenter','c03','c04','shaft','c05']){
 const p=parts.find(p=>p[1]==='game/'+n+'.js');assert(p,n);vm.runInContext(p[2],c);
 }
 return c;
}
function trial(c,modal){
 const {Sim:S,C05,Cues,Story,Presenter}=c,L=C05.L,w=C05.build(S),r=new C05.Runner({features:Story.FEATURES}),
 p=new Presenter.Presenter({cues:Cues,features:Story.FEATURES,dwell:Story.dwell});
 const stage=new C05.Stage(S,w,r,{seq:name=>p.play(name,C05.talk(r,{name})),hush:()=>p.leave(),restored:()=>p.leave()});
 const h=stage.setUp();h.protT=Infinity;stage.apply(r.start());
 const tick=()=>{S.step(w,S.TICK);stage.step();stage.apply(r.tick(S.TICK));p.tick(S.TICK);w.fx.length=w.edits.length=0;};
 const until=f=>{for(let i=0;i<600&&!f();i++)tick();assert(f(),'timed out');};
 C05.place(h,64.5,49,73.5);tick();assert(S.dig(w,h,64,L.capY,73,{}));until(()=>r.step==='DESCEND'&&r.saved?.label==='opened');
 C05.place(h,64.5,31,92.5);until(()=>r.enc?.state==='ACTIVE');C05.place(h,51.9,31,98.5);tick();
 assert(!stage.gary&&r.step==='FIGHT');
 stage.apply(r.dispatch({type:'build',ok:false,reason:'material'}));
 if(modal)stage.apply(r.dispatch({type:'ui',cmd:'restart'}));
 const t=r.t; for(const e of w.enemies.slice())S.killEnemy(w,e,C05.HANKY);
 for(let i=0;i<180&&!p.current?.id?.startsWith('C05_G');i++)tick();
 const data={step:r.step,gary:!!stage.gary,warning:r.view().hint||null,modal:!!r.view().modal,greeting:p.current?.id==='C05_G01',latency:p.current?.id==='C05_G01'?+(r.t-t).toFixed(2):null};
 if(modal&&!data.greeting){stage.apply(r.dispatch({type:'ui',cmd:'back'}));until(()=>p.current?.id==='C05_G01');data.afterBack=r.step;}
 return data;
}
const old=load(process.argv[2]||'HANKY-4.2.html'),now=load(process.argv[3]||'HANKY-4.3.html');
const a=trial(old,false),b=trial(now,false),am=trial(old,true),bm=trial(now,true);
console.log('4.2',a,'\n4.3',b,'\n4.2 with open restart',am,'\n4.3 with open restart',bm);
assert(a.greeting&&a.latency<1&&a.warning);
assert(b.greeting&&b.latency>=1.2&&b.latency<1.6&&!b.warning);
assert(am.greeting&&am.modal);
assert(bm.step==='FIND'&&bm.modal&&!bm.greeting&&bm.afterBack==='DONE');
console.log('PASS candidate retires stale warning, adds only the short quiet beat, defers reunion under restart, and resumes on BACK.');
