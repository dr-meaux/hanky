'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {validate}=require('../tools/playtest.cjs'),qa=path.resolve(__dirname,'../docs/qa');
const data=require('../docs/qa/template.json');
data.commit='a'.repeat(40);
assert.throws(()=>validate(data));console.log('PASS blank records excluded');
const row=data.rows[0]; row.menu.n=row.menu.story=1;
validate(data);console.log('PASS menu-only observation accepted');
assert.throws(()=>validate({...data,name:'test'}));
assert.throws(()=>validate({...data,rows:[row,row]}));
assert.throws(()=>validate({...data,rows:[{...row,timed:1}]}));
assert.throws(()=>validate({...data,rows:[{...row,menu:{...row.menu,waves:1}}]}));
console.log('PASS private fields, duplicate conditions, bad timers and totals rejected');
for(const name of fs.readdirSync(path.join(qa,'runs'))){
  if(name==='.gitkeep')continue;
  assert.equal(validate(JSON.parse(fs.readFileSync(path.join(qa,'runs',name),'utf8'))),name);
}
console.log('PASS playtest archive schema');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const precache=read('sw.js').split('const ASSETS = [')[1].split('];')[0];
for(const [,file] of precache.matchAll(/'\.\/([^']+)'/g))assert(read(file).length,file);
for(const [,file] of read('index.html').matchAll(/src="(?:\.\/)?(game\/[^"]+\.js)"/g))assert(precache.includes("'./"+file+"'"),file);
assert(precache.includes("'./game/perf.js'"));
console.log('PASS service worker resources present and browser scripts cached');
