// Original voxel bots. Each has a robot form (posable parts) and an alt form.
// Sketch space: x = left/right (mirrored around 0), y = up, z = forward, 1 unit = 1 sketch voxel.
// Every sketch is subdivided 3x by the engine; the `hd` callbacks then add fine detail in
// fine coordinates (= sketch coordinates * 3).
import { Vox } from './voxel.js';

const part = (pivot, fn, hd = null, opts = {}) => { const v = new Vox(pivot[0], pivot[1], pivot[2]); fn(v); return { pivot, vox: v, hd, ...opts }; };
const veh = (fn) => { const v = new Vox(); fn(v); return v; };

// ---- shared detail helpers (fine coordinates)
/** turn a square block into a round wheel with a hub on its outer face */
function wheel(f, X, Y0, Z0, w, size, hub = 0x8f96a3) {
  for (const s of [1, -1]) for (let i = 0; i < w; i++) {
    const xx = s > 0 ? X + i : -X - 1 - i;
    for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) {
      const r = Math.hypot(a - (size - 1) / 2, b - (size - 1) / 2);
      if (r > size / 2 - 0.1) f.cut(xx, Y0 + a, Z0 + b);
      else if (i === w - 1) {
        if (r < size * 0.17) f.paint(xx, Y0 + a, Z0 + b, 1, 1, 1, 0x3a3d47);
        else if (r < size * 0.33) f.paint(xx, Y0 + a, Z0 + b, 1, 1, 1, hub);
      }
    }
  }
}
const knuckles = (f, s, X, Y, Zf, h = 5) => { f.scut(s, X + 2, Y + 1, Zf, 1, h, 1); f.scut(s, X + 5, Y + 1, Zf, 1, h, 1); };
/** inset a front panel one cell and tint its floor */
const inset = (f, s, X, Y, Zf, w, h, c) => { f.scut(s, X, Y, Zf, w, h, 1); f.spaint(s, X, Y, Zf - 1, w, h, 1, c); };

// ------------------------------------------------------------------ AXIOM (truck commander)
function axiom() {
  const R = 0xd3262c, R2 = 0xa51c23, B = 0x2548bd, B2 = 0x1a3492, S = 0xd0d5dd, M = 0x8f96a3, D = 0x262933, G = 0x9be7ff, G2 = 0xdaf6ff, Y = 0xffd85a;
  const leg = (s) => part([s * 3, 12, 0], (v) => {
    v.sbox(s, 1, 0, -3, 5, 2, 7, B2);
    v.sbox(s, 1, 2, -2, 5, 7, 5, B);
    v.sbox(s, 2, 3, 3, 3, 4, 1, S);
    v.sbox(s, 6, 2, -1, 1, 3, 3, D);
    v.sbox(s, 6, 6, -1, 1, 3, 3, D);
    v.sbox(s, 2, 9, -1, 3, 3, 3, S);
  }, (f) => {
    f.svent(s, 7, 11, 11, 7, 8, 1, 1);
    f.spaint(s, 4, 1, 11, 13, 3, 1, M);
    f.spaint(s, 20, 9, 0, 1, 3, 3, M); f.spaint(s, 20, 21, 0, 1, 3, 3, M);
    f.scut(s, 9, 28, 5, 3, 7, 1); f.spaint(s, 9, 28, 4, 3, 7, 1, M);
    f.spaint(s, 17, 16, -4, 1, 2, 8, S);
  });
  const arm = (s) => part([s * 9, 22, 0], (v) => {
    v.sbox(s, 7, 20, -2, 4, 4, 5, R);
    v.sbox(s, 7, 15, -2, 4, 5, 4, R);
    v.sbox(s, 7, 12, -2, 4, 3, 5, R2);
    v.sbox(s, 8, 10, -1, 3, 2, 3, B);
    v.sbox(s, 10, 21, -3, 1, 8, 1, S);
    if (s < 0) { v.sbox(s, 8, 5, 0, 2, 5, 2, D); v.sbox(s, 8, 4, 0, 2, 1, 2, M); }
  }, (f) => {
    f.svent(s, 32, 62, -4, 1, 7, 10, 1);
    inset(f, s, 23, 62, 8, 8, 7, R2);
    f.spaint(s, 22, 40, 8, 10, 1, 1, S);
    knuckles(f, s, 24, 30, 5, 4);
    f.spaint(s, 31, 86, -8, 1, 1, 1, D);
    if (s < 0) { f.spaint(s, 24, 20, 5, 6, 4, 1, M); f.spaint(s, 26, 12, 0, 2, 1, 6, G, true); }
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 12, 0], (v) => { v.box(-5, 12, -2, 10, 2, 4, S); v.box(-2, 12, 2, 4, 2, 1, B); }, (f) => { f.paint(-2, 37, 8, 4, 3, 1, Y); }),
    torso: part([0, 14, 0], (v) => {
      v.box(-4, 14, -2, 8, 3, 4, M);
      v.box(-3, 14, 2, 6, 3, 1, S);
      for (let x = -3; x < 3; x += 2) v.box(x, 14, 2, 1, 3, 1, D);
      v.box(-7, 17, -3, 14, 7, 6, R);
      v.box(-7, 17, 3, 14, 2, 1, S);
      v.mbox(4, 18, 3, 2, 1, 1, Y, true);
      v.box(-7, 19, 3, 14, 5, 1, R);
      v.mbox(1, 20, 3, 5, 3, 1, G, true);
      v.box(-6, 24, -2, 12, 1, 4, R2);
    }, (f) => {
      // windshield: silver frames, recessed glass, reflection streaks
      f.mpaint(2, 59, 11, 17, 1, 1, S); f.mpaint(2, 69, 11, 17, 1, 1, S); f.mpaint(2, 59, 11, 1, 11, 1, S); f.mpaint(18, 59, 11, 1, 11, 1, S);
      f.mcut(3, 60, 11, 15, 9, 1);
      for (let i = 0; i < 6; i++) { f.mpaint(5 + i, 67 - i, 10, 2, 1, 1, G2, true); f.mpaint(11 + i, 67 - i, 10, 1, 1, 1, G2, true); }
      // chevron crest between the windows
      f.paint(-1, 66, 11, 2, 1, 1, S); f.mpaint(1, 65, 11, 1, 1, 1, S); f.mpaint(2, 64, 11, 1, 1, 1, S); f.paint(-1, 62, 11, 2, 2, 1, S);
      for (const y of [43, 45, 47, 49]) f.cut(-9, y, 8, 18, 1, 1);
      f.mpaint(19, 54, 11, 2, 2, 1, 0xff8a2a, true);
      f.mvent(20, 57, -5, 1, 9, 8, 1);
      f.mbox(11, 75, -3, 6, 1, 6, D);
    }),
    head: part([0, 24, 0], (v) => {
      v.box(-1, 24, -1, 2, 1, 2, D);
      v.box(-2, 25, -2, 4, 4, 5, B);
      v.box(-1, 25, 2, 2, 2, 1, S);
      v.set(-2, 27, 2, G, true); v.set(1, 27, 2, G, true);
      v.box(-1, 29, 0, 2, 1, 3, B2);
      v.box(-1, 30, 1, 2, 1, 1, S);
      v.mbox(2, 26, -1, 1, 5, 1, B);
    }, (f) => {
      f.mpaint(3, 81, 6, 3, 3, 3, B); f.mcut(5, 81, 8, 1, 3, 1);
      f.mpaint(1, 81, 8, 4, 2, 1, G, true);
      f.paint(-5, 83, 8, 10, 1, 1, B2);
      f.paint(-4, 75, 8, 8, 6, 1, S);
      f.cut(-3, 77, 8, 6, 1, 1); f.cut(-3, 79, 8, 6, 1, 1);
      f.mpaint(6, 90, -3, 3, 3, 3, S);
      f.mbox(6, 78, 0, 1, 4, 4, 0x8f96a3);
    }, { seams: false }),
    armL: arm(1), armR: arm(-1),
  };
  const vehicle = veh((v) => {
    const T = 0x1c1d23;
    v.box(-5, 2, -16, 10, 2, 28, D);
    for (const z of [7, -8, -13]) v.mbox(5, 0, z, 2, 4, 4, T);
    v.box(-7, 3, 3, 14, 12, 10, R);
    v.box(-7, 2, 12, 14, 2, 2, S);
    v.box(-3, 5, 12, 6, 4, 1, S);
    v.mbox(4, 5, 12, 2, 2, 1, Y, true);
    v.mbox(1, 10, 12, 5, 3, 1, G, true);
    v.box(-6, 15, 4, 12, 1, 8, R2);
    for (const x of [-5, -2, 1, 4]) v.set(x, 15, 11, Y, true);
    v.box(-7, 10, 6, 1, 3, 4, G, true); v.box(6, 10, 6, 1, 3, 4, G, true);
    v.box(-7, 7, 3, 1, 1, 9, S); v.box(6, 7, 3, 1, 1, 9, S);
    v.mbox(7, 4, 3, 1, 14, 1, S);
    v.box(-6, 4, -16, 12, 4, 19, B);
    v.box(-5, 8, -15, 10, 1, 16, M);
    v.box(-2, 9, -6, 4, 1, 5, S);
    v.mbox(4, 5, -17, 2, 1, 1, 0xff3030, true);
  });
  const vhd = (f) => {
    for (const z of [21, -24, -39]) wheel(f, 15, 0, z, 6, 12);
    f.vent(-9, 15, 38, 18, 12, 1, 1);
    f.mpaint(2, 29, 38, 17, 1, 1, S); f.mpaint(2, 39, 38, 17, 1, 1, S); f.mpaint(2, 29, 38, 1, 11, 1, S); f.mpaint(18, 29, 38, 1, 11, 1, S);
    f.mcut(3, 30, 38, 15, 9, 1);
    for (let i = 0; i < 6; i++) f.mpaint(5 + i, 37 - i, 37, 2, 1, 1, G2, true);
    f.mcut(20, 30, 18, 1, 9, 12); f.mpaint(20, 12, 17, 1, 17, 1, R2); f.mpaint(20, 24, 13, 1, 1, 3, S);
    f.mbox(18, 6, 2, 3, 5, 14, M); f.mvent(20, 7, 3, 1, 3, 12, 2);
    f.vent(-14, 26, -44, 28, 1, 46, 2);
    f.mpaint(21, 52, 9, 3, 2, 3, D);
    f.paint(-21, 6, 41, 42, 1, 1, M);
  };
  return {
    id: 'axiom', name: 'AXIOM', faction: 'vanguard', role: 'Vanguard Commander', alt: 'Long-haul truck',
    h: 31, hit: [22, 31, 12], laser: 0x6fd8ff, aimArm: 'armR', muzzle: { part: 'armR', at: [-9, 3.5, 1] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 7, 15] },
  };
}

