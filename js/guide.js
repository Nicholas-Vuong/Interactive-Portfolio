// The companion bot that rides along in the corner of every page.
import { THREE, Bot, Tweens, makeRenderer, addLights, ease, clamp, pick } from './voxel.js';
import { getSpec, CREW } from './bots.js';

export function initGuide(defaultId) {
  let id = defaultId;
  try { const saved = localStorage.getItem('nv_guide'); if (saved && CREW[saved]) id = saved; } catch (e) { /* storage unavailable */ }
  if (!CREW[id]) id = 'axiom';
  const crew = CREW[id];

  const el = document.createElement('div');
  el.id = 'guide';
  el.style.setProperty('--gc', crew.color);
  el.innerHTML = `<div class="bubble" role="status" aria-live="polite"></div>
    <canvas aria-label="${crew.name}, your guide. Click to transform."></canvas>
    <button class="gx" aria-label="Hide guide">X</button>`;
  const back = document.createElement('button');
  back.id = 'guide-back'; back.className = 'btn small ghost'; back.textContent = 'Guide';
  document.body.append(el, back);
  const canvas = el.querySelector('canvas'), bubble = el.querySelector('.bubble');

  const renderer = makeRenderer(canvas, { alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 190 / 210, 1, 400);
  addLights(scene);
  const bot = new Bot(getSpec(id));
  scene.add(bot.root);
  const tw = new Tweens();
  // frame whatever we were given: a 31-unit commander or a 7-unit cassette creature
  const H = Math.max(bot.spec.h, bot.spec.hit[0] * 0.8, bot.spec.hit[2] * 0.8), mini = !!bot.spec.mini;
  const cy = mini ? bot.spec.h * 0.55 : H * 0.5 - 1;
  camera.position.set(0, cy + H * 0.1, H * 3.15);
  camera.lookAt(0, cy, 0);

  function size() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  size();
  window.addEventListener('resize', size);

  // --- speech
  let sayTimer = 0, typeTimer = 0;
  function say(text, ms = 5200) {
    clearTimeout(sayTimer); clearInterval(typeTimer);
    bubble.innerHTML = `<b>${crew.name}</b><span></span>`;
    const span = bubble.lastChild;
    bubble.classList.add('on');
    let i = 0;
    typeTimer = setInterval(() => { span.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typeTimer); }, 16);
    sayTimer = setTimeout(() => bubble.classList.remove('on'), ms + text.length * 16);
  }

  // --- look at the cursor
  let tyaw = 0, tnod = 0;
  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    tyaw = clamp((e.clientX - (r.left + r.width / 2)) / 520, -0.95, 0.95);
    tnod = clamp((e.clientY - (r.top + r.height * 0.3)) / 700, -0.45, 0.4);
  }, { passive: true });

  // --- scrolling turns the guide into its vehicle; stopping turns it back
  let lastScroll = -1e9, lastY = window.scrollY, dir = 1, auto = false;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 2) return;
    dir = y > lastY ? 1 : -1; lastY = y; lastScroll = performance.now();
  }, { passive: true });

  canvas.addEventListener('click', () => {
    if (bot.busy) return;
    auto = false;
    bot.transform(null, 0.9);
    say(pick(crew.quips), 3600);
  });
  const hide = (v) => {
    el.classList.toggle('away', v); back.classList.toggle('on', v);
    try { sessionStorage.setItem('nv_guide_hidden', v ? '1' : ''); } catch (e) { /* ignore */ }
  };
  el.querySelector('.gx').addEventListener('click', () => { hide(true); userHidden = true; });
  back.addEventListener('click', () => { userHidden = false; hide(false); say(pick(crew.quips), 3000); });
  let userHidden = false;
  try { userHidden = sessionStorage.getItem('nv_guide_hidden') === '1'; } catch (e) { /* ignore */ }
  if (userHidden) hide(true);

  let last = performance.now(), heading = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (document.hidden || el.classList.contains('away')) return;
    const scrolling = now - lastScroll < 260;
    if (scrolling && bot.mode === 'robot' && !bot.busy) { auto = true; bot.transform('vehicle', 0.7); }
    if (!scrolling && auto && bot.mode === 'vehicle' && !bot.busy && now - lastScroll > 650) { auto = false; bot.transform('robot', 0.7); }
    bot.moving = scrolling ? 1 : 0;
    const veh = bot.mode === 'vehicle' || (bot.busy && bot.tfTo === 'vehicle');
    const target = veh ? (dir > 0 ? -0.95 : 0.95) : tyaw * 0.35;
    heading += (target - heading) * Math.min(1, dt * 7);
    bot.root.rotation.y = heading;
    bot.root.position.y = veh && bot.spec.vehicle.air ? 9 : 0;
    bot.spin = mini && veh && scrolling ? 6 : 0;
    if (mini) bot.a.walk += ((scrolling ? 1 : 0) - bot.a.walk) * Math.min(1, dt * 5);
    bot.a.yaw += (tyaw * 0.75 - bot.a.yaw) * Math.min(1, dt * 9);
    bot.a.nod += (tnod - bot.a.nod) * Math.min(1, dt * 9);
    tw.update(dt);
    bot.update(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  const api = {
    id, crew, say, el,
    wave() { tw.to(bot.a, { wave: 1 }, 0.25, ease.out); tw.to(bot.a, { wave: 0 }, 0.3, ease.io, 1.5); },
    setAway(v) { if (!userHidden) el.classList.toggle('away', v); },
  };
  return api;
}
