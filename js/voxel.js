// Voxel engine: coarse voxel sketches are refined into high-definition meshes
// (3x subdivision, bevelled edges, carved panel lines, baked ambient occlusion),
// then driven as transformable bots.
import * as THREE from 'three';

const K = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);

/** A sparse voxel sketch. Coordinates passed in are "design space"; the grid
 *  stores them relative to its origin (the pivot the part rotates around). */
export class Vox {
  constructor(ox = 0, oy = 0, oz = 0) {
    this.m = new Map();
    this.ox = ox; this.oy = oy; this.oz = oz;
  }
  set(x, y, z, c, glow = false) {
    x -= this.ox; y -= this.oy; z -= this.oz;
    this.m.set(K(x, y, z), { x, y, z, c, glow });
    return this;
  }
  mset(x, y, z, c, glow = false) { this.set(x, y, z, c, glow); return this.set(-x - 1, y, z, c, glow); }
  box(x, y, z, w, h, d, c, glow = false) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(x + i, y + j, z + k, c, glow);
    return this;
  }
  /** box on one side: s = +1 as given, s = -1 mirrored across x = 0 */
  sbox(s, x, y, z, w, h, d, c, glow = false) { return this.box(s < 0 ? -x - w : x, y, z, w, h, d, c, glow); }
  /** box plus its mirror image */
  mbox(x, y, z, w, h, d, c, glow = false) { this.box(x, y, z, w, h, d, c, glow); return this.box(-x - w, y, z, w, h, d, c, glow); }
  cut(x, y, z, w = 1, h = 1, d = 1) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.m.delete(K(x + i - this.ox, y + j - this.oy, z + k - this.oz));
    return this;
  }
  scut(s, x, y, z, w = 1, h = 1, d = 1) { return this.cut(s < 0 ? -x - w : x, y, z, w, h, d); }
  mcut(x, y, z, w = 1, h = 1, d = 1) { this.cut(x, y, z, w, h, d); return this.cut(-x - w, y, z, w, h, d); }
  has(x, y, z) { return this.m.has(K(x, y, z)); }
}

export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// ---------------------------------------------------------------- fine grid
const FILLED = 1 << 24, GLOW = 1 << 25, CMASK = 0xffffff;

/** A dense high-resolution grid made by subdividing a Vox sketch n times per axis.
 *  The authoring methods take design-space fine coordinates (= sketch coordinates * n). */
