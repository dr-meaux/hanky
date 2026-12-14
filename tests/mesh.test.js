/* The mesher: every corner of every quad leans away from its quad's centre
   (the ambient-occlusion bits), never off its plane. */
const S = require('../game/sim.js'), M = require('../game/mesh.js');
const w = S.createWorld({ seed: 7 });
let quads = 0, bad = 0, wrongWind = 0, tris = 0;
const side = b => b === 1 ? 1 : b === 2 ? -1 : 0;
for (let cy = 0; cy < S.CY; cy++) for (let cz = 0; cz < S.CZ; cz++) for (let cx = 0; cx < S.CX; cx++) {
  const m = M.build(S, w.vox, cx, cy, cz); if (!m) continue;
  const b = m.bytes;
  for (let t = 0; t < m.verts; t += 6) {
    quads++;
    const V = []; for (let k = 0; k < 6; k++) { const o = (t + k) * 8; V.push([b[o], b[o + 1], b[o + 2], b[o + 3]]); }
    const cxm = (V[0][0] + V[1][0] + V[2][0]) / 3; // not centre; use bbox
    const xs = V.map(v => v[0]), ys = V.map(v => v[1]), zs = V.map(v => v[2]);
    const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    for (const v of V) {
      const o = [side(v[3] & 3), side((v[3] >> 2) & 3), side((v[3] >> 4) & 3)];
      for (let a = 0; a < 3; a++) {
        const want = Math.sign(v[a] - c[a]);
        if (o[a] !== want) bad++;
      }
    }
  }
}
console.log((bad ? 'FAIL' : 'PASS') + ' mesher: ' + quads + ' quads, ' + bad + ' corner/axis mismatches');
if (bad) process.exitCode = 1;
