/* Turns the story's cue sheet into game/cues.js, the one place the game
   gets its story words from. The sheet (docs/story/HANKY-Cues.csv) stays
   the source: update matching manifest and recording rows before regenerating.

     node tools/cues.js           write game/cues.js
     node tools/cues.js --check   only check: the sheet is sound, and
                                  game/cues.js is what it would write
     --sheet=FILE --manifest=FILE check a copy instead (the tests break one
                                  on purpose, to see it rejected)

   The check is what the tests run: it fails on a duplicate or missing id,
   a bad priority or delay, a feature gate the manifest does not know, a
   sequence naming a cue that is not there, or a cues.js that has drifted
   from the sheet. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const SHEET = arg('sheet') || path.join(ROOT, 'docs', 'story', 'HANKY-Cues.csv');
const MANIFEST = arg('manifest') || path.join(ROOT, 'docs', 'story', 'HANKY-Cue-Manifest.json');
const OUT = path.join(ROOT, 'game', 'cues.js');

/* RFC 4180: commas, quotes doubled inside quoted fields, newlines allowed in them */
function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] == null ? '' : r[i]])));
}

function load() {
  const rows = parseCsv(fs.readFileSync(SHEET, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const problems = [];
  const ids = new Set();
  const gates = new Set(Object.keys(manifest.feature_defaults || {}));
  for (const r of rows) {
    if (!/^[A-Z0-9]+_[A-Z]+[0-9]+$/.test(r.id)) problems.push('bad id: ' + JSON.stringify(r.id));
    if (ids.has(r.id)) problems.push('duplicate id: ' + r.id);
    ids.add(r.id);
    if (!/^P[0-3]$/.test(r.priority)) problems.push(r.id + ': bad priority ' + r.priority);
    if (!/^\d+$/.test(r.delay_ms)) problems.push(r.id + ': bad delay ' + r.delay_ms);
    if (!r.english) problems.push(r.id + ': no English text');
    if (r.feature_gate && !gates.has(r.feature_gate)) problems.push(r.id + ': unknown feature gate ' + r.feature_gate);
  }
  for (const [name, seq] of Object.entries(manifest.sequences || {})) {
    for (const id of seq.order || []) if (!ids.has(id)) problems.push('sequence ' + name + ' names a missing cue ' + id);
    if (new Set(seq.order || []).size !== (seq.order || []).length) problems.push('sequence ' + name + ' names a cue twice');
  }
  // The recording shortlist is editorial. An optional take need not exist.
  const source = new Map(rows.map(r => [r.id, r]));
  function compare(label, copy, expected) {
    if (!Array.isArray(copy) || copy.length !== expected.length)
      return problems.push(label + ' row count mismatch');
    const seen = new Set();
    copy.forEach((value,i) => {
      const row = source.get(expected[i]);
      if (!row || !value || seen.has(value.id) || Object.keys(row).some(k => row[k] !== value[k]))
        problems.push(label + ' mismatch at ' + expected[i]);
      if (value) seen.add(value.id);
    });
  }
  compare('manifest', manifest.cues, rows.map(r => r.id));
  const folder = path.join(ROOT, 'docs', 'story');
  compare('recordings', parseCsv(fs.readFileSync(arg('recordings') || path.join(folder, 'HANKY-Opnamelijst.csv'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(folder, 'recording-ids.json'), 'utf8')));
  problems.push(...checkTriggers(rows, manifest, ids));
  return { rows, manifest, problems };
}

/* The manifest's trigger_inventory against the sheet: every trigger a row
   uses is listed once, every listed one is used, its owner is one the
   package names, and a follow-up (X_presented, X_end) follows the cue it
   is named after, as a sequence step. */
const OWNERS = ['presentation_controller', 'engine_adapter', 'story_runner', 'hud_ui', 'encounter_controller', 'region_adapter'];
function checkTriggers(rows, manifest, ids) {
  const problems = [], inv = manifest.trigger_inventory;
  if (!Array.isArray(inv)) return ['trigger_inventory is missing'];
  const listed = new Set(), used = new Set(rows.map(r => r.trigger));
  for (const t of inv) {
    const name = t && t.source_trigger;
    if (!name || typeof name !== 'string') { problems.push('trigger_inventory: an entry with no source_trigger'); continue; }
    if (listed.has(name)) problems.push('trigger_inventory lists ' + name + ' twice');
    listed.add(name);
    if (OWNERS.indexOf(t.owner) < 0) problems.push('trigger ' + name + ': unknown owner ' + t.owner);
    if (!t.proposed_family) problems.push('trigger ' + name + ': no family');
    if (!t.status) problems.push('trigger ' + name + ': no status');
    if (!used.has(name)) problems.push('trigger ' + name + ' is listed but no cue uses it');
    const follow = name.match(/^(.+)_(presented|end)$/);
    if (t.predecessor_cue_id != null && !ids.has(t.predecessor_cue_id)) problems.push('trigger ' + name + ' follows a missing cue ' + t.predecessor_cue_id);
    if (follow && ids.has(follow[1]) && (t.predecessor_cue_id !== follow[1] || t.proposed_family !== 'sequence.step'))
      problems.push('trigger ' + name + ' should be a sequence step after ' + follow[1]);
  }
  for (const r of rows) if (!listed.has(r.trigger)) problems.push(r.id + ': trigger ' + r.trigger + ' is not in trigger_inventory');
  return problems;
}

function render(rows, manifest) {
  const lines = rows.map(r => '  ' + r.id + ': ' + JSON.stringify({
    who: r.speaker, kind: r.kind, pri: r.priority, delay: +r.delay_ms, text: r.english,
    gate: r.feature_gate || undefined
  }) + ',');
  lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '');
  const seqs = Object.entries(manifest.sequences || {}).map(([k, v]) =>
    '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v.order || []) + ',');
  if (seqs.length) seqs[seqs.length - 1] = seqs[seqs.length - 1].replace(/,$/, '');
  return [
    '/* HANKY story words, by cue id. Generated by tools/cues.js from',
    '   docs/story/HANKY-Cues.csv (revision ' + manifest.revision + ') — do not edit by hand:',
    '   change the sheet, run `node tools/cues.js`, commit both. */',
    '(function (root, factory) {',
    "  if (typeof module === 'object' && module.exports) module.exports = factory();",
    '  else root.Cues = factory();',
    "})(typeof self !== 'undefined' ? self : this, function () {",
    "'use strict';",
    'const revision = ' + JSON.stringify(manifest.revision) + ';',
    'const defaults = ' + JSON.stringify(manifest.feature_defaults || {}) + ';',
    'const cues = {',
    ...lines,
    '};',
    'const sequences = {',
    ...seqs,
    '};',
    'return { revision, defaults, cues, sequences };',
    '});',
    ''
  ].join('\n');
}

const { rows, manifest, problems } = load();
const text = render(rows, manifest);
/* a copy is only ever checked: game/cues.js is written from the real sheet alone */
if (process.argv.includes('--check') || arg('sheet') || arg('manifest') || arg('recordings')) {
  if (!fs.existsSync(OUT)) problems.push('game/cues.js is missing: run node tools/cues.js');
  else if (fs.readFileSync(OUT, 'utf8') !== text) problems.push('game/cues.js has drifted from the sheet: run node tools/cues.js');
  if (problems.length) { for (const p of problems) console.log('FAIL ' + p); process.exit(1); }
  console.log('PASS cue sheet: ' + rows.length + ' cues, ' + Object.keys(manifest.sequences || {}).length + ' sequences, game/cues.js up to date');
} else {
  if (problems.length) { for (const p of problems) console.log('FAIL ' + p); process.exit(1); }
  fs.writeFileSync(OUT, text);
  console.log('wrote game/cues.js: ' + rows.length + ' cues');
}