export class Fine {
  constructor(vox, n = 3, pad = 4) {
    this.n = n;
    let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (const v of vox.m.values()) {
      if (v.x < a[0]) a[0] = v.x; if (v.y < a[1]) a[1] = v.y; if (v.z < a[2]) a[2] = v.z;
      if (v.x > b[0]) b[0] = v.x; if (v.y > b[1]) b[1] = v.y; if (v.z > b[2]) b[2] = v.z;
    }
    if (!vox.m.size) { a = [0, 0, 0]; b = [0, 0, 0]; }
    this.x0 = a[0] * n - pad; this.y0 = a[1] * n - pad; this.z0 = a[2] * n - pad;
    this.nx = (b[0] - a[0] + 1) * n + pad * 2; this.ny = (b[1] - a[1] + 1) * n + pad * 2; this.nz = (b[2] - a[2] + 1) * n + pad * 2;
    this.d = new Uint32Array(this.nx * this.ny * this.nz);
    this.ox = vox.ox * n; this.oy = vox.oy * n; this.oz = vox.oz * n;
    for (const v of vox.m.values()) {
      const val = v.c | FILLED | (v.glow ? GLOW : 0);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) this.d[this._i(v.x * n + i, v.y * n + j, v.z * n + k)] = val;
    }
  }
  _i(x, y, z) {
    x -= this.x0; y -= this.y0; z -= this.z0;
    return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? -1 : (x * this.ny + y) * this.nz + z;
  }
  get(x, y, z) { const i = this._i(x, y, z); return i < 0 ? 0 : this.d[i]; }
  // ---- authoring, design-space fine coordinates
  has(X, Y, Z) { return this.get(X - this.ox, Y - this.oy, Z - this.oz) !== 0; }
  set(X, Y, Z, c, glow = false) { const i = this._i(X - this.ox, Y - this.oy, Z - this.oz); if (i >= 0) this.d[i] = c | FILLED | (glow ? GLOW : 0); return this; }
  box(X, Y, Z, w, h, d, c, glow = false) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(X + i, Y + j, Z + k, c, glow); return this; }
  sbox(s, X, Y, Z, w, h, d, c, glow = false) { return this.box(s < 0 ? -X - w : X, Y, Z, w, h, d, c, glow); }
  mbox(X, Y, Z, w, h, d, c, glow = false) { this.box(X, Y, Z, w, h, d, c, glow); return this.box(-X - w, Y, Z, w, h, d, c, glow); }
  cut(X, Y, Z, w = 1, h = 1, d = 1) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) { const q = this._i(X + i - this.ox, Y + j - this.oy, Z + k - this.oz); if (q >= 0) this.d[q] = 0; } return this; }
  scut(s, X, Y, Z, w = 1, h = 1, d = 1) { return this.cut(s < 0 ? -X - w : X, Y, Z, w, h, d); }
  mcut(X, Y, Z, w = 1, h = 1, d = 1) { this.cut(X, Y, Z, w, h, d); return this.cut(-X - w, Y, Z, w, h, d); }
  /** recolour existing cells only (decals, stripes, lights) */
  paint(X, Y, Z, w, h, d, c, glow = false) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) { const q = this._i(X + i - this.ox, Y + j - this.oy, Z + k - this.oz); if (q >= 0 && this.d[q]) this.d[q] = c | FILLED | (glow ? GLOW : 0); }
    return this;
  }
  spaint(s, X, Y, Z, w, h, d, c, glow = false) { return this.paint(s < 0 ? -X - w : X, Y, Z, w, h, d, c, glow); }
  mpaint(X, Y, Z, w, h, d, c, glow = false) { this.paint(X, Y, Z, w, h, d, c, glow); return this.paint(-X - w, Y, Z, w, h, d, c, glow); }
  /** cut every other slice of a block: instant vent / grille. axis: 0 = slats stacked along x, 1 = y, 2 = z */
  vent(X, Y, Z, w, h, d, axis = 1) {
    const len = [w, h, d][axis];
    for (let t = 0; t < len; t += 2) {
      if (axis === 0) this.cut(X + t, Y, Z, 1, h, d); else if (axis === 1) this.cut(X, Y + t, Z, w, 1, d); else this.cut(X, Y, Z + t, w, h, 1);
    }
    return this;
  }
  svent(s, X, Y, Z, w, h, d, axis = 1) { return this.vent(s < 0 ? -X - w : X, Y, Z, w, h, d, axis); }
  mvent(X, Y, Z, w, h, d, axis = 1) { this.vent(X, Y, Z, w, h, d, axis); return this.vent(-X - w, Y, Z, w, h, d, axis); }

  /** shave one fine voxel off every convex edge so blocks read as bevelled panels */
  chamfer() {
    const { nx, ny, nz, d } = this, sx = ny * nz, rm = [];
    for (let ix = 1; ix < nx - 1; ix++) for (let iy = 1; iy < ny - 1; iy++) for (let iz = 1; iz < nz - 1; iz++) {
      const i = (ix * ny + iy) * nz + iz, v = d[i];
      if (!v || (v & GLOW)) continue;
      const ex = !d[i - sx] || !d[i + sx], ey = !d[i - nz] || !d[i + nz], ez = !d[i - 1] || !d[i + 1];
      if (ex + ey + ez >= 2) rm.push(i);
    }
    for (const i of rm) d[i] = 0;
    return this;
  }
  /** carve thin grooves across flat faces so large surfaces break up into plates */
  seams() {
    const { nx, ny, nz, d } = this, sx = ny * nz, rm = [], P = 12;
    for (let ix = 1; ix < nx - 1; ix++) for (let iy = 1; iy < ny - 1; iy++) for (let iz = 1; iz < nz - 1; iz++) {
      const i = (ix * ny + iy) * nz + iz, v = d[i];
      if (!v || (v & GLOW)) continue;
      const xm = d[i - sx], xp = d[i + sx], ym = d[i - nz], yp = d[i + nz], zm = d[i - 1], zp = d[i + 1];
      const ex = !xm + !xp, ey = !ym + !yp, ez = !zm + !zp;
      if (ex + ey + ez !== 1) continue;
      const X = ix + this.x0 + this.ox, Y = iy + this.y0 + this.oy, Z = iz + this.z0 + this.oz;
      const ph = (Math.imul(v & CMASK, 2654435761) >>> 28) & 3;
      const hx = (X >= 0 ? X : -X - 1) % P === 7, hy = (((Y + ph * 3) % P) + P) % P === 4, hz = (((Z + ph * 3) % P) + P) % P === 7;
      let hit, ring;
      if (ex) { hit = hy || hz; ring = ym && yp && zm && zp && !((ym | yp | zm | zp) & GLOW); }
      else if (ey) { hit = hx || hz; ring = xm && xp && zm && zp && !((xm | xp | zm | zp) & GLOW); }
      else { hit = hx || hy; ring = xm && xp && ym && yp && !((xm | xp | ym | yp) & GLOW); }
      if (hit && ring) rm.push(i);
    }
    for (const i of rm) d[i] = 0;
    return this;
  }
}

