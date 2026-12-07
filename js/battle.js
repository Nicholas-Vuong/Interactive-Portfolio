// The landing-page battlefield: HD voxel world, six bots, Reverb's four cassette agents,
// lasers, explosions and the short intro cinematic.
import { THREE, Bot, Tweens, Vox, buildMesh, MAT, makeRenderer, ease, lerp, clamp, rand, pick, hash3 } from './voxel.js';
import { getSpec, ORDER, MINIS } from './bots.js';

const V3 = THREE.Vector3, PI = Math.PI;
const FOG = 0x4a2450;
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const colCache = new Map();
const C = (hex) => { let c = colCache.get(hex); if (!c) colCache.set(hex, (c = new THREE.Color(hex))); return c; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash3(xi, 7, zi), hash3(xi + 1, 7, zi), u), lerp(hash3(xi, 7, zi + 1), hash3(xi + 1, 7, zi + 1), u), v);
}

// ---------------------------------------------------------------- world pieces
const CRATERS = [[-76, -40, 10], [40, -50, 12], [100, 36, 9], [-116, 30, 11], [-8, 44, 8], [-24, -52, 7], [84, -40, 7], [-60, 44, 7], [140, -30, 12], [-150, -44, 10]];
function groundHeight(x, z) {
  const az = Math.abs(z), lane = sstep(26, 68, az) * sstep(-1, 1, 1);
  let h = lane * (noise(x * 0.025 + 7, z * 0.025 + 3) * 9 + noise(x * 0.09, z * 0.09) * 3 + noise(x * 0.3, z * 0.3) * 0.8 - 2.6);
  if (z < -74) h += (-74 - z) * 0.16;
  for (const [cx, cz, r] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r) h -= (1 - (d / r) ** 2) * r * 0.38;
    else if (d < r + 3) h += 1.2 * (1 - (d - r) / 3);
  }
  return Math.round(h * 2) / 2;
}
function groundColor(x, z, i, k) {
  for (const [cx, cz, r] of CRATERS) if (Math.hypot(x - cx, z - cz) < r * 0.82) return [hash3(i, 1, k) > 0.9 ? 0x2b242c : 0x1f1a22, false];
  const crack = Math.abs(noise(x * 0.045 + 90, z * 0.045 + 33) - 0.5);
  if (crack < 0.0035 && Math.abs(z) > 18) return [noise(x * 0.01, z * 0.01 + 50) > 0.5 ? 0x38e8ff : 0xff5ad1, true];
  if (crack < 0.008 && Math.abs(z) > 18) return [0x241d26, false];
  if (noise(x * 0.02 + 40, z * 0.02 + 9) > 0.6) {
    const a = ((i % 12) + 12) % 12, b = ((k % 12) + 12) % 12;
    if (a === 0 || b === 0) return [0x23262f, false];
    if ((a === 2 || a === 10) && (b === 2 || b === 10)) return [0x6a7080, false];
    if (hash3(i >> 2, 9, k >> 2) > 0.93) return [0x333744, false];
    return [(Math.floor(i / 12) + Math.floor(k / 12)) & 1 ? 0x474c5c : 0x3e4352, false];
  }
  const t = noise(x * 0.07 + 11, z * 0.07 + 5) + (hash3(i, 5, k) - 0.5) * 0.25;
  if (hash3(i, 2, k) > 0.975) return [0x5a4a50, false];
  return [t < 0.35 ? 0x352a35 : t < 0.7 ? 0x40323d : 0x4b3a42, false];
}
function buildGround() {
  const NX = 400, NZ = 240, H = new Float32Array(NX * NZ);
  const X = (i) => i - NX / 2, Z = (k) => k - NZ / 2;
  for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) H[i * NZ + k] = groundHeight(X(i) + 0.5, Z(k) + 0.5);
  const lit = { p: [], n: [], c: [], i: [] }, glow = { p: [], n: [], c: [], i: [] };
  const col = new THREE.Color();
  const quad = (T, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, r, g, b) => {
    const base = T.p.length / 3;
    T.p.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    T.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    T.c.push(r, g, b, r, g, b, r, g, b, r, g, b);
    T.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) {
    const h = H[i * NZ + k], x = X(i), z = Z(k);
    const [hex, gl] = groundColor(x + 0.5, z + 0.5, i, k);
    col.setHex(hex);
    // cheap contact shading: cells tucked under a taller neighbour get darker
    let sh = 1;
    if (!gl) {
      const up = (di, dk) => { const a = i + di, b = k + dk; return a >= 0 && b >= 0 && a < NX && b < NZ && H[a * NZ + b] > h; };
      sh -= (up(1, 0) + up(-1, 0) + up(0, 1) + up(0, -1)) * 0.11;
    }
    const j = gl ? 1 : (0.92 + hash3(i, 3, k) * 0.16) * sh, T = gl ? glow : lit;
    quad(T, x, h, z, x, h, z + 1, x + 1, h, z + 1, x + 1, h, z, 0, 1, 0, col.r * j, col.g * j, col.b * j);
    const s = 0.6 * j, r = col.r * s, g = col.g * s, b = col.b * s;
    let nh = i + 1 < NX ? H[(i + 1) * NZ + k] : h - 4;
    if (nh < h) quad(lit, x + 1, nh, z, x + 1, h, z, x + 1, h, z + 1, x + 1, nh, z + 1, 1, 0, 0, r, g, b);
    nh = i > 0 ? H[(i - 1) * NZ + k] : h - 4;
    if (nh < h) quad(lit, x, nh, z, x, nh, z + 1, x, h, z + 1, x, h, z, -1, 0, 0, r, g, b);
    nh = k + 1 < NZ ? H[i * NZ + k + 1] : h - 4;
    if (nh < h) quad(lit, x, nh, z + 1, x + 1, nh, z + 1, x + 1, h, z + 1, x, h, z + 1, 0, 0, 1, r, g, b);
    nh = k > 0 ? H[i * NZ + k - 1] : h - 4;
    if (nh < h) quad(lit, x, nh, z, x, h, z, x + 1, h, z, x + 1, nh, z, 0, 0, -1, r, g, b);
  }
  const mk = (T, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3));
    g.setIndex(T.i);
    return new THREE.Mesh(g, mat);
  };
  const grp = new THREE.Group(), ground = mk(lit, MAT.lit);
  ground.receiveShadow = true;
  grp.add(ground, mk(glow, MAT.glow));
  return grp;
}