// ------------------------------------------------------------------ BUZZBOLT (compact scout)
function buzzbolt() {
  const Y = 0xf7c41f, Y2 = 0xd9a310, D = 0x23252d, S = 0xcfd4dc, M = 0x8f96a3, G = 0x8fe6ff, G2 = 0xd8f7ff, W = 0xfff6c8, T = 0x1c1d23;
  const leg = (s) => part([s * 3, 9, 0], (v) => {
    v.sbox(s, 1, 0, -2, 4, 2, 6, Y2);
    v.sbox(s, 1, 2, -2, 4, 4, 4, Y);
    v.sbox(s, 5, 2, -1, 1, 3, 3, T);
    v.sbox(s, 1, 6, -1, 3, 3, 3, D);
  }, (f) => {
    f.spaint(s, 17, 9, 0, 1, 3, 3, M);
    f.svent(s, 5, 8, 5, 8, 7, 1, 1);
    f.spaint(s, 4, 1, 11, 10, 2, 1, D);
  });
  const arm = (s) => part([s * 6, 15, 0], (v) => {
    v.sbox(s, 5, 13, -2, 3, 4, 4, Y);
    v.sbox(s, 8, 13, -1, 1, 3, 3, T);
    v.sbox(s, 5, 9, -1, 3, 4, 3, Y2);
    v.sbox(s, 5, 7, -1, 3, 2, 3, D);
    if (s < 0) { v.sbox(s, 6, 4, 0, 1, 3, 1, M); }
  }, (f) => {
    f.spaint(s, 26, 42, 0, 1, 3, 3, M);
    knuckles(f, s, 15, 21, 5, 4);
    inset(f, s, 17, 41, 5, 5, 7, Y2);
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 9, 0], (v) => { v.box(-4, 9, -2, 8, 2, 4, D); }),
    torso: part([0, 11, 0], (v) => {
      v.box(-5, 11, -2, 10, 6, 5, Y);
      v.box(-5, 11, 2, 10, 1, 1, S);
      v.mbox(3, 12, 2, 2, 1, 1, W, true);
      v.box(-3, 14, 2, 6, 2, 1, G, true);
      v.box(-4, 12, -4, 8, 6, 2, Y2);
      v.box(-3, 14, -5, 6, 3, 1, D);
    }, (f) => {
      f.paint(-10, 41, 8, 20, 1, 1, D); f.paint(-10, 48, 8, 20, 1, 1, D); f.mpaint(9, 41, 8, 1, 8, 1, D);
      f.cut(-9, 42, 8, 18, 6, 1);
      for (let i = 0; i < 4; i++) f.paint(-6 + i, 46 - i, 7, 2, 1, 1, G2, true);
      f.vent(-6, 36, 8, 12, 3, 1, 0);
      f.mpaint(1, 39, 8, 2, 2, 1, D);
      f.mpaint(9, 36, 8, 1, 3, 1, M);
    }),
    head: part([0, 17, 0], (v) => {
      v.box(-2, 17, -2, 4, 4, 5, Y);
      v.box(-2, 17, 2, 4, 2, 1, S);
      v.set(-2, 18, 2, G, true); v.set(1, 18, 2, G, true);
      v.mbox(2, 20, -1, 1, 2, 1, Y2);
      v.box(-1, 21, -1, 2, 1, 2, Y2);
    }, (f) => {
      f.mpaint(3, 54, 6, 3, 3, 3, S); f.mcut(5, 54, 8, 1, 3, 1);
      f.mpaint(1, 54, 8, 4, 2, 1, G, true);
      f.paint(-2, 52, 8, 4, 1, 1, D);
      f.paint(-5, 57, 8, 10, 1, 1, Y2);
    }, { seams: false }),
    armL: arm(1), armR: arm(-1),
  };
  const vehicle = veh((v) => {
    v.box(-5, 1, -10, 10, 4, 20, Y);
    v.cut(-5, 4, 9, 10, 1, 1); v.cut(-5, 4, -10, 10, 1, 1);
    v.box(-4, 5, -6, 8, 4, 10, Y);
    v.cut(-4, 8, 3, 8, 1, 1); v.cut(-4, 8, -6, 8, 1, 1);
    v.box(-3, 6, 3, 6, 2, 1, G, true);
    v.box(-3, 6, -6, 6, 2, 1, G, true);
    v.box(-4, 6, -4, 1, 2, 6, G, true); v.box(3, 6, -4, 1, 2, 6, G, true);
    v.mbox(2, 2, 9, 2, 2, 1, W, true);
    v.box(-5, 1, 9, 10, 1, 1, S); v.box(-5, 1, -10, 10, 1, 1, S);
    v.mbox(2, 3, -10, 2, 1, 1, 0xff3030, true);
    v.box(-1, 4, 4, 2, 1, 5, D);
    v.box(-1, 8, -5, 2, 1, 8, D);
    for (const z of [4, -7]) v.mbox(4, 0, z, 2, 3, 3, T);
  });
  const vhd = (f) => {
    for (const z of [12, -21]) wheel(f, 12, 0, z, 6, 9, 0xcfd4dc);
    f.cut(-9, 18, 11, 18, 6, 1); f.cut(-9, 18, -18, 18, 6, 1); f.mcut(11, 18, -12, 1, 6, 18);
    for (let i = 0; i < 4; i++) f.paint(-6 + i, 22 - i, 10, 2, 1, 1, G2, true);
    f.mpaint(14, 5, -4, 1, 9, 1, Y2); f.mpaint(14, 5, -16, 1, 9, 1, Y2); f.mpaint(14, 11, -8, 1, 1, 3, D);
    f.mpaint(10, 21, -3, 1, 3, 1, Y2);
    f.vent(-4, 6, 29, 8, 3, 1, 0);
    f.mbox(12, 16, 6, 2, 2, 2, Y2);
  };
  return {
    id: 'buzzbolt', name: 'BUZZBOLT', faction: 'vanguard', role: 'Vanguard Scout', alt: 'Compact car',
    h: 22, hit: [18, 22, 10], laser: 0xffe45c, aimArm: 'armR', muzzle: { part: 'armR', at: [-6.5, 3.5, 0.5] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 3, 11] },
  };
}