export function refine(vox, { n = 3, chamfer = n > 1, seams = n > 1, hd = null } = {}) {
  const f = new Fine(vox, n);
  if (chamfer) f.chamfer();
  if (seams) f.seams();
  if (hd) hd(f);
  return f;
}

// ---------------------------------------------------------------- meshing with baked ambient occlusion
const FACES = [
  { d: [1, 0, 0], a: 0, c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], s: 0.93 },
  { d: [-1, 0, 0], a: 0, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.93 },
  { d: [0, 1, 0], a: 1, c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], s: 1.0 },
  { d: [0, -1, 0], a: 1, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.78 },
  { d: [0, 0, 1], a: 2, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.97 },
  { d: [0, 0, -1], a: 2, c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], s: 0.9 },
];
const AO = [0.5, 0.68, 0.85, 1];
const rgbCache = new Map(), _col = new THREE.Color();
function rgbOf(hex) {
  let c = rgbCache.get(hex);
  if (!c) { _col.setHex(hex); rgbCache.set(hex, (c = [_col.r, _col.g, _col.b])); }
  return c;
}
function toGeo(T) {
  if (!T.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3));
  g.setIndex(T.i);
  return g;
}
/** Fine grid -> { lit, glow } geometries, hidden faces culled, AO baked into vertex colours. */
export function meshFine(f, { panels = true } = {}) {
  const { nx, ny, nz, d } = f;
  const lit = { p: [], n: [], c: [], i: [] }, glow = { p: [], n: [], c: [], i: [] };
  const occ = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : d[(x * ny + y) * nz + z]);
  const ao = [0, 0, 0, 0];
  for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) {
    const v = d[(ix * ny + iy) * nz + iz];
    if (!v) continue;
    const isGlow = (v & GLOW) !== 0, T = isGlow ? glow : lit, rgb = rgbOf(v & CMASK);
    const x = ix + f.x0, y = iy + f.y0, z = iz + f.z0;
    let ps = 1;
    if (panels && !isGlow) ps = 0.95 + hash3(Math.floor((x + f.ox) / 12) + (v & 255), Math.floor((y + f.oy) / 12), Math.floor((z + f.oz) / 12)) * 0.1;
    for (let k = 0; k < 6; k++) {
      const F = FACES[k], bx = ix + F.d[0], by = iy + F.d[1], bz = iz + F.d[2];
      if (occ(bx, by, bz)) continue;
      const base = T.p.length / 3;
      for (let q = 0; q < 4; q++) {
        const c = F.c[q];
        let a = 3;
        if (!isGlow) {
          const ox = F.a === 0 ? 0 : c[0] * 2 - 1, oy = F.a === 1 ? 0 : c[1] * 2 - 1, oz = F.a === 2 ? 0 : c[2] * 2 - 1;
          let s1, s2;
          if (F.a === 0) { s1 = occ(bx, by + oy, bz); s2 = occ(bx, by, bz + oz); }
          else if (F.a === 1) { s1 = occ(bx + ox, by, bz); s2 = occ(bx, by, bz + oz); }
          else { s1 = occ(bx + ox, by, bz); s2 = occ(bx, by + oy, bz); }
          a = s1 && s2 ? 0 : 3 - (s1 ? 1 : 0) - (s2 ? 1 : 0) - (occ(bx + ox, by + oy, bz + oz) ? 1 : 0);
        }
        ao[q] = a;
        const s = isGlow ? 1 : F.s * ps * AO[a];
        T.p.push(x + c[0], y + c[1], z + c[2]);
        T.n.push(F.d[0], F.d[1], F.d[2]);
        T.c.push(rgb[0] * s, rgb[1] * s, rgb[2] * s);
      }
      if (ao[0] + ao[2] >= ao[1] + ao[3]) T.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else T.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  }
  return { lit: toGeo(lit), glow: toGeo(glow) };
}

