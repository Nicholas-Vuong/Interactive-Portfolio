// Landing page: boots the battlefield, runs the first-visit intro, wires up hero interactions.
import { Battle } from './battle.js';
import { CREW } from './bots.js';

const $ = (s) => document.querySelector(s);
const body = document.body, canvas = $('#battle'), header = $('.top');
const cap = $('#caption'), fade = $('#fade'), flash = $('#flash'), loading = $('#loading'), tagsEl = $('#tags');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen = false;
try { seen = localStorage.getItem('nv_intro_seen') === '1'; } catch (e) { /* ignore */ }
if (new URLSearchParams(location.search).has('intro')) seen = false;

// split the name into blocks that drop in one by one
const h1 = $('.hero h1');
let li = 0;
h1.innerHTML = h1.textContent.trim().split(' ').map((word) =>
  `<span class="w">${[...word].map((ch) => `<span style="--i:${li++}">${ch}</span>`).join('')}</span>`).join(' ');

const tags = new Map();
let capTimer = 0;
const pos = { x: 0, y: 0, vis: true };
const hooks = {
  cinema(on) { body.classList.toggle('cinema', on); if (on) header.classList.add('hidden'); },
  caption(a, b, dur) {
    cap.querySelector('.c1').textContent = a; cap.querySelector('.c2').textContent = b;
    cap.classList.add('on'); clearTimeout(capTimer);
    capTimer = setTimeout(() => cap.classList.remove('on'), dur * 1000);
  },
  tag(bot, dur) {
    let t = tags.get(bot.id);
    if (!t) {
      const c = CREW[bot.id], el = document.createElement('div');
      el.className = 'bot-tag'; el.style.setProperty('--tc', c.color);
      el.innerHTML = `${c.name}<small>${c.faction.toUpperCase()} ${c.role.toUpperCase()}</small>`;
      tagsEl.appendChild(el);
      tags.set(bot.id, (t = { el, bot, until: 0 }));
    }
    t.until = performance.now() + dur * 1000;
    t.el.classList.add('on');
  },
  flash() { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); },
  live() {
    body.classList.remove('cinema'); body.classList.add('live');
    header.classList.remove('hidden'); cap.classList.remove('on');
    try { localStorage.setItem('nv_intro_seen', '1'); } catch (e) { /* ignore */ }
  },
  frame(b) {
    const now = performance.now();
    for (const t of tags.values()) {
      if (now > t.until) { t.el.classList.remove('on'); continue; }
      b.screenOf(t.bot, pos);
      t.el.style.transform = `translate(${pos.x | 0}px, ${pos.y | 0}px) translate(-50%, -100%)`;
    }
  },
};

let battle = null;
function boot() {
  try {
    battle = new Battle(canvas, hooks);
  } catch (err) {
    console.warn('3D battlefield unavailable:', err);
    body.classList.add('live', 'nogl');
    loading.classList.add('off'); fade.classList.add('off');
    return;
  }
  window.nvBattle = battle;
  loading.classList.add('off');
  setTimeout(() => fade.classList.add('off'), 40);
  if (!seen && !reduced) { scrollTo(0, 0); battle.playIntro(); }
  else battle.settle(true);

  // interactions
  canvas.addEventListener('pointermove', (e) => {
    battle.mx = (e.clientX / innerWidth) * 2 - 1; battle.my = (e.clientY / innerHeight) * 2 - 1;
    if (battle.mode === 'live') canvas.style.cursor = battle.botAt(e.clientX, e.clientY) ? 'pointer' : 'crosshair';
  });
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || battle.mode !== 'live') return;
    const bot = battle.botAt(e.clientX, e.clientY);
    if (bot) battle.poke(bot);
    else { const p = battle.groundAt(e.clientX, e.clientY); if (p) battle.strike(p); }
  });
  const onScroll = () => {
    battle.scroll = Math.min(1, scrollY / innerHeight);
    battle.active = scrollY < innerHeight * 1.02;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  addEventListener('resize', () => battle.resize());

  const skip = () => { if (battle.mode === 'intro') { flash.classList.remove('on'); battle.settle(true); } };
  $('#skip').addEventListener('click', skip);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'Enter') skip(); });
  $('#replay').addEventListener('click', () => {
    scrollTo({ top: 0, behavior: 'instant' });
    body.classList.remove('live');
    for (const t of tags.values()) t.until = 0;
    battle.active = true;
    battle.playIntro();
  });
}
// let the loading screen paint before the heavy world build
setTimeout(boot, 60);

// the cassette tiles further down the page
const tiles = $('.tiles');
if (tiles) import('./tapes.js').then(({ initTapes }) => { window.nvTapes = initTapes(tiles); }).catch((err) => console.warn('Cassette tiles unavailable:', err));