// ------------------------------------------------------------------ REVERB (boombox comms officer)
function reverb() {
  const B = 0x2a3a9c, B2 = 0x1c2870, S = 0xc4c9d4, M = 0x8f96a3, D = 0x1e2029, GO = 0xe2b23a, GL = 0x7fe9ff, GL2 = 0xd2f8ff, RD = 0xff4646, GR = 0x54ff8f, CR = 0xf2efe6;
  // the tape door: recessed glass, two hubs, label strip with a little equaliser
  const door = (f, x0, y0, z, w, h) => {
    f.cut(x0, y0, z, w, h, 1);
    const g = z - 1;
    for (let i = 0; i < h - 3; i++) { f.paint(x0 + 2 + i, y0 + h - 2 - i, g, 3, 1, 1, GL2, true); f.paint(x0 + w - 9 + i, y0 + h - 2 - i, g, 2, 1, 1, GL2, true); }
    f.paint(x0, y0, g, w, 3, 1, CR); f.paint(x0, y0 + 3, g, w, 1, 1, RD);
    for (let i = 0; i * 3 + 2 < w - 2; i++) f.paint(x0 + 2 + i * 3, y0, g, 1, 1 + ((i * 7) % 3), 1, D);
    const cy = y0 + Math.floor(h / 2) + 1;
    for (const cx of [x0 + Math.round(w * 0.25), x0 + w - 1 - Math.round(w * 0.25)]) {
      f.paint(cx - 2, cy - 2, g, 5, 5, 1, D);
      f.paint(cx - 2, cy - 2, g, 1, 1, 1, GL, true); f.paint(cx + 2, cy - 2, g, 1, 1, 1, GL, true); f.paint(cx - 2, cy + 2, g, 1, 1, 1, GL, true); f.paint(cx + 2, cy + 2, g, 1, 1, 1, GL, true);
      f.paint(cx - 1, cy, g, 3, 1, 1, CR); f.paint(cx, cy - 1, g, 1, 3, 1, CR);
    }
  };
  const leg = (s) => part([s * 3, 12, 0], (v) => {
    v.sbox(s, 1, 0, -3, 5, 2, 7, B2);
    v.sbox(s, 1, 2, -2, 5, 7, 5, B);
    v.sbox(s, 2, 6, 3, 3, 2, 1, S);
    v.sbox(s, 2, 9, -1, 3, 3, 3, S);
  }, (f) => {
    f.svent(s, 6, 8, 8, 9, 8, 1, 1);
    f.spaint(s, 4, 1, 11, 13, 3, 1, M);
    f.spaint(s, 17, 10, -4, 1, 14, 2, S);
    f.spaint(s, 9, 20, 11, 3, 2, 1, D);
    f.scut(s, 9, 28, 5, 3, 7, 1); f.spaint(s, 9, 28, 4, 3, 7, 1, M);
  });
  const arm = (s) => part([s * 9, 21, 0], (v) => {
    v.sbox(s, 7, 19, -2, 4, 4, 5, B);
    v.sbox(s, 7, 14, -2, 4, 5, 4, S);
    v.sbox(s, 7, 10, -2, 4, 4, 5, B);
    v.sbox(s, 8, 8, -1, 3, 2, 3, S);
    if (s > 0) { v.set(8, 12, 3, RD, true); v.set(9, 12, 3, GO); v.set(8, 11, 3, GR, true); }
  }, (f) => {
    f.svent(s, 32, 59, -4, 1, 7, 10, 1);
    inset(f, s, 23, 59, 8, 8, 7, B2);
    f.spaint(s, 24, 44, 5, 6, 10, 1, M);
    f.spaint(s, 22, 39, 8, 10, 1, 1, GO);
    knuckles(f, s, 24, 24, 5, 4);
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 12, 0], (v) => { v.box(-5, 12, -2, 10, 2, 4, B2); v.box(-2, 12, 2, 4, 2, 1, S); }, (f) => { f.paint(-1, 37, 8, 2, 3, 1, GO); }),
    torso: part([0, 14, 0], (v) => {
      v.box(-7, 14, -3, 14, 9, 6, B);
      v.box(-6, 15, 3, 12, 7, 1, GO);
      v.box(-5, 16, 3, 10, 5, 1, GL, true);
      v.box(-6, 14, 3, 12, 1, 1, S);
      // shoulder cannon
      v.box(-7, 23, -2, 3, 1, 3, S);
      v.box(-7, 24, -3, 3, 3, 9, M);
      v.box(-7, 24, 6, 3, 3, 1, D);
      v.set(-6, 25, 6, RD, true);
      v.box(4, 23, -2, 3, 1, 3, B2);
    }, (f) => {
      door(f, -15, 48, 11, 30, 15);
      // transport buttons under the door
      for (let x = -18; x < 18; x += 6) f.cut(x, 42, 11, 1, 3, 1);
      f.paint(-17, 42, 11, 5, 3, 1, RD, true); f.paint(-11, 42, 11, 5, 3, 1, GO); f.paint(7, 42, 11, 5, 3, 1, GO); f.paint(13, 42, 11, 5, 3, 1, GR, true);
      f.mvent(20, 52, -6, 1, 12, 10, 1);
      f.mpaint(16, 66, 8, 3, 1, 1, RD, true);
      f.paint(-21, 72, 2, 9, 9, 1, D); f.paint(-21, 72, 10, 9, 9, 1, D);
      f.cut(-18, 75, 19, 3, 3, 2);
      f.box(11, 72, -5, 9, 2, 8, B2); f.vent(12, 73, -4, 7, 1, 6, 0);
    }),
    head: part([0, 23, 0], (v) => {
      v.box(-2, 23, -2, 4, 5, 5, B);
      v.box(-1, 23, 2, 2, 2, 1, S);
      v.box(-2, 25, 2, 4, 1, 1, RD, true);
      v.mbox(2, 24, -1, 1, 3, 2, B2);
      v.box(-1, 28, -1, 2, 1, 3, B2);
    }, (f) => {
      f.mcut(5, 75, 8, 1, 3, 1);
      f.paint(-6, 77, 6, 12, 1, 3, B);
      f.paint(-4, 69, 8, 8, 5, 1, S);
      f.cut(-3, 70, 8, 6, 1, 1); f.cut(-3, 72, 8, 6, 1, 1);
      f.paint(-1, 79, 8, 2, 3, 1, GO);
      f.mvent(8, 73, -2, 1, 6, 4, 1);
    }, { seams: false }),
    armL: arm(1), armR: arm(-1),
  };
  const vehicle = veh((v) => {
    v.box(-11, 1, -3, 22, 12, 6, B);
    v.mbox(8, 0, -2, 2, 1, 4, D);
    v.box(-11, 1, 3, 22, 12, 1, B2);
    v.mbox(4, 2, 3, 6, 6, 1, S);
    v.box(-4, 2, 3, 8, 6, 1, GO);
    v.box(-3, 3, 3, 6, 4, 1, GL, true);
    v.box(-10, 9, 3, 6, 3, 1, D);
    for (let i = 0; i < 5; i++) { v.set(-10 + i, 10, 3, i < 3 ? GR : RD, true); v.set(-10 + i, 9, 3, i < 4 ? GR : RD, true); }
    v.box(4, 9, 3, 6, 3, 1, S); v.box(4, 9, 3, 6, 1, 1, M);
    v.box(-3, 9, 3, 6, 3, 1, M);
    v.mbox(7, 13, -1, 1, 2, 2, S);
    v.box(-8, 15, -1, 16, 1, 2, S);
    v.box(9, 13, -2, 1, 7, 1, M);
  });
  const vhd = (f) => {
    // speakers: bezel ring, mesh cone stepping inward, dust cap
    for (let a = 0; a < 18; a++) for (let b = 0; b < 18; b++) {
      const r = Math.hypot(a - 8.5, b - 8.5);
      for (const X of [12 + a, -13 - a]) {
        const Yc = 6 + b;
        if (r > 8.6) continue;
        if (r > 7.2) { f.paint(X, Yc, 11, 1, 1, 1, M); continue; }
        f.cut(X, Yc, 11);
        f.paint(X, Yc, 10, 1, 1, 1, (a + b) & 1 ? 0x2b2d38 : 0x17181d);
        if (r <= 5.4 && r > 2.6) { f.cut(X, Yc, 10); f.paint(X, Yc, 9, 1, 1, 1, (a + b) & 1 ? 0x22232c : 0x111217); }
        if (r <= 2.6) f.paint(X, Yc, 10, 1, 1, 1, r < 1.2 ? CR : S);
      }
    }
    door(f, -9, 9, 11, 18, 12);
    // top-loading tape slot, VU bars, tuner, transport keys
    f.cut(-16, 38, -3, 32, 1, 5); f.paint(-16, 37, -3, 32, 1, 5, D);
    for (let i = 0; i < 5; i++) f.cut(-28 + i * 3, 27, 11, 1, 9, 1);
    for (let x = 13; x < 29; x += 2) f.paint(x, 31, 11, 1, 2, 1, D);
    f.paint(13, 33, 11, 16, 1, 1, D); f.paint(21, 30, 11, 1, 5, 1, RD, true);
    for (let i = 0; i < 4; i++) { f.cut(-9 + i * 5 - 1, 27, 11, 1, 9, 1); }
    f.paint(-8, 28, 11, 3, 6, 1, RD, true); f.paint(-3, 28, 11, 3, 6, 1, GO); f.paint(2, 28, 11, 3, 6, 1, GO); f.paint(7, 28, 11, 2, 6, 1, CR);
    f.paint(-33, 36, 11, 66, 1, 1, S);
    f.mvent(32, 8, -6, 1, 24, 12, 1);
    f.vent(-12, 45, 2, 24, 3, 1, 0);
    f.mbox(27, 39, 0, 4, 2, 4, S);
    f.paint(27, 57, -6, 3, 3, 3, RD, true);
  };
  return {
    id: 'reverb', name: 'REVERB', faction: 'dominion', role: 'Dominion Comms Officer', alt: 'Boombox',
    h: 29, hit: [22, 29, 12], laser: 0xff5a5a, aimArm: null, muzzle: { part: 'torso', at: [-5.5, 25.5, 7.5] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 7, 5], hover: 2 },
  };
}