export const MAT = {
  lit: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glowNoFog: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }),
};

function geoGroup(geos, n, { litMat = MAT.lit, glowMat = MAT.glow, shadow = true } = {}) {
  const g = new THREE.Group();
  if (geos.lit) { const m = new THREE.Mesh(geos.lit, litMat); m.castShadow = m.receiveShadow = shadow; g.add(m); }
  if (geos.glow) g.add(new THREE.Mesh(geos.glow, glowMat));
  g.children.forEach((m) => m.scale.setScalar(1 / n));
  return g;
}

/** Sketch -> ready-to-add Group. Pass n: 3 (default 1) to refine scenery the same way bots are. */
export function buildMesh(vox, opts = {}) {
  const n = opts.n || 1;
  const f = refine(vox, { n, chamfer: opts.chamfer ?? n > 1, seams: opts.seams ?? false, hd: opts.hd });
  return geoGroup(meshFine(f, { panels: opts.panels ?? n > 1 }), n, opts);
}

// ---------------------------------------------------------------- easing + tweens
export const ease = {
  lin: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export class Tweens {
  constructor() { this.list = []; }
  /** tween numeric props on obj */
  to(obj, props, dur, e = ease.io, delay = 0) {
    return new Promise((res) => this.list.push({ obj, props, from: null, dur: Math.max(dur, 0.0001), e, t: -delay, res }));
  }
  /** call fn(u) with eased u from 0..1 */
  run(dur, fn, e = ease.lin, delay = 0) {
    return new Promise((res) => this.list.push({ fn, dur: Math.max(dur, 0.0001), e, t: -delay, res }));
  }
  wait(sec) { return this.run(sec, () => {}); }
  kill(obj) { this.list = this.list.filter((w) => w.obj !== obj); }
  clear() { this.list.length = 0; }
  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const w = L[i];
      if (!w) continue;
      w.t += dt;
      if (w.t < 0) continue;
      const u = w.e(Math.min(w.t / w.dur, 1));
      if (w.fn) w.fn(u);
      else {
        if (!w.from) { w.from = {}; for (const k in w.props) w.from[k] = w.obj[k]; }
        for (const k in w.props) w.obj[k] = w.from[k] + (w.props[k] - w.from[k]) * u;
      }
      if (w.t >= w.dur) { const j = L.indexOf(w); if (j >= 0) L.splice(j, 1); w.res(); }
    }
  }
}

// ---------------------------------------------------------------- transformable bot
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** collect 2x2x2 surface chunks of a fine grid: the cubes that fly during a transformation */
function chunksOf(f, pivot, n, out, step = 2) {
  const { nx, ny, nz, d } = f, sx = ny * nz;
  for (let ix = 0; ix < nx; ix += step) for (let iy = 0; iy < ny; iy += step) for (let iz = 0; iz < nz; iz += step) {
    let col = -1;
    scan: for (let a = 0; a < step; a++) for (let b = 0; b < step; b++) for (let c = 0; c < step; c++) {
      const x = ix + a, y = iy + b, z = iz + c;
      if (x >= nx || y >= ny || z >= nz) continue;
      const i = (x * ny + y) * nz + z, v = d[i];
      if (!v) continue;
      if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1 ||
          !d[i - sx] || !d[i + sx] || !d[i - nz] || !d[i + nz] || !d[i - 1] || !d[i + 1]) { col = v & CMASK; break scan; }
    }
    const h = step / 2;
    if (col >= 0) out.push({ x: (ix + h + f.x0) / n + pivot[0], y: (iy + h + f.y0) / n + pivot[1], z: (iz + h + f.z0) / n + pivot[2], c: col });
  }
}