function building(w, h, d, seed) {
  const v = new Vox(), walls = [0x1d1830, 0x241d3a, 0x191528][seed % 3], trim = [0x2e2748, 0x362c52, 0x282242][seed % 3];
  const lean = hash3(seed, 1, 1) > 0.5 ? 1 : -1;
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
    const ruin = Math.floor((hash3((x >> 1) + seed, 9, z >> 1) * 0.5 + (lean > 0 ? x / w : 1 - x / w) * 0.7) * h * 0.38);
    const top = h - ruin;
    for (let y = 0; y < top; y++) {
      const side = x === 0 || x === w - 1, front = z === 0 || z === d - 1;
      if (!side && !front && y !== top - 1) continue;
      let c = walls, g = false;
      const u = side ? z : x, wu = u % 4, wy = y % 5;
      if (y % 10 === 0 || (side && front)) c = trim;
      else if (wy >= 1 && wy <= 3 && (wu === 1 || wu === 2) && y > 2 && y < top - 1) {
        const r = hash3((u >> 2) * 3 + seed, Math.floor(y / 5), side ? 5 : 11);
        if (r > 0.86) { c = r > 0.94 ? 0x5cf2ff : 0xffb347; g = true; } else c = 0x0e0c16;
      }
      v.set(x - (w >> 1), y, z - (d >> 1), c, g);
    }
  }
  return v;
}

function props(scene) {
  // skyline
  let seed = 3;
  for (let x = -230; x <= 230; x += 27) {
    const w = 10 + ((hash3(seed, 2, 2) * 10) | 0), h = 18 + ((hash3(seed, 5, 2) * 40) | 0), d = 8 + ((hash3(seed, 8, 2) * 6) | 0);
    const m = buildMesh(building(w, h, d, seed), { shadow: false });
    const z = -100 - hash3(seed, 11, 2) * 40;
    m.scale.setScalar(1.6); m.position.set(x + rand(-5, 5), groundHeight(x, z) - 2, z);
    scene.add(m); seed += 7;
  }
  for (const [x, z, h] of [[-178, -40, 32], [-198, 6, 22], [184, -30, 36], [206, 14, 24]]) {
    const m = buildMesh(building(12, h, 10, seed), { shadow: false }); seed += 5;
    m.scale.setScalar(1.6); m.position.set(x, groundHeight(x, z) - 2, z); scene.add(m);
  }
  // barricades
  const bar = new Vox();
  bar.box(-6, 0, -1, 12, 3, 2, 0x6b7080); bar.box(-6, 3, 0, 12, 1, 1, 0x555a68);
  for (let x = -6; x < 6; x += 4) bar.box(x, 1, 1, 2, 1, 1, 0xffd84a);
  const barHd = (f) => { for (let x = -18; x < 18; x += 12) f.paint(x, 3, 5, 3, 3, 1, 0x1c1d23); f.vent(-16, 11, 1, 32, 1, 1, 0); f.vent(-16, 3, -3, 32, 5, 1, 0); };
  for (const [x, z, r] of [[-72, 30, 0.2], [-46, 36, -0.1], [-10, 32, 0.15], [86, 34, -0.3], [-96, -28, 0.1], [0, -32, 0], [108, -26, -0.2]]) {
    const m = buildMesh(bar, { n: 3, hd: barHd }); m.position.set(x, groundHeight(x, z), z); m.rotation.y = r; scene.add(m);
  }
  // crashed dropship
  const ship = new Vox();
  ship.box(-12, 0, -4, 24, 5, 8, 0x5b3340); ship.box(-10, 5, -3, 14, 3, 6, 0x6d3d4c); ship.box(4, 5, -2, 6, 2, 4, 0x2b2e38);
  ship.box(-8, 2, -10, 8, 1, 6, 0x4a2a36); ship.box(-8, 2, 4, 8, 1, 7, 0x4a2a36); ship.box(-14, 1, -2, 2, 3, 4, 0x2b2e38);
  ship.box(5, 6, -2, 4, 1, 4, 0x5cf2ff, true); ship.box(-15, 2, -1, 1, 1, 2, 0xff8a3a, true);
  const sm = buildMesh(ship, { n: 3, seams: true, hd: (f) => { f.vent(-30, 6, 11, 20, 5, 1, 0); f.vent(-28, 23, -7, 36, 1, 14, 0); f.paint(-36, 3, 11, 72, 1, 1, 0x8a4a58); } });
  sm.scale.setScalar(1.5); sm.position.set(-92, 0, -36); sm.rotation.set(0.12, 0.5, -0.16); scene.add(sm);
  // energon crystals
  const cry = (s) => { const v = new Vox(); for (let n = 0; n < 7; n++) { const x = ((hash3(n, s, 1) * 8) | 0) - 4, z = ((hash3(n, s, 2) * 8) | 0) - 4, h = 3 + ((hash3(n, s, 3) * 9) | 0); v.box(x, 0, z, 2, h, 2, s % 2 ? 0x38e8ff : 0xff5ad1, true); v.box(x, h, z, 1, 2, 1, 0xffffff, true); } return v; };
  for (const [x, z, s] of [[66, -38, 1], [-150, 24, 2], [124, 32, 3], [-130, -24, 4], [8, -42, 5], [160, -12, 6]]) { const m = buildMesh(cry(s)); m.position.set(x, groundHeight(x, z), z); scene.add(m); }
  // comms tower
  const tower = new Vox();
  for (let y = 0; y < 34; y++) { tower.set(-2, y, -2, 0x3a3d4a); tower.set(1, y, -2, 0x3a3d4a); tower.set(-2, y, 1, 0x3a3d4a); tower.set(1, y, 1, 0x3a3d4a); if (y % 5 === 0) tower.box(-2, y, -2, 4, 1, 4, 0x555a68); }
  tower.box(-1, 34, -1, 2, 5, 2, 0x6b7080); tower.box(-1, 39, -1, 2, 1, 2, 0xff3030, true); tower.box(-4, 30, 0, 8, 1, 1, 0x6b7080);
  const tm = buildMesh(tower, { n: 2, chamfer: false }); tm.scale.setScalar(2); tm.position.set(128, groundHeight(128, -56), -56); scene.add(tm);
}