// ------------------------------------------------------------------ SKYSHRIEK (jet air commander)
function skyshriek() {
  const W = 0xdfe3ea, W2 = 0xb4bac6, R = 0xc8262c, B = 0x2a50b8, D = 0x2a2c36, O = 0xffa63a, O2 = 0xc9741a, F = 0xcfd3da, E = 0xff3b3b, MG = 0xff5ad1, GR = 0x54ff8f;
  const leg = (s) => part([s * 3, 13, 0], (v) => {
    v.sbox(s, 1, 0, -2, 4, 2, 6, B);
    v.sbox(s, 1, 2, -2, 4, 7, 4, W);
    v.sbox(s, 5, 2, -2, 1, 4, 3, W2);
    v.sbox(s, 2, 2, -3, 2, 3, 1, D);
    v.sbox(s, 2, 6, 2, 2, 2, 1, R);
    v.sbox(s, 1, 9, -1, 3, 4, 3, W2);
  }, (f) => {
    f.scut(s, 7, 7, -9, 4, 7, 2); f.spaint(s, 7, 7, -7, 4, 7, 1, O, true);
    f.svent(s, 4, 8, 5, 10, 8, 1, 1);
    f.spaint(s, 4, 1, 11, 10, 3, 1, 0x1d3a8a);
  });
  const arm = (s) => part([s * 8, 21, 0], (v) => {
    v.sbox(s, 6, 19, -2, 3, 4, 4, W);
    v.sbox(s, 6, 15, -1, 3, 4, 3, W2);
    v.sbox(s, 6, 11, -2, 3, 4, 4, W);
    v.sbox(s, 6, 9, -1, 3, 2, 3, B);
    v.sbox(s, 9, 10, -1, 2, 9, 2, W2);
    v.sbox(s, 9, 8, -1, 2, 2, 2, D);
    v.sbox(s, 9, 7, -1, 2, 1, 2, MG, true);
  }, (f) => {
    f.spaint(s, 27, 40, -3, 6, 1, 6, R); f.spaint(s, 27, 50, -3, 6, 1, 6, R);
    f.spaint(s, 18, 64, 5, 9, 2, 1, R);
    knuckles(f, s, 18, 27, 5, 4);
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 13, 0], (v) => { v.box(-4, 13, -2, 8, 2, 4, W2); v.box(-1, 13, 2, 2, 2, 1, R); }),
    torso: part([0, 15, 0], (v) => {
      v.box(-5, 15, -2, 10, 3, 4, W);
      v.box(-6, 18, -2, 12, 5, 5, W);
      v.box(-6, 21, -2, 12, 2, 5, R);
      v.box(-2, 16, 3, 4, 1, 1, W2);
      v.box(-2, 17, 3, 4, 4, 1, O, true);
      v.box(-1, 18, 4, 2, 2, 1, O, true);
      v.mbox(3, 23, -2, 3, 3, 4, W);
      v.mbox(3, 23, 2, 3, 3, 1, D);
      v.mbox(6, 17, -3, 4, 5, 1, W2);
      for (let y = 13; y <= 23; y++) {
        const edge = 11 + Math.floor((y - 13) * 0.5);
        for (let x = 9; x <= edge; x++) v.mset(x, y, -4, x === edge || x === edge - 2 ? R : W);
      }
    }, (f) => {
      f.mpaint(9, 69, 8, 9, 9, 1, W); f.mcut(10, 70, 7, 7, 7, 2);
      f.paint(-1, 51, 11, 2, 12, 1, O2, true); f.paint(-6, 57, 11, 12, 1, 1, O2, true); f.paint(-1, 54, 14, 2, 6, 1, O2, true);
      f.mvent(8, 56, 8, 8, 5, 1, 1);
      f.mpaint(15, 60, 8, 2, 2, 1, MG, true);
    }),
    head: part([0, 23, 0], (v) => {
      v.box(-2, 23, -2, 4, 4, 5, D);
      v.box(-2, 23, 2, 4, 2, 1, F);
      v.set(-2, 25, 2, E, true); v.set(1, 25, 2, E, true);
      v.box(-1, 27, -2, 2, 1, 4, D);
    }, (f) => {
      f.mcut(5, 75, 8, 1, 3, 1);
      f.paint(-6, 77, 6, 12, 1, 3, D);
      f.paint(-2, 71, 8, 5, 1, 1, 0x8a8f99);
      f.paint(-5, 69, 8, 10, 1, 1, 0xaab0bb);
      f.mvent(5, 76, -4, 1, 4, 8, 2);
    }, { seams: false }),
    armL: arm(1), armR: arm(-1),
  };
  const vehicle = veh((v) => {
    v.box(-2, 2, -12, 4, 3, 22, W);
    v.box(-1, 2, 10, 2, 3, 3, W);
    v.box(-1, 2, 13, 2, 2, 3, W2);
    v.box(-1, 3, 16, 2, 1, 2, D);
    v.box(-1, 5, 2, 2, 2, 6, O, true);
    v.cut(-1, 6, 7, 2, 1, 1); v.cut(-1, 6, 2, 2, 1, 1);
    v.mbox(2, 2, -10, 2, 3, 14, W2);
    v.mbox(2, 2, 4, 2, 3, 1, D);
    for (let x = 4; x <= 13; x++) {
      const zmax = Math.round(-(x - 4) * 0.7);
      for (let z = -9; z <= zmax; z++) v.mset(x, 3, z, x === 8 || x === 12 ? R : W);
    }
    v.mbox(4, 3, -14, 5, 1, 4, W);
    v.mbox(2, 5, -13, 1, 5, 5, W);
    v.mcut(2, 8, -9, 1, 2, 1); v.mcut(2, 9, -10, 1, 1, 1);
    v.mbox(2, 9, -13, 1, 1, 3, R);
    v.box(-2, 2, -13, 4, 3, 1, D);
    v.mbox(0, 3, -14, 2, 1, 1, O, true);
    v.mbox(7, 2, -6, 1, 1, 5, B);
    v.box(-2, 4, -8, 4, 1, 6, R);
  });
  const vhd = (f) => {
    f.paint(-3, 18, 6, 6, 1, 18, O2, true); f.paint(-3, 15, 13, 6, 6, 1, O2, true);
    f.mpaint(6, 6, 14, 6, 9, 1, W2); f.mcut(7, 7, 13, 4, 7, 2);
    f.paint(39, 9, -30, 3, 3, 9, GR, true); f.paint(-42, 9, -30, 3, 3, 9, E, true);
    f.mpaint(21, 6, -6, 3, 3, 3, E);
    f.vent(-5, 14, -22, 10, 1, 14, 2);
    f.mpaint(6, 22, -37, 3, 4, 9, R);
  };
  return {
    id: 'skyshriek', name: 'SKYSHRIEK', faction: 'dominion', role: 'Dominion Air Commander', alt: 'Strike jet',
    h: 28, hit: [26, 28, 10], laser: 0xff5ad1, aimArm: 'armR', muzzle: { part: 'armR', at: [-10, 6.5, 0] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 3, 18], air: true },
  };
}

