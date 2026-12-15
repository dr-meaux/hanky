/* HANKY 3D — chunk mesher.
   Pure: give it the voxels and a chunk, get back vertex bytes. No DOM and no
   GL, so it can move into a worker the day remeshing ever shows up on a
   frame graph. Runs in Node too, which is how it gets tested. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Mesh = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* One light, fixed, from up and to one side. Baking it into the face colour
   is the whole lighting model: every side of a block is its own flat tone,
   which is exactly the 2D game's flat blocks with hard shadows, in 3D. The
   order is +x, -x, +y, -y, +z, -z. */
const SHADE = [0.86, 0.70, 1.00, 0.50, 0.78, 0.62];

/* Eight bytes a vertex: x, y, z, out, r, g, b, a. Positions are block
   corners, whole numbers no bigger than the world, so a byte holds them.

   `out` says which way is outward from the corner, inside the face's own
   plane: two bits an axis (x, then y, then z), 1 for plus and 2 for minus.
   The vertex shader pushes every corner out by a hair along it. Greedy
   quads meet in T-junctions — a long edge against two short ones — and the
   rasteriser can leave a pixel uncovered along them, which shows as sky
   speckling through the floor; quads that overlap by a hair cannot. */
const STRIDE = 8;

/* Greedy meshing (after Mikola Lysenko): sweep each axis in slices, mark
   every face where solid meets air, then cover runs of identical faces with
   as few rectangles as will fit. A flat floor of 256 faces becomes one quad. */