function sky(scene) {
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  [[0, '#04051a'], [0.25, '#120d38'], [0.4, '#31154f'], [0.47, '#742a5c'], [0.5, '#e8683c'], [0.515, '#4a2450'], [1, '#4a2450']].forEach(([s, c]) => gr.addColorStop(s, c));
  g.fillStyle = gr; g.fillRect(0, 0, 2, 64);
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1900, 16, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  dome.renderOrder = -10; scene.add(dome);
  const moon = new Vox();
  for (let x = -14; x <= 14; x++) for (let y = -14; y <= 14; y++) for (let z = -14; z <= 14; z++) {
    const r = x * x + y * y + z * z; if (r > 196 || r < 150) continue;
    const n = noise(x * 0.3 + 3, y * 0.3 + z * 0.2);
    moon.set(x, y, z, n > 0.62 ? 0xa9a0d8 : n > 0.4 ? 0xd9d2ff : 0xf3efff, true);
  }
  const mm = buildMesh(moon, { glowMat: MAT.glowNoFog }); mm.scale.setScalar(6.5); mm.position.set(-420, 400, -1100); mm.rotation.set(0.3, 0.6, 0); scene.add(mm);
  const n = 320, stars = new THREE.InstancedMesh(CUBE, new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), n);
  const m = new THREE.Matrix4(), p = new V3(), q = new THREE.Quaternion(), s = new V3();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * PI * 2, e = 0.08 + Math.random() * 1.2, R = 1500;
    p.set(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R);
    const sz = 2 + Math.random() * 5; m.compose(p, q, s.set(sz, sz, sz)); stars.setMatrixAt(i, m);
    stars.setColorAt(i, C(pick([0xffffff, 0x9be7ff, 0xffd8f2, 0xfff2b8])));
  }
  stars.frustumCulled = false; scene.add(stars);
  const shipV = new Vox(); shipV.box(-14, 0, -3, 28, 3, 6, 0x15122a); shipV.box(-8, 3, -2, 12, 2, 4, 0x1d1836); shipV.box(-16, 1, -1, 2, 1, 2, 0xff5ad1, true);
  for (let x = -10; x < 12; x += 4) shipV.set(x, 1, 3, 0xffb347, true);
  const ships = [];
  for (const [x, y, z, sc] of [[-260, 150, -520, 5], [330, 210, -700, 7]]) { const sh = buildMesh(shipV, { n: 2, glowMat: MAT.glowNoFog, litMat: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), shadow: false }); sh.scale.setScalar(sc); sh.position.set(x, y, z); scene.add(sh); ships.push(sh); }
  return { ships, mm };
}

