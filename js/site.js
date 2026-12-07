// Shared behaviour for every page: nav, scroll effects, page wipes, the guide bot.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- nav
const here = (location.pathname.split('/').pop() || 'index.html');
$$('.nav a').forEach((a) => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
const burger = $('.burger'), nav = $('.nav');
if (burger) burger.addEventListener('click', () => { const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });

// ---- scroll progress
const bar = $('#progress');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  if (bar) bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  const rail = $('.rail i');
  if (rail) {
    const r = rail.parentElement.getBoundingClientRect();
    rail.style.height = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height)) * 100 + '%';
  }
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ---- reveal on scroll (+ stagger children). Plain position checks, so nothing stays
// hidden if an observer never fires (background tabs, older browsers).
$$('[data-stagger]').forEach((p) => [...p.children].forEach((c, i) => { c.style.setProperty('--i', i); if (!c.hasAttribute('data-reveal')) c.setAttribute('data-reveal', p.dataset.stagger || ''); }));
let pending = [];
function reveal() {
  if (!pending.length) return;
  const lim = innerHeight * 0.9;
  pending = pending.filter((el) => {
    if (el.getBoundingClientRect().top > lim) return true;
    el.classList.add('in'); countUp(el);
    return false;
  });
}
window.nvReveal = () => { pending = $$('[data-reveal]:not(.in)'); reveal(); };
addEventListener('scroll', reveal, { passive: true });
addEventListener('resize', reveal);
addEventListener('load', () => window.nvReveal());
setTimeout(() => window.nvReveal(), 0);

// ---- count-up numbers: <b data-count="75000" data-suffix="+">
function countUp(root) {
  $$('[data-count]', root).concat(root.matches && root.matches('[data-count]') ? [root] : []).forEach((el) => {
    if (el._done) return; el._done = true;
    const to = +el.dataset.count, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduced) { el.textContent = pre + to.toLocaleString() + suf; return; }
    const t0 = performance.now(), dur = 1300;
    (function tick(now) {
      const u = Math.min((now - t0) / dur, 1), v = Math.round(to * (1 - Math.pow(1 - u, 3)));
      el.textContent = pre + v.toLocaleString() + suf;
      if (u < 1) requestAnimationFrame(tick);
    })(t0);
  });
}

// ---- stepped wipe between pages
addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
  const href = a.getAttribute('href');
  if (!/^[\w-]+\.html(#.*)?$/.test(href) || href.split('#')[0] === here) return;
  e.preventDefault();
  document.body.classList.add('leaving');
  setTimeout(() => { location.href = href; }, reduced ? 0 : 340);
});
addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('leaving'); });

// ---- copy buttons
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const old = b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied!'; } catch (err) { b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = old; }, 1600);
}));

// ---- the guide bot
export let guide = null;
const guideId = document.body.dataset.guide;
if (guideId) {
  import('./guide.js').then(({ initGuide }) => {
    guide = initGuide(guideId);
    window.nvGuide = guide;
    // hide while a [data-noguide] block (e.g. the battle hero) fills the screen
    const blockers = $$('[data-noguide]');
    if (blockers.length) {
      const seen = new Set();
      const bo = new IntersectionObserver((es) => {
        es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        guide.setAway(seen.size > 0);
      }, { threshold: 0.35 });
      blockers.forEach((b) => bo.observe(b));
    }
    // speak as sections reach the middle of the screen
    let lastSaid = null;
    const so = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting && e.target !== lastSaid) { lastSaid = e.target; guide.say(e.target.dataset.say); }
    }, { rootMargin: '-42% 0px -42% 0px' });
    $$('[data-say]').forEach((s) => so.observe(s));
    const hello = document.body.dataset.hello;
    if (hello) setTimeout(() => { if (!lastSaid || scrollY < 80) { guide.say(hello, 5200); guide.wave(); } }, 1100);
    document.dispatchEvent(new CustomEvent('guide-ready', { detail: guide }));
  }).catch((err) => console.warn('Guide unavailable:', err));
}