/** Build (once per spec) the HD geometry for both forms and the cube-swarm that morphs between them. */
export function prepare(spec) {
  if (spec._prep) return spec._prep;
  const n = spec.n || 3, vs = spec.vs || 1, A = [], B = [], parts = {}, step = n > 1 ? 2 : 1;
  const base = { n, chamfer: spec.chamfer ?? n > 1, seams: spec.seams ?? n > 1 };
  for (const name in spec.parts) {
    const p = spec.parts[name];
    const f = refine(p.vox, { ...base, seams: p.seams ?? base.seams, chamfer: p.chamfer ?? base.chamfer, hd: p.hd });
    parts[name] = meshFine(f, { panels: n > 1 });
    chunksOf(f, p.pivot, n, A, step);
  }
  const fv = refine(spec.vehicle.vox, { ...base, hd: spec.vehicle.hd });
  const veh = meshFine(fv, { panels: n > 1 });
  chunksOf(fv, [0, 0, 0], n, B, step);

  // pair cubes of the two forms, matching colours first so red goes to red
  const by = (arr) => { const m = new Map(); for (const v of arr) { if (!m.has(v.c)) m.set(v.c, []); m.get(v.c).push(v); } return m; };
  const order = (a, b) => (a.y - b.y) || (a.z - b.z) || (a.x - b.x);
  const ma = by(A), mb = by(B), pairs = [], la = [], lb = [];
  for (const [c, list] of ma) {
    const o = mb.get(c) || [];
    list.sort(order); o.sort(order);
    const k = Math.min(list.length, o.length);
    for (let i = 0; i < k; i++) pairs.push([list[i], o[i]]);
    for (let i = k; i < list.length; i++) la.push(list[i]);
    for (let i = k; i < o.length; i++) lb.push(o[i]);
    mb.delete(c);
  }
  for (const [, o] of mb) for (const v of o) lb.push(v);
  la.sort(order); lb.sort(order);
  const k2 = Math.min(la.length, lb.length);
  for (let i = 0; i < k2; i++) pairs.push([la[i], lb[i]]);
  for (let i = k2; i < la.length; i++) pairs.push([la[i], null]);
  for (let i = k2; i < lb.length; i++) pairs.push([null, lb[i]]);

  const N = pairs.length, H = spec.h / vs, cy = H * 0.5, amp0 = H / 30;
  const sw = {
    n: N, size: step / n, a: new Float32Array(N * 3), b: new Float32Array(N * 3), ca: new Float32Array(N * 3), cb: new Float32Array(N * 3),
    s0: new Float32Array(N), s1: new Float32Array(N), delay: new Float32Array(N), burst: new Float32Array(N * 3),
    axis: new Uint8Array(N), turn: new Float32Array(N), span: 0.55,
  };
  for (let i = 0; i < N; i++) {
    let [a, b] = pairs[i];
    sw.s0[i] = a ? 1 : 0; sw.s1[i] = b ? 1 : 0;
    if (!a) { a = A[(Math.random() * A.length) | 0]; a = { ...a, c: b.c }; }
    if (!b) { b = B[(Math.random() * B.length) | 0]; b = { ...b, c: a.c }; }
    sw.a.set([a.x, a.y, a.z], i * 3); sw.b.set([b.x, b.y, b.z], i * 3);
    sw.ca.set(rgbOf(a.c), i * 3); sw.cb.set(rgbOf(b.c), i * 3);
    sw.delay[i] = clamp(a.y / H, 0, 1) * 0.33 + Math.random() * 0.12;
    const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5 - cy, mz = (a.z + b.z) * 0.5;
    const len = Math.hypot(mx, my, mz) || 1, amp = (2 + Math.random() * 5) * amp0;
    sw.burst.set([(mx / len) * amp + rand(-1, 1) * amp0, (my / len) * amp + rand(0, 3) * amp0, (mz / len) * amp + rand(-1, 1) * amp0], i * 3);
    sw.axis[i] = (Math.random() * 3) | 0;
    sw.turn[i] = (1 + ((Math.random() * 3) | 0)) * (Math.random() < 0.5 ? -1 : 1);
  }
  return (spec._prep = { n, vs, parts, veh, sw });
}

