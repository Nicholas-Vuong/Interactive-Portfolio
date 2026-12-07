// "Where to next?" tiles: each one is a 3D voxel cassette that transforms into its
// character on hover. One shared canvas draws all four through scissored viewports.
import { THREE, Bot, makeRenderer, addLights } from './voxel.js';
import { getSpec } from './bots.js';

export function initTapes(container) {
  const tiles = [...container.querySelectorAll('[data-tape]')];
  if (!tiles.length) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'tapes-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.prepend(canvas);
  const renderer = makeRenderer(canvas, { alpha: true });
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  addLights(scene, { hemi: 2.3, sun: 2.6 });
  const camera = new THREE.PerspectiveCamera(28, 2, 1, 400);
  const touch = matchMedia('(hover: none)').matches;

  const items = tiles.map((tile, i) => {
    const bot = new Bot(getSpec(tile.dataset.tape));
    bot.setMode('vehicle');
    bot.root.position.x = i * 120;
    scene.add(bot.root);
    const sp = bot.spec, fit = Math.max(sp.h, sp.hit[0] * 0.62, sp.hit[2] * 0.62);
    const it = { tile, slot: tile.querySelector('.tape-slot'), bot, want: 'vehicle', ry: -0.35, i, dist: 23, cy: 4.3, rd: fit * 2.5 + 5, rcy: sp.h * 0.5 };
    tile.addEventListener('pointerenter', () => { if (!touch) it.want = 'robot'; });
    tile.addEventListener('pointerleave', () => { if (!touch) it.want = 'vehicle'; });
    tile.addEventListener('focus', () => { it.want = 'robot'; });
    tile.addEventListener('blur', () => { it.want = 'vehicle'; });
    return it;
  });
  container.classList.add('gl');

  let cw = 0, ch = 0, last = performance.now(), time = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (document.hidden) return;
    const cr = container.getBoundingClientRect();
    if (cr.bottom < -50 || cr.top > innerHeight + 50 || !cr.width) return;
    tick(dt, cr);
  }
  function tick(dt, cr = container.getBoundingClientRect()) {
    time += dt;
    const w = Math.round(cr.width), h = Math.round(cr.height);
    if (w !== cw || h !== ch) { cw = w; ch = h; renderer.setSize(w, h, false); }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const it of items) {
      const { bot, tile } = it;
      if (touch) { const r = tile.getBoundingClientRect(), mid = r.top + r.height / 2; it.want = mid > innerHeight * 0.3 && mid < innerHeight * 0.7 ? 'robot' : 'vehicle'; }
      if (!bot.busy && bot.mode !== it.want) bot.transform(it.want, 0.65);
      const asRobot = bot.mode === 'robot' || (bot.busy && bot.tfTo === 'robot');
      const target = asRobot ? 0.55 + Math.sin(time * 0.8 + it.i) * 0.18 : -0.32 + Math.sin(time * 0.9 + it.i * 1.7) * 0.22;
      it.ry += (target - it.ry) * Math.min(1, dt * 6);
      bot.root.rotation.y = it.ry;
      bot.root.rotation.x = asRobot ? 0 : 0.12;
      bot.a.walk += ((asRobot ? 0.6 : 0) - bot.a.walk) * Math.min(1, dt * 4);
      bot.update(dt);
      if (!tile.classList.contains('in') && tile.hasAttribute('data-reveal')) continue;
      const r = it.slot.getBoundingClientRect();
      const x = r.left - cr.left, y = cr.bottom - r.bottom;
      if (r.width < 4 || r.height < 4) continue;
      renderer.setViewport(x, y, r.width, r.height);
      renderer.setScissor(x, y, r.width, r.height);
      camera.aspect = r.width / r.height;
      const e = Math.min(1, dt * 5);
      it.dist += ((asRobot ? it.rd : 23) - it.dist) * e; it.cy += ((asRobot ? it.rcy : 4.3) - it.cy) * e;
      const dist = it.dist * (camera.aspect < 1.5 ? 1.35 : 1);
      camera.position.set(bot.root.position.x, it.cy + dist * 0.1, dist);
      camera.lookAt(bot.root.position.x, it.cy, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
  }
  requestAnimationFrame(frame);
  return { items, tick };
}