// ------------------------------------------------------------------ CYCLOX (one-eyed scientist)
function cyclox() {
  const P = 0x6c33b8, P2 = 0x4a2284, P3 = 0x9463dc, D = 0x1b1924, YG = 0xffe14a, PK = 0xff7de9;
  const leg = (s) => part([s * 3, 13, 0], (v) => {
    v.sbox(s, 1, 0, -3, 5, 2, 7, P2);
    v.sbox(s, 1, 2, -2, 5, 7, 5, P);
    v.sbox(s, 2, 7, 3, 3, 2, 1, P3);
    v.sbox(s, 2, 9, -1, 3, 4, 3, P2);
  }, (f) => {
    f.svent(s, 6, 8, 8, 9, 10, 1, 1);
    f.spaint(s, 4, 1, 11, 13, 3, 1, P3);
    f.spaint(s, 17, 12, -3, 1, 10, 2, PK, true);
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 13, 0], (v) => { v.box(-5, 13, -2, 10, 2, 4, P2); v.box(-1, 13, 2, 2, 2, 1, P3); }),
    torso: part([0, 15, 0], (v) => {
      v.box(-4, 15, -2, 8, 2, 4, P2);
      v.box(-7, 17, -3, 14, 7, 6, P);
      v.box(-6, 18, 3, 12, 5, 1, P3);
      v.box(-4, 19, 3, 8, 3, 1, PK, true);
      v.box(-3, 24, -2, 6, 1, 3, P2);
      v.mbox(5, 24, -2, 2, 2, 3, P3);
      v.box(-3, 17, -5, 6, 6, 2, P2);
    }, (f) => {
      f.cut(-12, 57, 11, 24, 9, 1);
      f.mpaint(3, 57, 10, 2, 9, 1, P2); f.paint(-12, 61, 10, 24, 1, 1, P2);
      f.mvent(6, 51, 8, 12, 3, 1, 0);
      f.mvent(20, 55, -6, 1, 12, 10, 1);
      f.box(9, 57, -13, 14, 3, 3, P3); f.vent(10, 57, -13, 12, 1, 3, 0);
    }),
    head: part([0, 24, 0], (v) => {
      v.box(-1, 24, -1, 2, 1, 2, D);
      v.box(-2, 25, -2, 4, 4, 4, P2);
      v.box(-2, 25, 2, 4, 4, 1, D);
      v.box(-1, 26, 2, 2, 2, 1, YG, true);
      v.mbox(2, 27, -1, 1, 3, 1, P);
    }, (f) => {
      f.mcut(4, 75, 6, 2, 2, 3); f.mcut(4, 85, 6, 2, 2, 3);
      f.mpaint(2, 78, 8, 1, 1, 1, D); f.mpaint(2, 83, 8, 1, 1, 1, D);
      f.paint(-1, 80, 8, 2, 2, 1, 0xffffff, true);
      f.mpaint(6, 88, -3, 3, 2, 3, P3);
    }, { seams: false }),
    armR: part([-9, 22, 0], (v) => {
      v.sbox(-1, 7, 20, -2, 4, 4, 5, P);
      v.sbox(-1, 7, 16, -2, 4, 4, 4, P2);
      v.sbox(-1, 7, 11, -2, 4, 5, 5, P);
      v.sbox(-1, 8, 9, -1, 3, 2, 3, P2);
    }, (f) => {
      f.svent(-1, 32, 62, -4, 1, 7, 10, 1);
      inset(f, -1, 23, 62, 8, 8, 7, P2);
      knuckles(f, -1, 24, 27, 5, 4);
    }),
    armL: part([9, 22, 0], (v) => {
      v.box(7, 20, -2, 4, 4, 5, P);
      v.box(7, 16, -2, 4, 4, 4, P2);
      v.box(7, 8, -2, 4, 8, 4, P);
      v.box(7, 10, -2, 4, 1, 4, P3); v.box(7, 13, -2, 4, 1, 4, P3);
      v.box(8, 6, -1, 2, 2, 2, D);
      v.box(8, 5, -1, 2, 1, 2, PK, true);
    }, (f) => {
      f.vent(32, 62, -4, 1, 7, 10, 1);
      inset(f, 1, 23, 62, 8, 8, 7, P2);
      f.box(22, 22, -5, 10, 2, 10, P3);
      f.paint(32, 26, -3, 1, 10, 3, PK, true);
    }),
  };
  const vehicle = veh((v) => {
    v.box(-2, 6, -2, 4, 4, 18, P);
    for (const z of [2, 7, 12]) v.box(-3, 5, z, 6, 6, 1, P3);
    v.box(-2, 6, 16, 4, 4, 1, D);
    v.box(-1, 7, 16, 2, 2, 2, PK, true);
    v.box(-4, 4, -12, 8, 8, 10, P);
    v.box(-3, 12, -12, 6, 1, 8, P2);
    v.box(-2, 13, -11, 4, 1, 6, PK, true);
    v.box(-3, 5, -14, 6, 6, 2, P2);
    v.box(-1, 7, -15, 2, 2, 1, PK, true);
    v.mbox(4, 6, -11, 3, 1, 7, P2);
    v.mbox(6, 3, -10, 1, 3, 5, P3);
    v.box(-1, 0, -9, 2, 4, 5, P2);
    v.box(-1, 10, -2, 2, 2, 6, P2);
    v.box(-1, 10, 4, 2, 2, 1, YG, true);
  });
  const vhd = (f) => {
    f.vent(-6, 39, -33, 12, 3, 18, 2);
    f.mpaint(11, 24, -30, 1, 5, 16, PK, true);
    f.mvent(11, 14, -32, 1, 7, 20, 2);
    f.cut(-3, 21, 51, 6, 6, 3);
    f.paint(-6, 18, 26, 12, 12, 1, P2); f.paint(-6, 18, 41, 12, 12, 1, P2);
    f.vent(-8, 20, -42, 16, 8, 1, 1);
  };
  return {
    id: 'cyclox', name: 'CYCLOX', faction: 'dominion', role: 'Dominion Chief Scientist', alt: 'Hover cannon',
    h: 30, hit: [22, 30, 12], laser: 0xff7de9, aimArm: 'armL', muzzle: { part: 'armL', at: [9, 4.5, 0] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 8, 19], hover: 4 },
  };
}