export class Bot {
  constructor(spec) {
    const prep = prepare(spec), n = prep.n;
    this.spec = spec;
    this.id = spec.id;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.scale.setScalar(prep.vs);
    this.root.add(this.body);
    this.rig = new THREE.Group();
    this.body.add(this.rig);
    this.parts = {};
    for (const name in spec.parts) {
      const g = geoGroup(prep.parts[name], n), p = spec.parts[name].pivot;
      g.position.set(p[0], p[1], p[2]);
      this.rig.add(g);
      this.parts[name] = g;
    }
    this.veh = geoGroup(prep.veh, n);
    this.veh.visible = false;
    this.body.add(this.veh);

    this.mode = 'robot';
    this.busy = false;
    this.tfT = 0; this.tfTo = 'robot'; this.tfDur = 1.2; this._done = null;
    this.moving = 0; this.spin = 0;
    // pose channels, all 0..1 unless noted
    this.a = { walk: 0, aim: 0, pitch: 0, recoil: 0, flinch: 0, punch: 0, wave: 0, yaw: 0, nod: 0, bank: 0 };
    this.phase = Math.random() * 6;
    this.time = Math.random() * 10;

    const hb = spec.hit || [16, spec.h, 12];
    this.hit = new THREE.Mesh(new THREE.BoxGeometry(hb[0], hb[1], hb[2]), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.position.y = hb[1] / 2;
    this.hit.userData.bot = this;
    this.root.add(this.hit);

    this.sw = prep.sw;
    this.swarmMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: new THREE.Color(spec.laser), emissiveIntensity: 0 });
    this.swarm = new THREE.InstancedMesh(CUBE, this.swarmMat, this.sw.n);
    this.swarm.frustumCulled = false;
    this.swarm.castShadow = true;
    this.swarm.visible = false;
    this._swarmDraw(0);
    this.body.add(this.swarm);
  }

  _swarmDraw(t) {
    const d = this.sw, mesh = this.swarm, size = d.size;
    for (let i = 0; i < d.n; i++) {
      const j = i * 3;
      let u = (t - d.delay[i]) / d.span;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const e = u * u * (3 - 2 * u), arc = Math.sin(Math.PI * u);
      _p.set(
        d.a[j] + (d.b[j] - d.a[j]) * e + d.burst[j] * arc,
        d.a[j + 1] + (d.b[j + 1] - d.a[j + 1]) * e + d.burst[j + 1] * arc,
        d.a[j + 2] + (d.b[j + 2] - d.a[j + 2]) * e + d.burst[j + 2] * arc,
      );
      _q.setFromAxisAngle(AX[d.axis[i]], e * d.turn[i] * Math.PI * 0.5);
      const sc = Math.max(0.0001, (d.s0[i] + (d.s1[i] - d.s0[i]) * e) * (1 - 0.3 * arc)) * size;
      _m.compose(_p, _q, _s.set(sc, sc, sc));
      mesh.setMatrixAt(i, _m);
      _c.setRGB(d.ca[j] + (d.cb[j] - d.ca[j]) * e, d.ca[j + 1] + (d.cb[j + 1] - d.ca[j + 1]) * e, d.ca[j + 2] + (d.cb[j + 2] - d.ca[j + 2]) * e);
      mesh.setColorAt(i, _c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.swarmMat.emissiveIntensity = Math.sin(Math.PI * clamp(t, 0, 1)) * 0.1;
  }

  /** Cube-swarm transformation between robot and vehicle. Resolves when done. */
  transform(to, dur = 1.2) {
    to = to || (this.mode === 'robot' ? 'vehicle' : 'robot');
    if (this.busy || to === this.mode) return Promise.resolve(false);
    this.busy = true;
    this.tfTo = to; this.tfDur = dur;
    this.tfT = to === 'vehicle' ? 0 : 1;
    this.rig.visible = false; this.veh.visible = false; this.swarm.visible = true;
    this._swarmDraw(this.tfT);
    return new Promise((r) => { this._done = r; });
  }

  /** Snap to a mode instantly (also finishes any running transformation). */
  setMode(mode) {
    this.busy = false; this.mode = mode;
    this.swarm.visible = false;
    this.rig.visible = mode === 'robot';
    this.veh.visible = mode === 'vehicle';
    const r = this._done; this._done = null;
    if (r) r(true);
  }

  getMuzzle(out) {
    this.root.updateWorldMatrix(true, true);
    if (this.mode === 'vehicle' || this.busy) {
      const m = this.spec.vehicle.muzzle;
      return this.body.localToWorld(out.set(m[0], m[1], m[2]));
    }
    const m = this.spec.muzzle, p = this.spec.parts[m.part].pivot;
    return this.parts[m.part].localToWorld(out.set(m.at[0] - p[0], m.at[1] - p[1], m.at[2] - p[2]));
  }

  update(dt) {
    this.time += dt;
    const a = this.a, P = this.parts, spec = this.spec;
    if (this.busy) {
      const dir = this.tfTo === 'vehicle' ? 1 : -1;
      this.tfT += (dt / this.tfDur) * dir;
      if (this.tfT >= 1 || this.tfT <= 0) { this.setMode(this.tfTo); }
      else this._swarmDraw(this.tfT);
      return;
    }
    if (this.mode === 'robot') {
      if (spec.animate) { spec.animate(this, dt); return; }
      if (a.walk > 0.01) this.phase += dt * (5 + 6 * a.walk);
      const sw = Math.sin(this.phase) * a.walk, idle = Math.sin(this.time * 1.7);
      P.legL.rotation.x = sw * 0.75; P.legR.rotation.x = -sw * 0.75;
      let aL = -sw * 0.55 + idle * 0.035, aR = sw * 0.55 - idle * 0.035;
      const aimRot = -Math.PI / 2 - a.pitch - a.recoil * 0.3;
      if (spec.aimArm === 'armR') aR = lerp(aR, aimRot, a.aim);
      else if (spec.aimArm === 'armL') aL = lerp(aL, aimRot, a.aim);
      const pArm = spec.aimArm === 'armL' ? 'armR' : 'armL';
      if (pArm === 'armL') aL = lerp(aL, -2.2, a.punch); else aR = lerp(aR, -2.2, a.punch);
      P.armL.rotation.x = aL; P.armR.rotation.x = aR;
      P.armL.rotation.z = a.wave * (2.5 + Math.sin(this.time * 11) * 0.35);
      const stride = spec.h / (spec.vs || 1) / 30;
      this.rig.position.y = (Math.abs(Math.sin(this.phase)) * 0.9 * a.walk + idle * 0.12) * stride;
      this.rig.rotation.x = -a.flinch * 0.32 + a.walk * 0.09 + a.punch * 0.15;
      P.head.rotation.y = a.yaw; P.head.rotation.x = a.nod;
      if (P.torso) P.torso.position.y = spec.parts.torso.pivot[1] + idle * 0.1 * stride;
    } else {
      const v = spec.vehicle;
      const hover = v.hover || 0;
      this.veh.position.y = hover ? hover + Math.sin(this.time * 2.2) * hover * 0.15 : Math.abs(Math.sin(this.time * 26)) * 0.12 * this.moving;
      this.veh.rotation.z = a.bank;
      this.veh.rotation.x = -a.flinch * 0.12;
      if (this.spin) this.veh.rotation.y += dt * this.spin; else this.veh.rotation.y = 0;
    }
  }
}

/** Standard renderer setup shared by every canvas on the site. */
export function makeRenderer(canvas, { alpha = false, shadows = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  return r;
}

/** Soft key + fill lighting. Pass shadow: <half-size of the area to cover> to cast shadows. */
export function addLights(scene, { hemi = 2.0, sun = 2.7, shadow = 0, size = 1024 } = {}) {
  const h = new THREE.HemisphereLight(0xc4ccff, 0x5a3c48, hemi);
  const d = new THREE.DirectionalLight(0xfff0dc, sun);
  d.position.set(-0.5, 1, 0.8);
  if (shadow) {
    d.position.multiplyScalar(shadow * 2.4);
    d.castShadow = true;
    const c = d.shadow.camera;
    c.left = -shadow; c.right = shadow; c.top = shadow; c.bottom = -shadow; c.near = 1; c.far = shadow * 8;
    d.shadow.mapSize.set(size, size);
    d.shadow.bias = -0.0005; d.shadow.normalBias = 0.06;
  }
  const rim = new THREE.DirectionalLight(0x9a7bff, 0.9);
  rim.position.set(0.6, 0.4, -1);
  scene.add(h, d, rim);
  return { h, d, rim };
}

export { THREE };