function build(S, vox, cx, cy, cz) {
  const C = S.CHUNK, SX = S.SX, SY = S.SY, SZ = S.SZ, MAT = S.MAT;
  const X0 = cx * C, Y0 = cy * C, Z0 = cz * C;
  const PLANE = SX * SZ;

  /* outside the world sideways or above is open air, so the edges of the
     arena draw as cliffs; below it is solid, so nobody pays for the
     underside of the bedrock that nobody can see */
  const get = (x, y, z) => {
    if (y < 0) return 255;
    if (x < 0 || z < 0 || x >= SX || z >= SZ || y >= SY) return 0;
    return vox[x + z * SX + y * PLANE];
  };

  /* a chunk of nothing but air has no faces; nor does one that is solid all
     the way through with solid on every side of it — most of the earth */
  let any = false, all = true;
  scan: for (let y = Y0; y < Y0 + C; y++) for (let z = Z0; z < Z0 + C; z++) {
    const o = z * SX + y * PLANE;
    for (let x = X0; x < X0 + C; x++) { if (vox[o + x]) any = true; else all = false; }
    if (any && !all) break scan;
  }
  if (!any) return null;
  if (all) {
    let sealed = true;
    for (let i = 0; i < C && sealed; i++) for (let j = 0; j < C && sealed; j++) {
      if (!get(X0 - 1, Y0 + i, Z0 + j) || !get(X0 + C, Y0 + i, Z0 + j) ||
          !get(X0 + i, Y0 - 1, Z0 + j) || !get(X0 + i, Y0 + C, Z0 + j) ||
          !get(X0 + i, Y0 + j, Z0 - 1) || !get(X0 + i, Y0 + j, Z0 + C)) sealed = false;
    }
    if (sealed) return null;
  }

  let out = new Uint8Array(STRIDE * 6 * 512), n = 0;
  const grow = need => {
    if (n + need <= out.length) return;
    let len = out.length * 2;
    while (len < n + need) len *= 2;
    const o = new Uint8Array(len); o.set(out); out = o;
  };
  const vert = (x, y, z, o, r, g, b) => {
    out[n] = x; out[n + 1] = y; out[n + 2] = z; out[n + 3] = o;
    out[n + 4] = r; out[n + 5] = g; out[n + 6] = b; out[n + 7] = 255;
    n += STRIDE;
  };

  const mask = new Int16Array(C * C);
  const base = [X0, Y0, Z0], p = [0, 0, 0];
  const origin = X0 + Z0 * SX + Y0 * PLANE;
  const stride = [1, PLANE, SX], size = [SX, SY, SZ];
  const du = [0, 0, 0], dv = [0, 0, 0];

  for (let d = 0; d < 3; d++) {
    /* u, v, d is always a right-handed turn of x, y, z, so du × dv points
       along +d — which fixes the winding without a table */
    const u = (d + 1) % 3, v = (d + 2) % 3;
    const along = stride[d], across = stride[u], down = stride[v];

    for (let s = 0; s <= C; s++) {
      /* the plane between block s-1 and block s along d: which faces sit on it */
      let k = 0;
      const plane = origin + s * along;
      const atMin = base[d] + s === 0, atMax = base[d] + s === size[d];
      /* Only the two outside planes need a synthetic neighbour. Walking the
         voxel strides also keeps a row at x=0 from wrapping to the previous z. */
      for (let j = 0; j < C; j++) {
        let pos = plane + j * down;
        for (let i = 0; i < C; i++, k++, pos += across) {
          const a = atMin ? (d === 1 ? 255 : 0) : vox[pos - along];
          const b = atMax ? 0 : vox[pos];
          mask[k] = (a && !b && s > 0) ? a : (b && !a && s < C) ? -b : 0;
        }
      }

      k = 0;
      for (let j = 0; j < C; j++) {
        for (let i = 0; i < C; ) {
          const m = mask[k];
          if (!m) { i++; k++; continue; }
          let wdt = 1;
          while (i + wdt < C && mask[k + wdt] === m) wdt++;
          let hgt = 1;
          rows: for (; j + hgt < C; hgt++)
            for (let e = 0; e < wdt; e++) if (mask[k + e + hgt * C] !== m) break rows;

          p[d] = s; p[u] = i; p[v] = j;
          du[0] = du[1] = du[2] = 0; dv[0] = dv[1] = dv[2] = 0;
          du[u] = wdt; dv[v] = hgt;
          const ox = base[0] + p[0], oy = base[1] + p[1], oz = base[2] + p[2];

          const mat = MAT[m > 0 ? m : -m], sh = SHADE[d * 2 + (m > 0 ? 0 : 1)];
          const r = Math.round(mat.rgb[0] * sh), g = Math.round(mat.rgb[1] * sh), bl = Math.round(mat.rgb[2] * sh);

          /* four corners, then two triangles that face out of the block.
             Corner 0 sits at minus u and minus v, corner 2 at plus both. */
          const pu = 1 << (u * 2), nu = 2 << (u * 2), pv = 1 << (v * 2), nv = 2 << (v * 2);
          const o0 = nu | nv, o1 = pu | nv, o2 = pu | pv, o3 = nu | pv;
          const c0x = ox,                 c0y = oy,                 c0z = oz;
          const c1x = ox + du[0],         c1y = oy + du[1],         c1z = oz + du[2];
          const c2x = ox + du[0] + dv[0], c2y = oy + du[1] + dv[1], c2z = oz + du[2] + dv[2];
          const c3x = ox + dv[0],         c3y = oy + dv[1],         c3z = oz + dv[2];
          grow(STRIDE * 6);
          if (m > 0) {
            vert(c0x, c0y, c0z, o0, r, g, bl); vert(c1x, c1y, c1z, o1, r, g, bl); vert(c2x, c2y, c2z, o2, r, g, bl);
            vert(c0x, c0y, c0z, o0, r, g, bl); vert(c2x, c2y, c2z, o2, r, g, bl); vert(c3x, c3y, c3z, o3, r, g, bl);
          } else {
            vert(c0x, c0y, c0z, o0, r, g, bl); vert(c2x, c2y, c2z, o2, r, g, bl); vert(c1x, c1y, c1z, o1, r, g, bl);
            vert(c0x, c0y, c0z, o0, r, g, bl); vert(c3x, c3y, c3z, o3, r, g, bl); vert(c2x, c2y, c2z, o2, r, g, bl);
          }

          for (let l = 0; l < hgt; l++) for (let e = 0; e < wdt; e++) mask[k + e + l * C] = 0;
          i += wdt; k += wdt;
        }
      }
    }
  }
  if (!n) return null;
  return { bytes: out.slice(0, n), verts: n / STRIDE };
}

return { build, STRIDE, SHADE };
});
