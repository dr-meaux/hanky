/* Runs every *.test.js in this folder, one Node process each, and says how
   it went: `npm test`. Each test prints PASS/FAIL lines and sets a failing
   exit code; this adds them up. No dependencies. */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const dir = __dirname;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.js')).sort();
let pass = 0, fail = 0, bad = [];
const t0 = Date.now();
const cue = spawnSync(process.execPath, [path.join(dir, '..', 'tools', 'cues.js'), '--check'], { encoding: 'utf8' });
for (const f of [{ name: 'cue sheet', r: cue }].concat(files.map(f => ({ name: f, r: spawnSync(process.execPath, [path.join(dir, f)], { encoding: 'utf8' }) })))) {
  const out = (f.r.stdout || '') + (f.r.stderr || '');
  const p = (out.match(/^PASS/gm) || []).length, q = (out.match(/^FAIL/gm) || []).length;
  pass += p; fail += q;
  const okay = f.r.status === 0 && !q;
  if (!okay) bad.push(f.name);
  console.log((okay ? 'ok   ' : 'FAIL ') + f.name + '  ' + p + ' passed' + (q ? ', ' + q + ' failed' : ''));
  if (!okay) console.log(out.split('\n').filter(l => /^FAIL|Error|at /.test(l)).slice(0, 12).join('\n'));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (bad.length) { console.log('failing: ' + bad.join(', ')); process.exitCode = 1; }