// ------------------------------------------------------------------ MEGALITH (tank warlord)
function megalith() {
  const S = 0xb8bdc8, S2 = 0x8d93a0, D = 0x3a3d4a, N = 0x23263a, R = 0xb3202a, BK = 0x17181d, V = 0xc457ff, E = 0xff3030, FC = 0x9aa0ac;
  const leg = (s) => part([s * 3, 14, 0], (v) => {
    v.sbox(s, 1, 0, -3, 5, 2, 7, N);
    v.sbox(s, 1, 2, -2, 5, 8, 5, N);
    v.sbox(s, 2, 4, 3, 3, 3, 1, S2);
    v.sbox(s, 2, 8, 3, 3, 2, 1, R);
    v.sbox(s, 6, 1, -2, 1, 8, 4, D);
    v.sbox(s, 2, 10, -1, 3, 4, 3, S);
  }, (f) => {
    f.svent(s, 20, 3, -6, 1, 24, 12, 1);
    f.svent(s, 7, 13, 11, 7, 7, 1, 1);
    f.spaint(s, 4, 1, 11, 13, 3, 1, S2);
    f.scut(s, 9, 31, 5, 3, 9, 1); f.spaint(s, 9, 31, 4, 3, 9, 1, D);
  });
  const arm = (s) => part([s * 9, 23, 0], (v) => {
    v.sbox(s, 7, 21, -2, 4, 4, 5, S);
    v.sbox(s, 9, 25, -1, 2, 1, 3, S2);
    v.sbox(s, 7, 17, -2, 4, 4, 4, D);
    v.sbox(s, 7, 12, -2, 4, 5, 5, S);
    v.sbox(s, 8, 10, -1, 3, 2, 3, N);
    if (s < 0) {
      v.sbox(s, 11, 9, -2, 3, 10, 4, BK);
      v.sbox(s, 11, 12, -2, 3, 1, 4, D); v.sbox(s, 11, 16, -2, 3, 1, 4, D);
      v.sbox(s, 11, 8, -1, 3, 1, 2, V, true);
    }
  }, (f) => {
    f.svent(s, 32, 65, -4, 1, 7, 10, 1);
    inset(f, s, 23, 65, 8, 8, 7, S2);
    f.spaint(s, 22, 46, 8, 10, 1, 1, R);
    knuckles(f, s, 24, 30, 5, 4);
    if (s < 0) { f.spaint(s, 33, 42, -6, 9, 1, 12, S2); f.spaint(s, 41, 30, -3, 1, 20, 2, V, true); }
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 14, 0], (v) => { v.box(-5, 14, -2, 10, 2, 4, S); v.box(-1, 14, 2, 2, 2, 1, R); }),
    torso: part([0, 16, 0], (v) => {
      v.box(-4, 16, -2, 8, 2, 4, R);
      v.box(-7, 18, -3, 14, 7, 6, S);
      v.box(-6, 19, 3, 12, 5, 1, S2);
      v.box(-4, 20, 3, 8, 3, 1, D);
      v.mbox(1, 21, 3, 3, 1, 1, R);
      v.box(-3, 18, -5, 6, 6, 2, D);
      v.box(-1, 21, -5, 2, 7, 2, BK);
    }, (f) => {
      f.cut(-12, 60, 11, 24, 9, 1);
      f.paint(-11, 61, 10, 22, 1, 1, 0x555a6a); f.paint(-11, 67, 10, 22, 1, 1, 0x555a6a);
      f.paint(-1, 63, 10, 2, 3, 1, V, true);
      f.mvent(20, 58, -6, 1, 12, 10, 1);
      f.mbox(12, 75, -4, 7, 1, 8, S2);
      f.vent(-8, 56, -15, 16, 12, 1, 1);
    }),
    head: part([0, 25, 0], (v) => {
      v.box(-1, 25, -1, 2, 1, 2, D);
      v.box(-3, 26, -2, 6, 4, 5, S);
      v.box(-2, 26, 2, 4, 3, 1, FC);
      v.box(-1, 28, 2, 2, 1, 1, D);
      v.set(-2, 28, 2, E, true); v.set(1, 28, 2, E, true);
      v.box(-2, 30, -2, 4, 1, 4, S);
    }, (f) => {
      f.cut(-6, 78, 8, 12, 9, 1);
      f.paint(-6, 86, 7, 12, 1, 1, 0x5d6170);
      f.mpaint(5, 84, 7, 1, 2, 1, 0x5d6170);
      f.paint(-2, 80, 7, 4, 1, 1, 0x4a4e5a);
      f.paint(-6, 78, 7, 12, 1, 1, 0x80869a);
      f.mvent(8, 80, -4, 1, 6, 8, 2);
    }, { seams: false }),
    armL: arm(1), armR: arm(-1),
  };
  const vehicle = veh((v) => {
    v.mbox(5, 0, -13, 3, 4, 26, BK);
    v.mcut(5, 0, -13, 3, 1, 1); v.mcut(5, 0, 12, 3, 1, 1); v.mcut(5, 3, -13, 3, 1, 1); v.mcut(5, 3, 12, 3, 1, 1);
    for (let z = -11; z <= 9; z += 4) v.mbox(7, 1, z, 1, 2, 2, S2);
    v.box(-5, 2, -12, 10, 4, 24, S);
    v.cut(-5, 5, 10, 10, 1, 2); v.cut(-5, 4, 11, 10, 1, 1);
    v.mbox(5, 4, -13, 3, 1, 26, S2);
    v.box(-5, 5, -12, 10, 1, 2, R);
    v.box(-4, 6, -7, 8, 4, 10, S);
    v.box(-3, 6, 3, 6, 3, 1, S2);
    v.box(-2, 10, -5, 3, 1, 3, D);
    v.set(2, 10, -1, E, true);
    v.mbox(3, 7, -6, 1, 2, 8, N);
    v.box(-1, 7, 4, 2, 2, 12, BK);
    v.box(-2, 6, 16, 4, 4, 2, D);
    v.box(-4, 6, -12, 8, 2, 4, D);
  });
  const vhd = (f) => {
    f.mvent(15, 0, -36, 9, 2, 72, 2);
    f.mvent(15, 3, 36, 9, 6, 3, 1); f.mvent(15, 3, -39, 9, 6, 3, 1);
    for (let z = -33; z <= 27; z += 12) f.mpaint(23, 4, z + 1, 1, 4, 4, 0x4a4e5a);
    f.cut(-3, 21, 51, 6, 6, 3); f.box(-3, 21, 50, 6, 6, 1, V, true);
    f.paint(-3, 21, 22, 6, 6, 2, D); f.paint(-3, 21, 34, 6, 6, 2, D);
    f.vent(-10, 23, -35, 20, 1, 9, 2);
    f.mpaint(10, 12, 32, 3, 2, 1, 0xfff2b0, true);
    f.box(-5, 30, -14, 7, 1, 7, 0x4a4e5a); f.paint(-3, 30, -12, 3, 1, 3, BK);
    f.mpaint(11, 27, -18, 1, 1, 24, V, true);
  };
  return {
    id: 'megalith', name: 'MEGALITH', faction: 'dominion', role: 'Dominion Warlord', alt: 'Siege tank',
    h: 31, hit: [26, 31, 12], laser: 0xc457ff, aimArm: 'armR', muzzle: { part: 'armR', at: [-12.5, 7, 0] },
    parts, vehicle: { vox: vehicle, hd: vhd, muzzle: [0, 8, 20] },
  };
}

// ================================================================== CASSETTE CREW
// Reverb's four tapes. These are sketched directly at fine resolution (1 voxel = 1/3 unit).
const MINI = { n: 1, vs: 1 / 3, chamfer: false, seams: false, mini: true };

function tape({ shell, label, stripe, accent, win = 0x17161b, hub = 0xf1ede2, dark = 0x1d1c22 }) {
  return veh((v) => {
    v.box(-15, 0, -2, 30, 19, 4, shell);
    for (const x of [-15, 14]) { v.cut(x, 18, -2, 1, 1, 4); v.cut(x, 0, -2, 1, 1, 4); }
    v.cut(-12, 18, -2, 2, 1, 4); v.cut(10, 18, -2, 2, 1, 4);
    for (const z of [1, -2]) {
      v.box(-13, 6, z, 26, 11, 1, label);
      v.box(-13, 15, z, 26, 1, 1, stripe); v.box(-13, 13, z, 26, 1, 1, stripe);
      v.box(-13, 6, z, 26, 1, 1, accent);
      v.box(9, 16, z, 3, 1, 1, accent); v.box(-12, 16, z, 5, 1, 1, dark);
      v.box(-9, 7, z, 18, 5, 1, win);
      v.box(-3, 8, z, 6, 3, 1, 0x4a3d38);
      for (const cx of [-6, 5]) { v.box(cx - 1, 8, z, 3, 3, 1, hub); v.set(cx - 1, 8, z, win); v.set(cx + 1, 8, z, win); v.set(cx - 1, 10, z, win); v.set(cx + 1, 10, z, win); }
      v.box(-8, 0, z, 16, 5, 1, dark); v.box(-9, 0, z, 1, 3, 1, dark); v.box(8, 0, z, 1, 3, 1, dark);
      v.set(-5, 2, z, hub); v.set(4, 2, z, hub); v.box(-1, 1, z, 2, 2, 1, shell);
      v.set(-13, 17, z, dark); v.set(12, 17, z, dark); v.set(-13, 1, z, dark); v.set(12, 1, z, dark);
    }
    for (const cx of [-6, 5]) v.cut(cx, 9, -2, 1, 1, 4);
    v.cut(-6, 0, -1, 3, 1, 2); v.cut(3, 0, -1, 3, 1, 2);
  });
}
const flyer = (flap, lift) => (b, dt) => {
  const P = b.parts, a = b.a;
  b.phase += dt * flap;
  const w = Math.sin(b.phase) * 0.6 + 0.12;
  P.wingL.rotation.z = w; P.wingR.rotation.z = -w;
  if (P.head) { P.head.rotation.y = a.yaw; P.head.rotation.x = a.nod; }
  b.rig.position.y = lift - Math.sin(b.phase) * 1.2;
  b.rig.rotation.x = -a.flinch * 0.3; b.rig.rotation.z = a.bank;
};

