'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const groups = {
  menu: ['story','waves','free','versus','noChoice'],
  unprompted: ['help','gary','terrain','tactic','consequence','recovered','retold','switchMiss','obscured','blocked','nextStory','nextWaves','nextMenu','nextOther','nextUnknown'],
  demonstrated: ['attempted','completed'],
  directed: ['completed','blocked']
};
const options = {
  device:['desktop','phone'], menuCondition:['control','candidate'],
  yard:['control','candidate'], audio:['muted','existing','captions'],
  route:['opening','story','fresh','handoff','coop','other']
};
const keys=(obj,fields)=>assert.deepEqual(Object.keys(obj).sort(),[...fields].sort(),'Unexpected or missing fields');
function validate(data) {
  keys(data,['commit','batch','rows']);
  assert(/^[a-f0-9]{40}$/.test(data.commit) && typeof data.commit==='string' && !/^0+$/.test(data.commit));
  assert(Number.isSafeInteger(data.batch)&&data.batch>0);
  assert(Array.isArray(data.rows)&&data.rows.length>0);
  const seen=new Set();
  for(const row of data.rows){
    keys(row,[...Object.keys(options),...Object.keys(groups),'inputSeconds','timed']);
    for(const [k,values] of Object.entries(options)) assert(values.includes(row[k]),k);
    const id=Object.keys(options).map(k=>row[k]).join('/');
    assert(!seen.has(id),'Combine identical conditions'); seen.add(id);
    for(const [k,fields] of Object.entries(groups)){
      const g=row[k]; keys(g,['n',...fields]);
      for(const value of Object.values(g)) assert(Number.isSafeInteger(value)&&value>=0&&value<=g.n&&value<=10000,k);
    }
    const u=row.unprompted,d=row.demonstrated;
    assert(groups.menu.reduce((s,k)=>s+row.menu[k],0)===row.menu.n,'menu total');
    assert(groups.unprompted.filter(k=>k.startsWith('next')).reduce((s,k)=>s+u[k],0)===u.n,'next total');
    assert(u.consequence<=u.tactic && d.completed<=d.attempted);
    assert(Number.isSafeInteger(row.timed)&&row.timed>=0&&row.timed<=u.n);
    assert(Number.isSafeInteger(row.inputSeconds)&&row.inputSeconds>=0&&row.inputSeconds<=86400*row.timed);
    assert(row.menu.n+u.n+d.n+row.directed.n>0,'Blank template');
  }
  return data.commit+'-'+data.batch+'.json';
}
if(require.main===module){
  const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const name=validate(data);
  fs.writeFileSync(require('node:path').join(__dirname,'../docs/qa/runs',name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.log('Validated '+name);
}
module.exports={validate,groups,options};