// ---------------------------------------------------------------- particles
class Particles {
  constructor(scene, n = 2200) {
    this.n = n; this.next = 0;
    this.mesh = new THREE.InstancedMesh(CUBE, new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.mesh.frustumCulled = false;
    this.d = new Float32Array(n * 12); this.c = new Float32Array(n * 6);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new V3(); this._s = new V3(); this._c = new THREE.Color();
    this._m.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this._m); this.mesh.setColorAt(i, this._c); }
    scene.add(this.mesh);
  }
  spawn(x, y, z, vx, vy, vz, life, size, c0, c1 = c0, grav = -50, grow = 0, drag = 0) {
    const i = this.next; this.next = (i + 1) % this.n;
    const d = this.d, j = i * 12;
    d[j] = x; d[j + 1] = y; d[j + 2] = z; d[j + 3] = vx; d[j + 4] = vy; d[j + 5] = vz;
    d[j + 6] = life; d[j + 7] = life; d[j + 8] = size; d[j + 9] = grow; d[j + 10] = grav; d[j + 11] = drag;
    const a = C(c0), b = C(c1); this.c.set([a.r, a.g, a.b, b.r, b.g, b.b], i * 6);
  }
  update(dt) {
    const d = this.d, c = this.c, m = this._m;
    for (let i = 0; i < this.n; i++) {
      const j = i * 12;
      if (d[j + 6] <= 0) continue;
      d[j + 6] -= dt;
      if (d[j + 6] <= 0) { m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, m); continue; }
      const dr = Math.max(0, 1 - d[j + 11] * dt);
      d[j + 3] *= dr; d[j + 5] *= dr; d[j + 4] = d[j + 4] * dr + d[j + 10] * dt;
      d[j] += d[j + 3] * dt; d[j + 1] += d[j + 4] * dt; d[j + 2] += d[j + 5] * dt;
      if (d[j + 1] < 0.3 && d[j + 10] < 0) { d[j + 1] = 0.3; d[j + 4] *= -0.35; d[j + 3] *= 0.6; d[j + 5] *= 0.6; }
      d[j + 8] = Math.max(0.01, d[j + 8] + d[j + 9] * dt);
      const u = 1 - d[j + 6] / d[j + 7], sz = d[j + 8] * (u > 0.75 ? (1 - u) * 4 : 1);
      this._p.set(d[j], d[j + 1], d[j + 2]);
      m.compose(this._p, this._q, this._s.set(sz, sz, sz));
      this.mesh.setMatrixAt(i, m);
      const k = i * 6;
      this._c.setRGB(c[k] + (c[k + 3] - c[k]) * u, c[k + 1] + (c[k + 4] - c[k + 1]) * u, c[k + 2] + (c[k + 5] - c[k + 2]) * u);
      this.mesh.setColorAt(i, this._c);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the battle
const HERO_CAM = { x: 0, y: 60, z: 150, lx: 0, ly: 27, lz: 0 };
const HOME = { axiom: [-32, 8, 1], buzzbolt: [-56, -12, 1], megalith: [18, -10, -1], skyshriek: [54, -30, -1], cyclox: [80, -8, -1], reverb: [44, 20, -1] };
// where each tape lives once deployed. orbit: [cx, cz, rx, rz, height, speed, phase]
const POST = {
  kestrel: { orbit: [2, -4, 62, 20, 36, 0.45, 0.4] },
  echo: { orbit: [44, 20, 18, 12, 30, 1.1, 2.0] },
  shade: { ground: [12, 36], patrol: [30, 40] },
  riff: { ground: [62, 34] },
};

export class Battle {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas; this.hooks = hooks;
    this.renderer = makeRenderer(canvas, { shadows: true });
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG, 190, 600);
    this.scene.background = new THREE.Color(FOG);
    this.camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
    this.tw = new Tweens();
    this.t = 0; this.events = []; this.mode = 'idle'; this.active = true;
    this.cam = { ...HERO_CAM }; this.shake = 0; this.mx = 0; this.my = 0; this.px = 0; this.py = 0; this.scroll = 0; this.parallax = 0; this.k = 1;
    this.fxT = 0;

    const hemi = new THREE.HemisphereLight(0xa6b0ff, 0x6a3848, 1.85);
    const sun = new THREE.DirectionalLight(0xffd2ac, 2.7);
    sun.position.set(-0.45, 0.8, 0.9).multiplyScalar(260);
    sun.castShadow = true;
    const sc = sun.shadow.camera; sc.left = -135; sc.right = 135; sc.top = 100; sc.bottom = -100; sc.near = 10; sc.far = 700;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
    const rim = new THREE.DirectionalLight(0xff5ad1, 1.2); rim.position.set(0.3, 0.35, -1);
    this.scene.add(hemi, sun, sun.target, rim);

    this.skyBits = sky(this.scene);
    this.scene.add(buildGround());
    const under = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshBasicMaterial({ color: FOG }));
    under.rotation.x = -PI / 2; under.position.y = -7; this.scene.add(under);
    props(this.scene);
    this.fires = [[-98, 8, -34], [-84, 6, -40], [40, 1, -50], [-116, 1, 30], [140, 1, -30]];

    // the six bots, then Reverb's tapes
    this.bots = {}; this.list = []; this.mlist = [];
    for (const id of ORDER) {
      const b = new Bot(getSpec(id));
      b.side = HOME[id][2] > 0 ? 'hero' : 'villain';
      this.scene.add(b.root); this.bots[id] = b; this.list.push(b);
    }
    for (const id of MINIS) {
      const b = new Bot(getSpec(id));
      b.side = 'villain'; b.mini = true; b.orbiting = false; b.blend = 1; b.from = new V3();
      this.scene.add(b.root); this.bots[id] = b; this.mlist.push(b);
    }
    this.all = this.list.concat(this.mlist);

    // fx pools
    this.parts = new Particles(this.scene);
    this.bolts = [];
    for (let i = 0; i < 44; i++) {
      const mesh = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }));
      const core = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }));
      core.scale.set(0.45, 0.45, 1.02); mesh.add(core); mesh.visible = false; this.scene.add(mesh);
      this.bolts.push({ mesh, on: false, from: new V3(), to: new V3(), t: 0, dur: 1, cb: null });
    }
    this.flashes = [];
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffa860, 0, 160, 1.4); this.scene.add(l); this.flashes.push(l); }
    this.flashI = 0;

    this.ray = new THREE.Raycaster(); this._v = new V3(); this._v2 = new V3();
    this.resize();
    this.settle(false);
    this.last = performance.now();
    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);
  }

  // ---- scheduling
  at(t, fn) { this.events.push({ t, fn }); }
  after(d, fn) { this.events.push({ t: this.t + d, fn }); }
  _runEvents() {
    const ev = this.events;
    for (let i = 0; i < ev.length; i++) {
      if (ev[i].t <= this.t) { const e = ev[i]; ev.splice(i, 1); i--; e.fn(); if (ev !== this.events) return; }
    }
  }
  reset() {
    this.events = []; this.tw.clear(); this.t = 0; this.shake = 0;
    for (const b of this.all) {
      b.setMode('robot'); b.locked = false; b.moving = 0; b.dust = false; b.spin = 0;
      for (const k in b.a) b.a[k] = 0;
      b.root.rotation.set(0, 0, 0); b.root.visible = true;
      if (b.mini) { b.orbiting = false; b.blend = 1; }
    }
    for (const b of this.bolts) { b.on = false; b.mesh.visible = false; }
  }

  // ---- camera
  camSet(c) { Object.assign(this.cam, c); }
  camTo(c, dur, e = ease.io) { this.tw.kill(this.cam); this.tw.to(this.cam, c, dur, e); }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.w = w; this.h = h;
    this.camera.aspect = w / h;
    this.k = clamp(1.62 / this.camera.aspect, 1, 2.3);
    this.camera.updateProjectionMatrix();
  }

  // ---- actions
  face(bot, x, z, dur = 0.2) {
    const r = bot.root.rotation, ty = Math.atan2(x - bot.root.position.x, z - bot.root.position.z);
    let d = ty - r.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.tw.kill(r); this.tw.to(r, { y: r.y + d }, dur);
  }
  drive(bot, x, z, dur, e = ease.io) {
    this.face(bot, x, z, 0.18);
    bot.moving = 1; bot.dust = true;
    if (bot.mode === 'robot') this.tw.to(bot.a, { walk: 1 }, 0.2);
    this.tw.kill(bot.root.position);
    this.tw.to(bot.root.position, { x, z }, dur, e);
    this.after(dur, () => { bot.moving = 0; bot.dust = false; this.tw.to(bot.a, { walk: 0 }, 0.2); });
  }
  fly(bot, a, b, c, dur, e = ease.io) {
    const p = bot.root.position;
    let ly = bot.root.rotation.y;
    this.tw.kill(p); this.tw.kill(bot.root.rotation);
    this.tw.run(dur, (u) => {
      const v = 1 - u;
      const x = v * v * a[0] + 2 * v * u * b[0] + u * u * c[0], y = v * v * a[1] + 2 * v * u * b[1] + u * u * c[1], z = v * v * a[2] + 2 * v * u * b[2] + u * u * c[2];
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > 1e-4) {
        const yaw = Math.atan2(dx, dz); let dy = yaw - ly; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        ly += dy; bot.root.rotation.y = ly; bot.a.bank = clamp(-dy * 9, -1.1, 1.1) * 0.5 + bot.a.bank * 0.5;
      }
      p.set(x, y, z);
    }, e);
  }
  bolt(from, to, color, size = 1, cb = null, speed = 320) {
    const b = this.bolts.find((q) => !q.on); if (!b) { if (cb) cb(); return; }
    b.on = true; b.from.copy(from); b.to.copy(to); b.t = 0; b.dur = Math.max(0.05, from.distanceTo(to) / speed); b.cb = cb;
    b.mesh.material.color.set(color);
    b.mesh.scale.set(0.8 * size, 0.8 * size, 8 * size);
    b.mesh.position.copy(from); b.mesh.lookAt(to); b.mesh.visible = true;
  }
  explode(p, power = 1, color = 0xffa860, shake = true) {
    const P = this.parts, n = Math.round(26 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, s = rand(10, 46) * Math.sqrt(power);
      P.spawn(p.x, p.y + 1, p.z, Math.cos(a) * s, rand(14, 54) * Math.sqrt(power), Math.sin(a) * s, rand(0.5, 1.2), rand(0.45, 1.3) * Math.min(power, 1.8),
        pick([0xfff2b0, 0xffc24a, 0xff8a3a, color]), pick([0xff4a2a, 0x3a2a30, 0x241c22]), -90);
    }
    for (let i = 0; i < Math.round(9 * power); i++)
      P.spawn(p.x + rand(-3, 3), p.y + rand(1, 5), p.z + rand(-3, 3), rand(-5, 5), rand(8, 18), rand(-5, 5), rand(1.1, 2.2), rand(0.8, 1.6) * Math.min(power, 2), 0x6a5560, 0x1c161c, 3, 1.0, 0.6);
    const l = this.flashes[this.flashI++ % this.flashes.length];
    l.color.set(color); l.position.set(p.x, p.y + 6, p.z + 4); l.intensity = 2600 * power;
    if (shake) this.shake = Math.min(7, this.shake + 1.5 * power);
  }
  flinch(bot) {
    this.tw.run(0.45, (u) => { bot.a.flinch = 1 - u; }, ease.out);
    const p = bot.root.position;
    for (let i = 0; i < 12; i++) this.parts.spawn(p.x, p.y + bot.spec.h * 0.6, p.z, rand(-22, 22), rand(8, 30), rand(-22, 22), rand(0.3, 0.7), rand(0.35, 0.8), 0xffffff, 0xffc24a, -80);
  }
  shoot(bot, tgt, { hit = true, power = 1 } = {}) {
    if (bot.busy || !bot.root.visible) return;
    const isBot = !!tgt.spec;
    const tp = isBot ? tgt.root.position.clone() : tgt.clone();
    if (isBot) { if (hit) tp.y += tgt.mode === 'robot' ? tgt.spec.h * 0.62 : 4; else { tp.x += rand(-12, 12); tp.z += rand(-9, 9); tp.y = 0.5; } }
    if (!bot.orbiting) this.face(bot, tp.x, tp.z, 0.14);
    if (bot.mode === 'robot') {
      const sp = bot.root.position, dist = Math.hypot(tp.x - sp.x, tp.z - sp.z);
      bot.a.pitch = Math.atan2(tp.y - bot.spec.h * 0.75, dist);
      this.tw.to(bot.a, { aim: 1 }, 0.16, ease.out);
    }
    const sz = bot.mini ? 0.6 : 1;
    this.after(0.22, () => {
      if (bot.busy) return;
      const from = bot.getMuzzle(new V3());
      this.bolt(from, tp, bot.spec.laser, sz * (1 + (power - 1) * 0.6), () => {
        this.explode(tp, (hit ? 0.55 : 0.9) * power * sz, bot.spec.laser);
        if (hit && isBot && !tgt.busy) this.flinch(tgt);
      });
      for (let i = 0; i < 6; i++) this.parts.spawn(from.x, from.y, from.z, rand(-8, 8), rand(-4, 10), rand(-8, 8), 0.25, 0.6, 0xffffff, bot.spec.laser, 0);
      bot.a.recoil = 1; this.tw.to(bot.a, { recoil: 0 }, 0.28, ease.out);
      this.after(0.4, () => { if (bot.a.flinch < 0.05) this.tw.to(bot.a, { aim: 0 }, 0.3); });
    });
  }
  sonic(bot, big = 1) {
    const p = bot.root.position;
    for (let r = 0; r < 3; r++) this.after(r * 0.24, () => {
      const n = Math.round(64 * big);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2;
        this.parts.spawn(p.x + Math.cos(a) * 6, p.y + 7 + (i % 2) * 1.5, p.z + Math.sin(a) * 6, Math.cos(a) * 82 * big, 0, Math.sin(a) * 82 * big, 1.0, 1.1, r % 2 ? 0xff5ad1 : 0x5cf2ff, 0x4d2a8a, 0, -0.4, 0.25);
      }
      this.shake = Math.min(6, this.shake + 1.4);
    });
    this.after(0.75, () => { for (const b of this.list) if (b.side !== bot.side && !b.busy && b.mode === 'robot') this.flinch(b); });
  }
  dustPuff(p, n = 20) {
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2; this.parts.spawn(p.x, 1, p.z, Math.cos(a) * rand(8, 26), rand(3, 12), Math.sin(a) * rand(8, 26), rand(0.6, 1.2), rand(0.5, 1.1), 0x8a7480, 0x40323d, 2, 0.7, 1.5); }
  }

  // ---- Reverb's tapes
  /** pop a cassette out of Reverb's deck, fling it up, and let it transform in mid-air */
  eject(b, i) {
    const R = this.bots.reverb.root.position, post = POST[b.id];
    this.tw.kill(b.root.position); this.tw.kill(b.root.rotation); this.tw.kill(b);
    b.setMode('vehicle'); b.root.visible = true; b.orbiting = false; b.locked = true; b.spin = 0;
    b.root.position.set(R.x, R.y + 7, R.z); b.root.rotation.set(0, 0, 0);
    for (let k = 0; k < 14; k++) this.parts.spawn(R.x + rand(-5, 5), R.y + 15, R.z, rand(-10, 10), rand(10, 30), rand(-6, 6), rand(0.3, 0.6), 0.5, 0xffffff, b.spec.laser, -40);
    const apex = new V3(R.x + [-20, 18, -9, 8][i], [33, 27, 25, 37][i], R.z + [6, 10, 14, 4][i]);
    this.tw.to(b.root.position, { y: R.y + 16 }, 0.22, ease.out);
    this.after(0.24, () => {
      const p0 = b.root.position.clone();
      b.spin = 13;
      this.tw.run(0.5, (u) => {
        b.root.position.set(lerp(p0.x, apex.x, u), lerp(p0.y, apex.y, ease.out(u)), lerp(p0.z, apex.z, u));
        b.root.rotation.x = u * PI * 2;
      });
    });
    this.after(0.76, () => {
      b.spin = 0; b.root.rotation.set(0, -0.9, 0);
      b.transform('robot', 0.7);
      if (post.ground) {
        this.tw.to(b.root.position, { x: post.ground[0], y: 0, z: post.ground[1] }, 0.72, ease.in);
        this.after(0.72, () => { this.dustPuff(b.root.position, 12); this.face(b, -200, post.ground[1], 0.3); });
      }
    });
    this.after(1.5, () => {
      b.locked = false;
      if (post.orbit) { b.from.copy(b.root.position); b.blend = 0; b.orbiting = true; this.tw.to(b, { blend: 1 }, 1.0, ease.io); }
    });
  }
  _patrol(b) {
    if (this.mode !== 'live') return;
    const post = POST[b.id], p = b.root.position;
    if (!b.busy && !b.locked && b.mode === 'robot') {
      const far = Math.hypot(p.x - post.ground[0], p.z - post.ground[1]) > 4;
      const to = far ? post.ground : post.patrol;
      this.drive(b, to[0], to[1], 1.6);
      this.after(1.7, () => this.face(b, -200, to[1], 0.4));
    }
    this.after(rand(3.5, 6.5), () => this._patrol(b));
  }

  // ---- states
  settle(live = true) {
    this.reset();
    for (const id in HOME) {
      const b = this.bots[id], [x, z, dir] = HOME[id];
      b.root.position.set(x, 0, z); b.root.rotation.y = dir * PI / 2;
    }
    for (const b of this.mlist) {
      const post = POST[b.id];
      if (post.orbit) { b.orbiting = true; b.blend = 1; }
      else { b.root.position.set(post.ground[0], 0, post.ground[1]); b.root.rotation.y = -PI / 2; }
    }
    this.camSet(HERO_CAM);
    if (live) {
      this.mode = 'live'; this.parallax = 1;
      if (this.hooks.live) this.hooks.live();
      this.after(0.8, () => this._ambient());
      this.after(2.5, () => this._patrol(this.bots.shade));
    } else this.mode = 'idle';
  }

  playIntro() {
    this.settle(false);
    this.mode = 'intro'; this.parallax = 0;
    const { axiom: A, buzzbolt: Bz, megalith: M, skyshriek: Sk, cyclox: Cy, reverb: Rv } = this.bots;
    const H = this.hooks, at = (t, fn) => this.at(t, fn);
    const [rx, rz] = HOME.reverb;
    for (const b of this.mlist) { b.root.visible = false; b.orbiting = false; }
    Rv.setMode('vehicle'); Rv.root.position.set(rx, 170, rz); Rv.root.rotation.y = -0.25;

    // act 1: the wasteland, a firefight already under way, and something falling out of the sky
    this.camSet({ x: -30, y: 110, z: 250, lx: 20, ly: 4, lz: -10 });
    this.camTo({ x: rx - 26, y: 20, z: rz + 64, lx: rx, ly: 12, lz: rz }, 2.5);
    at(0.1, () => H.cinema && H.cinema(true));
    at(0.5, () => H.caption && H.caption('SECTOR 07 // THE IRON WASTES', 'Incoming transmission...', 2.0));
    at(0.5, () => this.shoot(M, A, { hit: false, power: 1.3 }));
    at(0.9, () => this.shoot(A, M, { hit: true }));
    at(1.2, () => this.shoot(Cy, Bz, { hit: false, power: 1.4 }));
    at(1.3, () => this.tw.to(Rv.root.position, { y: 0 }, 0.6, ease.in));
    at(1.9, () => { this.explode(new V3(rx, 0, rz), 1.4, 0x6d8bff); this.dustPuff(Rv.root.position, 34); this.sonic(Rv); });
    at(2.3, () => H.tag && H.tag(Rv, 2.0));

    // act 2: tapes, eject
    at(2.7, () => this.camTo({ x: rx - 30, y: 30, z: rz + 78, lx: rx - 2, ly: 17, lz: rz + 2 }, 2.6, ease.io));
    this.mlist.forEach((b, i) => {
      const t0 = 2.8 + i * 0.55;
      at(t0, () => this.eject(b, i));
      at(t0 + 1.3, () => H.tag && H.tag(b, 1.5));
    });
    at(3.6, () => H.caption && H.caption('TAPES: EJECT', 'Kestrel. Riff. Shade. Echo.', 2.2));

    // act 3: Reverb stands up and everyone opens fire
    at(5.5, () => { Rv.transform('robot', 1.0); this.face(Rv, -200, rz, 0.6); });
    at(5.8, () => this.camTo({ x: 0, y: 48, z: 140, lx: 0, ly: 18, lz: 0 }, 1.2));
    at(6.3, () => this.shoot(A, Rv, { hit: false, power: 1.2 }));
    at(6.4, () => this.shoot(Bz, M, { hit: true }));
    at(6.6, () => this.shoot(M, A, { hit: true, power: 1.2 }));
    at(6.7, () => this.shoot(Sk, Bz, { hit: false }));
    at(6.8, () => this.shoot(this.bots.riff, A, { hit: false }));
    at(6.9, () => this.shoot(Rv, A, { hit: true, power: 1.3 }));
    at(7.0, () => this.shoot(Cy, A, { hit: false, power: 1.5 }));
    at(7.3, () => { this.sonic(Rv, 1.3); this.explode(new V3(0, 14, 10), 3.2, 0xffffff); this.shake = 7; H.flash && H.flash(); });
    at(7.55, () => { H.cinema && H.cinema(false); this.settle(true); });
  }

  _ambient() {
    if (this.mode !== 'live') return;
    const shooters = this.list.concat([this.bots.riff, this.bots.kestrel]).filter((b) => !b.busy && !b.locked && b.mode === 'robot');
    if (shooters.length) {
      const s = pick(shooters), foes = (s.side === 'hero' ? this.all : this.list).filter((b) => b.side !== s.side && b.root.visible);
      const t = pick(foes);
      if (!s.mini && Math.random() < 0.14) this.special(s);
      else if (t) this.shoot(s, t, { hit: Math.random() < 0.45 && !t.locked, power: rand(0.8, 1.35) });
    }
    this.after(rand(0.6, 1.3), () => this._ambient());
  }
  special(b) {
    if (b.locked || b.busy) return;
    b.locked = true;
    const done = () => { b.locked = false; };
    const [hx, hz, dir] = HOME[b.id];
    if (b.mode === 'vehicle') { b.transform('robot', 0.9); this.after(1, done); return; }
    if (b.id === 'reverb') {
      b.transform('vehicle', 0.8);
      this.after(0.95, () => this.sonic(b));
      this.after(2.3, () => b.transform('robot', 0.8));
      this.after(3.2, done);
    } else if (b.id === 'skyshriek') {
      b.transform('vehicle', 0.8);
      this.tw.to(b.root.position, { y: 34 }, 0.9, ease.out);
      this.after(0.95, () => this.fly(b, [hx, 34, hz], [-150, 70, -60], [-40, 44, 30], 2.2, ease.io));
      this.after(1.9, () => this.shoot(b, this.bots.axiom, { hit: false, power: 1.3 }));
      this.after(2.5, () => this.shoot(b, this.bots.buzzbolt, { hit: false, power: 1.3 }));
      this.after(3.2, () => this.fly(b, [-40, 44, 30], [90, 80, 60], [hx, 34, hz], 2.2, ease.io));
      this.after(5.45, () => { this.tw.to(b.root.rotation, { y: dir * PI / 2 }, 0.3); b.a.bank = 0; b.transform('robot', 0.9); this.tw.to(b.root.position, { y: 0 }, 0.9, ease.in); });
      this.after(6.4, () => { this.dustPuff(b.root.position); done(); });
    } else {
      const nx = hx + rand(-12, 12) + dir * 8, nz = clamp(hz + rand(-12, 12), -24, 16);
      b.transform('vehicle', 0.8);
      this.after(0.9, () => this.drive(b, nx, nz, 1.1));
      this.after(2.1, () => { b.transform('robot', 0.8); this.face(b, dir * 200, nz, 0.4); });
      this.after(4.2 + rand(0, 3), () => { if (b.busy) return done(); this.drive(b, hx, hz, 1.4); this.after(1.5, () => { this.face(b, dir * 200, hz, 0.3); done(); }); });
    }
  }

  // ---- user interaction
  _ndc(cx, cy) { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
  botAt(cx, cy) {
    this.ray.setFromCamera(this._ndc(cx, cy), this.camera);
    const hit = this.ray.intersectObjects(this.all.filter((b) => b.root.visible).map((b) => b.hit), false)[0];
    return hit ? hit.object.userData.bot : null;
  }
  groundAt(cx, cy) {
    this.ray.setFromCamera(this._ndc(cx, cy), this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    if (d.y >= -0.01) return null;
    const t = -o.y / d.y; if (t > 520) return null;
    return new V3(o.x + d.x * t, 0.5, o.z + d.z * t);
  }
  poke(bot) {
    if (this.mode !== 'live' || bot.busy || bot.locked) return false;
    bot.transform(null, bot.mini ? 0.8 : 1.0);
    if (this.hooks.tag) this.hooks.tag(bot, 2.2);
    return true;
  }
  strike(p) {
    if (this.mode !== 'live') return;
    const free = this.list.filter((b) => !b.busy && !b.locked && b.root.position.distanceTo(p) > 26);
    if (free.length) this.shoot(pick(free), p, { hit: false, power: 1.5 });
  }
  screenOf(bot, out) {
    const v = this._v.copy(bot.root.position);
    v.y += (bot.mode === 'vehicle' && !bot.busy ? (bot.mini ? 8 : 16) : bot.spec.h) + (bot.mini ? 3 : 5);
    v.project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (-v.y * 0.5 + 0.5) * this.h; out.vis = v.z < 1;
    return out;
  }

  // ---- loop
  _frame(now) {
    requestAnimationFrame(this._frame);
    const dt = Math.min((now - this.last) / 1000, 0.1); this.last = now;
    if (!this.active || document.hidden) return;
    this.tick(dt);
  }
  tick(dt) {
    this.t += dt;
    this._runEvents();
    this.tw.update(dt);
    const P = this.parts;

    // tapes on patrol in the air
    for (const b of this.mlist) {
      if (!b.root.visible) continue;
      const o = POST[b.id].orbit;
      if (o && b.orbiting) {
        const a = o[6] + this.t * o[5], p = b.root.position;
        const x = o[0] + Math.cos(a) * o[2], z = o[1] + Math.sin(a) * o[3], y = o[4] + Math.sin(a * 2) * 3;
        if (b.blend < 1) p.set(lerp(b.from.x, x, b.blend), lerp(b.from.y, y, b.blend), lerp(b.from.z, z, b.blend)); else p.set(x, y, z);
        b.root.rotation.set(0, Math.atan2(-Math.sin(a) * o[2], Math.cos(a) * o[3]), 0);
        b.a.bank = -0.3;
      }
      if (!b.locked) b.spin = b.mode === 'vehicle' ? 2.4 : 0;
    }

    for (const b of this.all) {
      if (!b.root.visible) continue;
      b.update(dt);
      const p = b.root.position, veh = b.mode === 'vehicle';
      if (b.dust && veh && p.y < 1 && !b.spec.vehicle.hover && Math.random() < dt * 60) {
        const r = b.root.rotation.y;
        P.spawn(p.x - Math.sin(r) * 12 + rand(-4, 4), 1, p.z - Math.cos(r) * 12 + rand(-4, 4), rand(-4, 4), rand(3, 9), rand(-4, 4), rand(0.5, 1), rand(0.8, 1.6), 0x8a7480, 0x40323d, 1, 1.2, 1);
      }
      if (veh && b.spec.vehicle.air && p.y > 4 && Math.random() < dt * 80) {
        const r = b.root.rotation.y;
        P.spawn(p.x - Math.sin(r) * 15, p.y + 3.5, p.z - Math.cos(r) * 15, rand(-2, 2), rand(-2, 2), rand(-2, 2), 0.35, 1.0, 0xffe0a0, 0xff5a2a, 0, -2);
      }
    }

    // ambient fx: fires, smoke, sky tracers, distant flashes
    this.fxT += dt;
    if (this.fxT > 0.04) {
      this.fxT = 0;
      for (const [x, y, z] of this.fires) {
        for (let q = 0; q < 2; q++) P.spawn(x + rand(-3, 3), y, z + rand(-3, 3), rand(-2, 2), rand(12, 22), rand(-2, 2), rand(0.4, 0.8), rand(0.8, 1.7), 0xffd27a, 0xc2301c, 6, -1.2);
        if (Math.random() < 0.7) P.spawn(x + rand(-3, 3), y + 8, z + rand(-3, 3), rand(1, 5), rand(8, 14), rand(-2, 2), rand(2, 3.5), rand(0.9, 1.5), 0x4a3a48, 0x1a1420, 1.5, 0.8, 0.2);
      }
      if (Math.random() < 0.09) {
        const l = Math.random() < 0.5 ? 1 : -1, z = rand(-190, -110);
        this.bolt(this._v.set(-l * rand(200, 320), rand(20, 110), z), this._v2.set(l * rand(200, 320), rand(20, 110), z + rand(-30, 30)), pick([0xff5ad1, 0x6fd8ff, 0xff5a5a, 0xffe45c]), 1.6, null, 420);
      }
      if (Math.random() < 0.012) this.explode(this._v.set(rand(-220, 220), rand(4, 30), rand(-150, -95)), rand(1.5, 2.6), 0xffa860, false);
    }
    for (const c of this.skyBits.ships) c.position.x += dt * 4 * (c.position.z < -600 ? -1 : 1);
    this.skyBits.mm.rotation.y += dt * 0.02;

    for (const b of this.bolts) {
      if (!b.on) continue;
      b.t += dt;
      const u = b.t / b.dur;
      if (u >= 1) { b.on = false; b.mesh.visible = false; if (b.cb) b.cb(); continue; }
      b.mesh.position.lerpVectors(b.from, b.to, u);
    }
    for (const l of this.flashes) l.intensity *= Math.exp(-dt * 9);
    P.update(dt);

    // camera
    const c = this.cam, k = this.k, live = this.mode === 'live';
    this.px += (this.mx * this.parallax - this.px) * Math.min(1, dt * 3);
    this.py += (this.my * this.parallax - this.py) * Math.min(1, dt * 3);
    this.shake *= Math.exp(-dt * 5.5);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    const drift = live ? Math.sin(this.t * 0.13) * 9 : 0, sc = this.scroll;
    const tall = (k - 1) * 22; // on narrow screens, lift the camera so the bots sit below the title
    this.camera.position.set(
      c.lx + (c.x - c.lx) * k + this.px * 12 + drift + sx,
      c.ly + (c.y - c.ly) * k - this.py * 5 + sc * 70 + sy + tall,
      c.lz + (c.z - c.lz) * k + sc * 30,
    );
    this.camera.lookAt(c.lx + this.px * 3 + sx * 0.5, c.ly - sc * 22 + sy * 0.5 + tall, c.lz);

    this.renderer.render(this.scene, this.camera);
    if (this.hooks.frame) this.hooks.frame(this);
  }
}