// ---- KESTREL: red hawk
function kestrel() {
  const R = 0xd1362e, R2 = 0x9c2420, W = 0xe9e4d8, D = 0x26242b, Y = 0xffc93a, E = 0xfff06a;
  const wing = (s) => part([s * 4, 9, 0], (v) => {
    v.sbox(s, 4, 8, -6, 7, 2, 12, R);
    v.sbox(s, 11, 8, -8, 7, 2, 11, R2);
    v.sbox(s, 18, 8, -10, 6, 2, 9, R);
    v.sbox(s, 4, 9, 5, 14, 1, 1, D);
    for (let i = 0; i < 5; i++) v.sbox(s, 6 + i * 4, 8, -9 - Math.floor(i * 0.8), 3, 1, 3, W);
    v.sbox(s, 22, 8, -13, 2, 1, 4, W);
    v.sbox(s, 12, 10, -4, 4, 1, 5, D);
  });
  const parts = {
    body: part([0, 8, 0], (v) => {
      v.box(-4, 5, -8, 8, 7, 16, R);
      v.box(-3, 4, -6, 6, 1, 12, W);
      v.box(-3, 12, -6, 6, 1, 11, R2);
      v.mbox(2, 13, -4, 2, 2, 8, D); v.mbox(2, 13, 4, 2, 2, 1, E, true);
      v.box(-5, 6, -15, 10, 2, 7, R2);
      v.box(-6, 6, -17, 3, 2, 3, W); v.box(3, 6, -17, 3, 2, 3, W); v.box(-1, 6, -18, 2, 2, 3, W);
      v.mbox(2, 1, -2, 2, 4, 2, D); v.mbox(1, 0, -2, 4, 1, 5, Y);
      v.box(-4, 8, 3, 8, 1, 5, R2); v.mbox(4, 7, -4, 1, 3, 8, R2);
    }),
    head: part([0, 9, 8], (v) => {
      v.box(-2, 7, 7, 4, 4, 3, R);
      v.box(-3, 8, 9, 6, 6, 6, R);
      v.box(-1, 14, 9, 2, 1, 5, R2); v.box(-1, 15, 9, 2, 1, 3, R2);
      v.box(-3, 8, 13, 6, 3, 2, W);
      v.mbox(2, 11, 13, 1, 2, 2, E, true);
      v.box(-1, 9, 15, 2, 2, 3, Y); v.box(-1, 8, 15, 2, 1, 2, D); v.box(-1, 9, 18, 2, 1, 1, D);
    }),
    wingL: wing(1), wingR: wing(-1),
  };
  return {
    ...MINI, id: 'kestrel', name: 'KESTREL', faction: 'dominion', role: 'Tape 01 // Recon hawk', alt: 'Cassette',
    h: 7, hit: [15, 8, 12], laser: 0xfff06a, aimArm: null, muzzle: { part: 'body', at: [0, 14, 6] },
    fly: true, animate: flyer(9, 2), parts,
    vehicle: { vox: tape({ shell: 0xd1362e, label: 0xece7dc, stripe: 0x6f8696, accent: 0x9c2420 }), muzzle: [0, 10, 3], hover: 3 },
  };
}

// ---- ECHO: orange bat
function echo() {
  const O = 0xf08a2c, O2 = 0xc0621a, D = 0x2a2630, D2 = 0x1b181f, W = 0xf3ead8, E = 0x9dfcff;
  const wing = (s) => part([s * 4, 12, 0], (v) => {
    v.sbox(s, 4, 11, -5, 16, 1, 9, O);
    v.sbox(s, 4, 12, 3, 16, 1, 1, D2);
    v.sbox(s, 9, 12, -5, 1, 1, 8, D2); v.sbox(s, 14, 12, -5, 1, 1, 8, D2); v.sbox(s, 19, 12, -3, 1, 1, 6, D2);
    v.scut(s, 6, 11, -5, 2, 1, 2); v.scut(s, 11, 11, -5, 2, 1, 2); v.scut(s, 16, 11, -5, 3, 1, 3);
    v.scut(s, 18, 11, 2, 2, 1, 2);
    v.sbox(s, 19, 12, 3, 2, 2, 1, W);
  });
  const parts = {
    body: part([0, 8, 0], (v) => {
      v.box(-4, 4, -3, 8, 8, 6, D);
      v.box(-3, 5, 3, 6, 6, 1, O); v.box(-1, 7, 3, 2, 2, 1, W);
      v.mbox(1, 2, -1, 2, 2, 2, O2); v.mbox(1, 1, -1, 3, 1, 3, W);
      v.box(-4, 12, -3, 8, 6, 7, D);
      v.mbox(2, 18, -1, 2, 4, 2, D); v.mbox(2, 18, 1, 2, 3, 1, O); v.mset(2, 22, 0, D2);
      v.mbox(1, 14, 4, 2, 2, 1, E, true);
      v.box(-1, 12, 4, 2, 2, 1, O);
      v.mset(1, 11, 3, W);
      v.box(-2, 4, -4, 4, 6, 1, D2);
    }),
    wingL: wing(1), wingR: wing(-1),
  };
  return {
    ...MINI, id: 'echo', name: 'ECHO', faction: 'dominion', role: 'Tape 04 // Signal bat', alt: 'Cassette',
    h: 8, hit: [14, 8, 6], laser: 0x9dfcff, aimArm: null, muzzle: { part: 'body', at: [0, 13, 6] },
    fly: true, animate: flyer(14, 1), parts,
    vehicle: { vox: tape({ shell: 0x1d1b21, label: 0xece7dc, stripe: 0xf08a2c, accent: 0xf08a2c }), muzzle: [0, 10, 3], hover: 3 },
  };
}

// ---- SHADE: black panther
function shade() {
  const K = 0x2d2a34, K2 = 0x1b191f, S = 0xb9bcc6, E = 0xffd23a, EX = 0xffa63a;
  const leg = (s, z0) => part([s * 3, 8, z0 + 1], (v) => {
    v.sbox(s, 2, 1, z0, 3, 8, 3, K);
    v.sbox(s, 2, 0, z0, 3, 1, 4, S);
    v.sbox(s, 5, 5, z0, 1, 3, 3, S);
    v.sbox(s, 2, 4, z0 + 3, 3, 1, 1, K2);
  });
  const parts = {
    body: part([0, 10, 0], (v) => {
      v.box(-4, 8, -10, 8, 6, 20, K);
      v.box(-2, 14, -8, 4, 1, 15, K2);
      v.mbox(4, 10, -9, 2, 3, 9, S); v.mbox(4, 10, 0, 2, 3, 1, K2); v.mbox(4, 11, -10, 2, 1, 1, EX, true);
      v.box(-3, 7, 5, 6, 1, 5, S);
      v.mbox(3, 9, 3, 1, 3, 5, K2);
      v.box(-3, 7, -9, 6, 1, 6, K2);
    }),
    head: part([0, 12, 10], (v) => {
      v.box(-2, 10, 10, 4, 4, 2, K2);
      v.box(-3, 11, 12, 6, 6, 6, K);
      v.box(-2, 11, 18, 4, 3, 2, K2); v.box(-1, 13, 19, 2, 1, 1, S);
      v.box(-2, 10, 16, 4, 1, 4, S);
      v.mbox(1, 17, 12, 2, 2, 2, K); v.mset(1, 19, 12, K2);
      v.mbox(1, 15, 17, 2, 1, 1, E, true);
      v.mset(1, 9, 18, S);
    }),
    legFL: leg(1, 5), legFR: leg(-1, 5), legBL: leg(1, -9), legBR: leg(-1, -9),
    tail: part([0, 12, -10], (v) => { v.box(-1, 11, -17, 2, 2, 7, K); v.box(-1, 12, -20, 2, 2, 3, K); v.box(-1, 13, -22, 2, 2, 2, S); }),
  };
  const animate = (b, dt) => {
    const P = b.parts, a = b.a;
    if (a.walk > 0.01) b.phase += dt * (6 + 7 * a.walk);
    const sw = Math.sin(b.phase) * a.walk * 0.7;
    P.legFL.rotation.x = sw; P.legBR.rotation.x = sw; P.legFR.rotation.x = -sw; P.legBL.rotation.x = -sw;
    P.tail.rotation.y = Math.sin(b.time * 2.4) * 0.45; P.tail.rotation.x = -0.25;
    P.head.rotation.y = a.yaw; P.head.rotation.x = a.nod + Math.sin(b.time * 1.3) * 0.05;
    b.rig.position.y = Math.abs(Math.sin(b.phase)) * 0.8 * a.walk;
    b.rig.rotation.x = -a.flinch * 0.3;
  };
  return {
    ...MINI, id: 'shade', name: 'SHADE', faction: 'dominion', role: 'Tape 03 // Stalker', alt: 'Cassette',
    h: 7, hit: [6, 7, 15], laser: 0xffd23a, aimArm: null, muzzle: { part: 'head', at: [0, 12, 21] },
    animate, parts,
    vehicle: { vox: tape({ shell: 0x2d2a34, label: 0x9a9c9f, stripe: 0x1b191f, accent: 0xb9bcc6, hub: 0xd9d6cc }), muzzle: [0, 10, 3], hover: 3 },
  };
}

