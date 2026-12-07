// The Hangar: inspect each bot, spin it, transform it, pick it as your guide.
import { THREE, Bot, Tweens, Vox, buildMesh, makeRenderer, addLights, ease } from './voxel.js';
import { getSpec, CREW, ORDER, MINIS } from './bots.js';

const $ = (s) => document.querySelector(s);
const ALL = ORDER.concat(MINIS);
const canvas = $('#stage');
const renderer = makeRenderer(canvas, { alpha: true, shadows: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 1, 800);
addLights(scene, { shadow: 46, size: 2048 });
const tw = new Tweens();

// voxel landing pad, built at twice the resolution of the old one
const pad = new Vox();
for (let x = -52; x < 52; x++) for (let z = -52; z < 52; z++) {
  const r = Math.hypot(x + 0.5, z + 0.5);
  if (r > 50) continue;
  const ring = r > 41 && r < 43.5, inner = r > 15 && r < 16.5;
  const tile = (((x + 52) >> 3) + ((z + 52) >> 3)) & 1, seam = ((x + 52) & 7) === 0 || ((z + 52) & 7) === 0;
  pad.set(x, -1, z, ring ? 0x5cf2ff : inner ? 0xff5ad1 : seam ? 0x1a1731 : tile ? 0x2c2850 : 0x242042, ring || inner);
  pad.set(x, -2, z, 0x18152e); pad.set(x, -3, z, 0x15122a);
  if (r < 47) { pad.set(x, -4, z, 0x100e20); pad.set(x, -5, z, 0x0f0d1f); }
}
const padMesh = buildMesh(pad);
padMesh.scale.setScalar(0.5);
scene.add(padMesh);

const turn = new THREE.Group();
scene.add(turn);
const bots = {};
const view = { d: 112, y: 13 };
let current = null, token = 0, spin = 0.5, drag = null, idleSpin = true;

function size() {
  const r = canvas.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
}
size();
addEventListener('resize', size);

function fill(id) {
  const c = CREW[id];
  const d = $('#dossier');
  d.style.setProperty('--hl', c.color);
  $('.stage').style.setProperty('--hl', c.color);
  d.querySelector('h3').textContent = c.name;
  d.querySelector('.fac').textContent = `${c.faction.toUpperCase()} // ${c.role.toUpperCase()}`;
  d.querySelector('.bio').textContent = c.bio;
  d.querySelector('.alt').textContent = c.alt;
  const duty = d.querySelector('.duty');
  duty.textContent = c.duty; duty.href = c.page;
  d.querySelector('.bars').innerHTML = Object.entries(c.stats).map(([k, v]) =>
    `<dt>${k.toUpperCase()}</dt><dd><div class="bar" role="img" aria-label="${v} of 10">${'<i class="f"></i>'.repeat(v)}${'<i></i>'.repeat(10 - v)}</div></dd>`).join('');
  document.querySelectorAll('.pickbot').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
  let g = null;
  try { g = localStorage.getItem('nv_guide'); } catch (e) { /* ignore */ }
  $('#setguide').textContent = g === id ? 'Your guide: ON' : 'Make my guide';
}

async function show(id) {
  const my = ++token;
  fill(id);
  history.replaceState(null, '', '#' + id);
  const old = current;
  if (old) {
    const b = old;
    (async () => {
      if (b.mode === 'robot') await b.transform('vehicle', 0.6);
      b.moving = 1; if (b.spec.mini) b.spin = 9;
      tw.to(b.root.rotation, { y: -Math.PI / 2 }, 0.25);
      await tw.to(b.root.position, { x: -150, y: b.spec.mini ? 14 : 0 }, 0.7, ease.in, 0.15);
      turn.remove(b.root);
    })();
  }
  const bot = bots[id] || (bots[id] = new Bot(getSpec(id)));
  current = bot;
  const mini = !!bot.spec.mini;
  tw.kill(bot.root.position); tw.kill(bot.root.rotation); tw.kill(view);
  tw.to(view, mini ? { d: 44, y: 5 } : { d: 112, y: 13 }, 0.9);
  bot.setMode('vehicle');
  bot.root.position.set(150, mini ? 16 : bot.spec.vehicle.air ? 40 : 0, 0);
  bot.root.rotation.set(0, mini ? 0 : -Math.PI / 2, 0);
  bot.moving = 1; bot.spin = mini ? 9 : 0;
  turn.add(bot.root);
  spin = 0.5; turn.rotation.y = 0;
  const wait = old ? 0.35 : 0.1;
  tw.to(bot.root.position, { x: 0, y: 0 }, 0.95, ease.out, wait);
  await tw.wait(wait + 0.95);
  if (my !== token) return;
  bot.moving = 0; bot.spin = 0;
  tw.to(bot.root.rotation, { y: 0 }, 0.35);
  await tw.wait(0.3);
  if (my !== token) return;
  await bot.transform('robot', 1.1);
  if (my !== token) return;
  tw.to(bot.a, { wave: 1 }, 0.25, ease.out); tw.to(bot.a, { wave: 0 }, 0.3, ease.io, 1.2);
}

// roster buttons
const roster = $('#roster');
roster.classList.add('ten');
roster.innerHTML = ALL.map((id) => {
  const c = CREW[id];
  return `<button class="pickbot" data-id="${id}" aria-pressed="false" style="--hl:${c.color}"><i></i>${c.name}<small>${MINIS.includes(id) ? 'Cassette' : c.faction}</small></button>`;
}).join('');
roster.addEventListener('click', (e) => { const b = e.target.closest('.pickbot'); if (b && CREW[b.dataset.id] && (!current || current.id !== b.dataset.id)) show(b.dataset.id); });

$('#transform').addEventListener('click', () => { if (current && !current.busy) current.transform(null, 1.15); });
$('#wave').addEventListener('click', () => {
  if (!current || current.busy) return;
  if (current.mode !== 'robot') { current.transform('robot', 0.9); return; }
  tw.to(current.a, { wave: 1, walk: 1 }, 0.25, ease.out); tw.to(current.a, { wave: 0, walk: 0 }, 0.3, ease.io, 1.4);
  $('#quote').textContent = '"' + CREW[current.id].quips[(Math.random() * 4) | 0] + '"';
});
$('#setguide').addEventListener('click', () => {
  if (!current) return;
  try { localStorage.setItem('nv_guide', current.id); } catch (e) { /* ignore */ }
  fill(current.id);
  $('#quote').textContent = `${CREW[current.id].name} will now follow you across every page.`;
});
$('#resetguide').addEventListener('click', () => {
  try { localStorage.removeItem('nv_guide'); } catch (e) { /* ignore */ }
  if (current) fill(current.id);
  $('#quote').textContent = 'Guides reset. Each page gets its own bot again.';
});

// drag to rotate
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, r: spin }; idleSpin = false; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (drag) spin = drag.r + (e.clientX - drag.x) * 0.012; });
const end = () => { drag = null; };
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('dblclick', () => { if (current && !current.busy) current.transform(null, 1.15); });

let last = performance.now();
function tick(dt) {
  if (idleSpin && current && !drag) spin += dt * 0.25;
  turn.rotation.y += (spin - turn.rotation.y) * Math.min(1, dt * 8);
  tw.update(dt);
  for (const id in bots) bots[id].update(dt);
  const k = camera.aspect < 0.9 ? 1.35 : 1;
  camera.position.set(0, view.y + view.d * 0.15, view.d * k); camera.lookAt(0, view.y, 0);
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  const r = canvas.getBoundingClientRect();
  if (document.hidden || r.bottom < 0 || r.top > innerHeight) return;
  tick(dt);
}
requestAnimationFrame(frame);

const start = location.hash.slice(1);
show(CREW[start] ? start : 'axiom');
window.nvHangar = { show, bots, tick, get current() { return current; } };