// ---- RIFF: blue brawler
function riff() {
  const B = 0x3f6fd8, B2 = 0x284a9c, W = 0xe6e9f0, D = 0x23242c, R = 0xe04a3a, E = 0xffe14a;
  const leg = (s) => part([s * 3, 13, 0], (v) => {
    v.sbox(s, 1, 0, -2, 4, 2, 6, B2);
    v.sbox(s, 1, 2, -2, 4, 6, 4, B);
    v.sbox(s, 2, 4, 2, 2, 3, 1, W);
    v.sbox(s, 1, 8, -1, 3, 5, 3, W);
    v.sbox(s, 5, 3, -1, 1, 4, 2, B2);
  });
  const arm = (s) => part([s * 6, 22, 0], (v) => {
    v.sbox(s, 5, 20, -2, 3, 4, 4, B);
    v.sbox(s, 8, 21, -1, 1, 2, 2, W);
    v.sbox(s, 5, 15, -1, 3, 5, 3, W);
    v.sbox(s, 5, 10, -2, 3, 5, 4, B2);
    v.sbox(s, 5, 12, 2, 3, 1, 1, R);
    v.sbox(s, 6, 9, -1, 1, 1, 2, E, true);
  });
  const parts = {
    legL: leg(1), legR: leg(-1),
    hips: part([0, 13, 0], (v) => { v.box(-4, 13, -2, 8, 2, 4, B2); v.box(-1, 13, 2, 2, 2, 1, R); }),
    torso: part([0, 15, 0], (v) => {
      v.box(-5, 15, -3, 10, 9, 6, B);
      v.box(-4, 16, 3, 8, 7, 1, W);
      v.box(-3, 17, 3, 6, 4, 1, D);
      v.mbox(1, 18, 3, 2, 2, 1, W); v.mset(1, 18, 3, D);
      v.box(-4, 22, 3, 8, 1, 1, R);
      v.box(-3, 24, -2, 6, 1, 4, B2);
      v.box(-3, 16, -4, 6, 6, 1, B2);
      v.mbox(5, 17, -2, 1, 4, 4, B2);
    }),
    head: part([0, 24, 0], (v) => {
      v.box(-3, 25, -3, 6, 6, 6, B);
      v.box(-2, 25, 3, 4, 2, 1, W); v.box(-1, 25, 3, 2, 1, 1, D);
      v.box(-3, 27, 3, 6, 2, 1, E, true); v.box(-3, 29, 3, 6, 1, 1, B2);
      v.box(-1, 31, -2, 2, 1, 5, R); v.box(-1, 32, -1, 2, 1, 2, R);
      v.mbox(3, 27, -1, 1, 2, 2, W);
    }),
    armL: arm(1), armR: arm(-1),
  };
  return {
    ...MINI, id: 'riff', name: 'RIFF', faction: 'dominion', role: 'Tape 02 // Brawler', alt: 'Cassette',
    h: 11, hit: [7, 11, 5], laser: 0xffe14a, aimArm: 'armR', muzzle: { part: 'armR', at: [-6.5, 8.5, 0] },
    parts,
    vehicle: { vox: tape({ shell: 0x3f6fd8, label: 0xece7dc, stripe: 0x8fa3b8, accent: 0x284a9c }), muzzle: [0, 10, 3], hover: 3 },
  };
}

const builders = { axiom, buzzbolt, reverb, skyshriek, cyclox, megalith, kestrel, riff, shade, echo };
const cache = {};
export function getSpec(id) { return cache[id] || (cache[id] = builders[id]()); }
export function getSpecs() { const o = {}; for (const id in builders) o[id] = getSpec(id); return o; }

/** Site-facing info: where each bot stands guard and what it says. */
export const CREW = {
  axiom: {
    name: 'AXIOM', faction: 'Vanguard', role: 'Commander', alt: 'Long-haul truck', color: '#ff4d4d',
    page: 'index.html', duty: 'Home base',
    bio: 'Leads from the front and hauls the heavy loads. Keeps the whole portfolio rolling in formation.',
    stats: { Power: 9, Speed: 6, Intel: 9 },
    quips: ['Roll out. There is more to see below.', 'Every great build starts with one block.', 'I have hauled bigger codebases than this trailer.', 'Transform first. Refactor later.'],
  },
  buzzbolt: {
    name: 'BUZZBOLT', faction: 'Vanguard', role: 'Scout', alt: 'Compact car', color: '#ffd84a',
    page: 'projects.html', duty: 'Projects',
    bio: 'Small, fast and first on the scene. Scouts every prototype before the rest of the squad arrives.',
    stats: { Power: 4, Speed: 10, Intel: 7 },
    quips: ['Beep beep! Scouting ahead.', 'I fit in tight parking spots and tight deadlines.', 'Fast is my only gear.', 'Psst. Click the diagrams. They light up.'],
  },
  reverb: {
    name: 'REVERB', faction: 'Dominion', role: 'Comms Officer', alt: 'Boombox', color: '#6d8bff',
    page: 'contact.html', duty: 'Contact',
    bio: 'Hears everything, replays most of it. Carries four cassette agents in his chest and handles every transmission.',
    stats: { Power: 6, Speed: 5, Intel: 9 },
    quips: ['Transmission received.', 'Signal strength: excellent.', 'I am recording this for quality purposes.', 'Tapes: eject. Operation: portfolio.'],
  },
  skyshriek: {
    name: 'SKYSHRIEK', faction: 'Dominion', role: 'Air Commander', alt: 'Strike jet', color: '#ff5ad1',
    page: 'experience.html', duty: 'Experience',
    bio: 'Fastest thing in the sky and never lets anyone forget it. Flies the timeline from launch to landing.',
    stats: { Power: 7, Speed: 10, Intel: 6 },
    quips: ['I could fly this timeline in half the time.', 'Naturally, I would have led every one of these missions.', 'Lunar simulations? Finally, something at my altitude.', 'Do keep up.'],
  },
  cyclox: {
    name: 'CYCLOX', faction: 'Dominion', role: 'Chief Scientist', alt: 'Hover cannon', color: '#b77bff',
    page: 'skills.html', duty: 'Skills',
    bio: 'One eye, zero wasted cycles. Catalogs every language, framework and tool with cold precision.',
    stats: { Power: 8, Speed: 4, Intel: 10 },
    quips: ['Logical.', 'Analysis complete. The stack is sound.', 'I have indexed every skill on this page.', 'Emotion is inefficient. Type safety is not.'],
  },
  megalith: {
    name: 'MEGALITH', faction: 'Dominion', role: 'Warlord', alt: 'Siege tank', color: '#c9ced6',
    page: 'hangar.html', duty: 'The Hangar',
    bio: 'Commands the Dominion with an iron fist and a very large cannon. Grudgingly respects clean code.',
    stats: { Power: 10, Speed: 4, Intel: 8 },
    quips: ['Impressive. For a human.', 'I would conquer this portfolio, but it is already well defended.', 'Hire him before I do.', 'Peace through superior engineering.'],
  },
  kestrel: {
    name: 'KESTREL', faction: 'Dominion', role: 'Tape 01 · Recon hawk', alt: 'Cassette', color: '#ff5a4d',
    page: 'experience.html', duty: 'Experience',
    bio: 'Reverb\'s eye in the sky. Circles the timeline and reports back on every mission flown.',
    stats: { Power: 5, Speed: 9, Intel: 7 },
    quips: ['Skreee! Target sighted: the mission log.', 'I see everything from up here.', 'Four roles, one flight path.', 'Rewinding to the start.'],
  },
  riff: {
    name: 'RIFF', faction: 'Dominion', role: 'Tape 02 · Brawler', alt: 'Cassette', color: '#5c8cff',
    page: 'projects.html', duty: 'Projects',
    bio: 'Pocket-sized and permanently ready to build something. Or break something. Usually both.',
    stats: { Power: 6, Speed: 7, Intel: 5 },
    quips: ['Yo! Wanna see what he built?', 'Small bot, big builds.', 'Side A: glasses. Side B: bubble tea.', 'Press play on the projects.'],
  },
  shade: {
    name: 'SHADE', faction: 'Dominion', role: 'Tape 03 · Stalker', alt: 'Cassette', color: '#b9bcc6',
    page: 'skills.html', duty: 'Skills',
    bio: 'Silent, patient, thorough. Prowls the tech matrix and never misses a detail.',
    stats: { Power: 7, Speed: 8, Intel: 8 },
    quips: ['...', 'Tracking: thirty-three skills.', 'Purr. Type-checked.', 'I hunt bugs for sport.'],
  },
  echo: {
    name: 'ECHO', faction: 'Dominion', role: 'Tape 04 · Signal bat', alt: 'Cassette', color: '#ff9a3d',
    page: 'contact.html', duty: 'Contact',
    bio: 'Bounces signals across the battlefield. If you send a message, Echo is the one who carries it.',
    stats: { Power: 3, Speed: 8, Intel: 9 },
    quips: ['Ping! ...ping ...ping', 'Message in, message out.', 'I heard that. And that.', 'Echolocating your inbox.'],
  },
};
export const ORDER = ['axiom', 'buzzbolt', 'megalith', 'skyshriek', 'cyclox', 'reverb'];
export const MINIS = ['kestrel', 'riff', 'shade', 'echo'];
