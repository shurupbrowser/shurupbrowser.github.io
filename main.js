'use strict';
/* Where the installer lies. Put the file next to index.html or give a full address here. */
const DOWNLOAD_URL = 'Shurupov-Setup.exe';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------------- download buttons ---------------- */
$$('[data-download]').forEach(a => { a.href = DOWNLOAD_URL; a.setAttribute('download', ''); a.addEventListener('click', download); });

/* On the web the installer is stored in pieces (dl/parts.json), because the host takes no file over 25 MB.
   Opened from disk, or without the pieces, the button stays a plain link. */
let loading = false;
async function download(e) {
  if (location.protocol === 'file:') return;
  e.preventDefault();
  if (loading) return;
  loading = true;
  const button = e.currentTarget, label = button.innerHTML;
  let info;
  try { info = await (await fetch('dl/parts.json', { cache: 'no-store' })).json(); }
  catch { loading = false; location.href = DOWNLOAD_URL; return; }
  try {
    const data = new Uint8Array(info.size);
    let at = 0;
    for (const part of info.parts) {
      const reader = (await fetch('dl/' + part)).body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        data.set(value, at);
        at += value.length;
        button.textContent = 'Качаю ' + Math.floor(at / info.size * 100) + '%';
        button.style.setProperty('--p', at / info.size);
      }
    }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (at !== info.size || hash !== info.sha256) throw new Error('broken download');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    link.download = info.name;
    document.body.append(link);
    link.click();
    link.remove();
    button.innerHTML = label;
    button.style.removeProperty('--p');
  } catch {
    button.style.removeProperty('--p');
    button.textContent = 'Не скачалось, нажми ещё раз';
  }
  loading = false;
}
if (!/Windows/.test(navigator.userAgent)) $('.os-note').hidden = false;

/* ---------------- accent (the site wears the browser's theme) ---------------- */
const root = document.documentElement;
const lum = h => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const visible = h => lum(h) > .12 ? h : `color-mix(in srgb, ${h} 55%, #fff)`;
function setAccent(h) { root.style.setProperty('--ac', visible(h)); }

const REAL = [ // themes with a real captured window
  ['rage', 'Ярость', '#ff2a2a'], ['neon', 'Неон', '#ff2bd6'], ['sunset', 'Закат', '#ff8a3d'], ['ocean', 'Океан', '#22d3ee'],
  ['toxic', 'Токсик', '#7dff3a'], ['gold', 'Золото', '#f5c542'], ['amethyst', 'Аметист', '#a78bfa'], ['black', 'Чёрная', '#e4e6ea']
];
const small = () => innerWidth < 700;
const shot = id => `shots/win-${id}${small() ? '-s' : ''}.webp`;
let chosen = REAL[0];

/* ---------------- header, drop, progress ---------------- */
const bar = $('#bar'), dropLine = $('.drop i'), dropHead = $('.drop b');
const heroWin = $('#heroWin'), stage = $('#stage');
const reel = $('#themes');
let mx = 0, my = 0, tick = false;

function onScroll() {
  const y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight), t = clamp(y / max);
  bar.classList.toggle('solid', y > 8);
  dropLine.style.transform = 'scaleY(' + t.toFixed(4) + ')';
  dropHead.style.transform = 'translateY(' + (t * (innerHeight - 11)).toFixed(1) + 'px)';
  if (!still) {
    const p = clamp(y / (innerHeight * .62));
    const e = 1 - (1 - p) ** 3;
    heroWin.style.setProperty('--rx', (24 * (1 - e)).toFixed(2) + 'deg');
    heroWin.style.setProperty('--sc', (.94 + .06 * e).toFixed(4));
    heroWin.style.setProperty('--ty', (-30 * e).toFixed(1) + 'px');
    heroWin.style.setProperty('--sh', (-120 + 240 * p).toFixed(1) + '%');
    const g = $('#globe img');
    if (g) { const r = g.getBoundingClientRect(), k = clamp(1 - r.top / (innerHeight * .9)); g.style.setProperty('--gx', (10 * (1 - k)).toFixed(2) + 'deg'); g.style.setProperty('--gs', (.96 + .04 * k).toFixed(4)); }
  }
  reelUpdate();
  panUpdate();
}
addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', onScroll);

/* cursor light + hero parallax */
if (fine && !still) {
  addEventListener('pointermove', e => {
    root.style.setProperty('--mx', e.clientX + 'px'); root.style.setProperty('--my', e.clientY + 'px');
    if (scrollY < innerHeight) heroWin.style.setProperty('--ry', ((e.clientX / innerWidth - .5) * 5).toFixed(2) + 'deg');
  }, { passive: true });
}

/* ---------------- reveal on scroll ---------------- */
const io = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting) return;
  en.target.classList.add('in'); io.unobserve(en.target);
}), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
$$('[data-in]').forEach((el, i) => { el.style.setProperty('--d', (el.dataset.d || 0) + 's'); io.observe(el); });

/* headings: words rise out of a mask */
$$('h2.mega').forEach(h => { io.observe(h); h.classList.add('sp'); wrapWords(h); });
function wrapWords(h) {
  let k = 0;
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w'; const i = document.createElement('i'); i.textContent = part; i.style.setProperty('--k', k++); w.append(i); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(h);
  h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
  $$('.w', h).forEach(w => w.setAttribute('aria-hidden', 'true'));
}
/* hero heading lines */
const heroLines = $$('.hero .mega .ln > span');
heroLines.forEach((s, i) => s.style.setProperty('--d', (.1 + i * .12) + 's'));
requestAnimationFrame(() => requestAnimationFrame(() => heroLines.forEach(s => s.classList.add('run'))));
$$('.hero [data-in]').forEach((el, i) => setTimeout(() => el.classList.add('in'), 350 + i * 120));

/* ---------------- drips ---------------- */
function makeDrips(el, up) {
  const n = innerWidth < 700 ? 9 : 22;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i');
    const x = (i + .15 + Math.random() * .7) / n * 100;
    d.style.cssText = `--x:${x.toFixed(2)}%;--h:${(24 + Math.random() * (up ? 150 : 90)).toFixed(0)}px;--d:${(Math.random() * 1.2).toFixed(2)}s;--t:${(1.4 + Math.random() * 1.6).toFixed(2)}s`;
    el.append(d);
  }
  io.observe(el);
}
makeDrips($('#drips2'), true);

/* ---------------- hero theme dots ---------------- */
const dotsBox = $('#heroDots');
const heroA = $('#heroA'), heroB = $('#heroB');
let front = heroA, back = heroB, swapping = 0;
REAL.forEach((t, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.style.setProperty('--c', t[2]); b.title = t[1]; b.setAttribute('aria-label', 'Тема «' + t[1] + '»'); b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => pickTheme(i));
  dotsBox.append(b);
});
async function pickTheme(i) {
  const t = REAL[i]; chosen = t;
  $$('button', dotsBox).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  setAccent(t[2]);
  const my = ++swapping;
  back.removeAttribute('srcset'); back.src = shot(t[0]);
  back.alt = 'Окно Shurupov в теме «' + t[1] + '»'; back.removeAttribute('aria-hidden');
  try { await back.decode(); } catch { }
  if (my !== swapping) return;
  back.classList.add('on'); front.classList.remove('on'); front.setAttribute('aria-hidden', 'true');
  [front, back] = [back, front];
}

/* ---------------- marquee of all 51 themes ---------------- */
(() => {
  const list = window.THEMES || [];
  const mk = row => {
    const rowEl = $(row); const items = list.map(t => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tm';
      b.style.setProperty('--c', t[2]); b.style.setProperty('--bgc', t[1]);
      b.innerHTML = '<i></i>' + t[0];
      b.addEventListener('click', () => { setAccent(t[2]); $$('button', dotsBox).forEach(x => x.setAttribute('aria-pressed', 'false')); });
      return b;
    });
    const a = document.createDocumentFragment(); items.forEach(i => a.append(i));
    rowEl.append(a);
    items.forEach(i => { const c = i.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; c.addEventListener('click', () => i.click()); rowEl.append(c); });
  };
  const half = Math.ceil(list.length / 2);
  const all = list.slice();
  window.THEMES = all.slice(0, half); mk('#m1');
  window.THEMES = all.slice(half); mk('#m2');
  window.THEMES = all;
})();

/* ---------------- before / after ---------------- */
(() => {
  const ba = $('#ba'), knob = $('#knob');
  let started = false, drag = false;
  const set = p => { p = clamp(p, 4, 96); ba.style.setProperty('--p', p + '%'); knob.setAttribute('aria-valuenow', Math.round(p)); };
  const at = e => { const r = ba.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
  ba.addEventListener('pointerdown', e => { drag = true; started = true; ba.classList.add('drag'); ba.setPointerCapture(e.pointerId); at(e); });
  ba.addEventListener('pointermove', e => { if (drag) at(e); });
  const end = () => { drag = false; ba.classList.remove('drag'); };
  ba.addEventListener('pointerup', end); ba.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', e => {
    const v = +knob.getAttribute('aria-valuenow'), s = e.shiftKey ? 15 : 5;
    if (e.key === 'ArrowLeft') { set(v - s); e.preventDefault(); } else if (e.key === 'ArrowRight') { set(v + s); e.preventDefault(); } else if (e.key === 'Home') set(4); else if (e.key === 'End') set(96);
    started = true;
  });
  /* both sides load the same site: the old browser drags and fails, Shurupov opens at once */
  const bad = $('.pane.bad', ba), ok = $('.pane.ok', ba);
  let cyc = 0, seen = false;
  async function cycle() {
    const my = ++cyc;
    bad.dataset.s = 'load'; ok.dataset.s = 'load'; bad.classList.remove('run', 'slowshow');
    void bad.offsetWidth; bad.classList.add('run');
    await wait(500); if (my !== cyc) return;
    ok.dataset.s = 'done';
    await wait(2300); if (my !== cyc) return;
    bad.classList.add('slowshow');
    await wait(4000); if (my !== cyc) return;
    bad.dataset.s = 'err'; bad.classList.remove('run');
    await wait(4200); if (my !== cyc) return;
    cycle();
  }
  const demo = new IntersectionObserver(async es => {
    const on = es[0].isIntersecting;
    if (!on) { cyc++; return; }
    if (still) { bad.dataset.s = 'err'; ok.dataset.s = 'done'; return; }
    if (!seen) { seen = true; await wait(400); const t0 = performance.now(); await new Promise(res => { const f = now => { if (started) return res(); const k = (now - t0) / 2600; if (k >= 1) return res(); set(50 + Math.sin(k * Math.PI * 2) * 34 * (1 - k * .6)); requestAnimationFrame(f); }; requestAnimationFrame(f); }); if (!started) set(50); }
    cycle();
  }, { threshold: .55 });
  demo.observe(ba);
})();

/* ---------------- bypass pipeline ---------------- */
(() => {
  const pipe = $('#pipe'), pk = $('#pk'), rail = $('#pipe .rail i'), out = $('#pipeOut'), txt = $('#pipeTxt');
  const nodes = $$('.nodes li', pipe);
  let run = 0, vis = false;
  const cx = i => { const r = nodes[i].getBoundingClientRect(), p = pipe.getBoundingClientRect(); return r.left - p.left + r.width / 2; };
  const reset = () => {
    nodes.forEach(n => n.classList.remove('fail', 'hit', 'rest'));
    out.classList.remove('ok'); txt.textContent = 'Проверяю пути';
    rail.style.transition = 'none'; rail.style.transform = 'scaleX(0)'; pk.style.opacity = 0;
  };
  const rect = () => { const first = cx(0), last = cx(4), p = pipe.getBoundingClientRect(); const rl = $('.rail', pipe); rl.style.left = first + 'px'; rl.style.right = (p.width - last) + 'px'; return [first, last - first]; };
  async function cycle() {
    const my = ++run; reset(); await wait(700); if (my !== run) return;
    const [first, span] = rect();
    pk.style.opacity = 1; pk.style.transition = 'none'; pk.style.transform = `translateX(${first - 80}px)`;
    await wait(40);
    const go = async i => {
      const x = cx(i);
      pk.style.transition = 'transform .75s cubic-bezier(.65,0,.35,1)'; pk.style.transform = `translateX(${x}px)`;
      rail.style.transition = 'transform .75s cubic-bezier(.65,0,.35,1), background .9s'; rail.style.transform = `scaleX(${(x - first) / span})`;
      await wait(850);
    };
    for (let i = 0; i < 3; i++) {
      if (my !== run) return;
      await go(i);
      if (i < 2) { nodes[i].classList.add('fail'); txt.textContent = nodes[i].querySelector('b').textContent + ' не прошёл, пробую дальше'; await wait(650); }
    }
    if (my !== run) return;
    nodes[2].classList.add('hit'); nodes[3].classList.add('rest'); nodes[4].classList.add('rest');
    out.classList.add('ok'); txt.textContent = 'WARP — открыто'; pk.style.opacity = 0;
    await wait(3400); if (my === run && vis) cycle();
  }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !still) cycle(); else if (!vis) { run++; } if (vis && still) { nodes[0].classList.add('fail'); nodes[1].classList.add('fail'); nodes[2].classList.add('hit'); out.classList.add('ok'); txt.textContent = 'WARP — открыто'; } }, { threshold: .4 }).observe(pipe);
})();

/* ---------------- numbers ---------------- */
$$('[data-count]').forEach(el => {
  const to = +el.dataset.count;
  new IntersectionObserver((es, ob) => { if (!es[0].isIntersecting) return; ob.disconnect(); if (still) return; const t0 = performance.now(); const f = now => { const k = clamp((now - t0) / 1400); el.textContent = Math.round(to * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }, { threshold: .6 }).observe(el);
});

/* ---------------- lens + hotspots ---------------- */
(() => {
  const lens = $('#lens'), ball = $('#ball'), img = $('img', lens), tips = $$('#tips article'), hs = $$('.hs', lens);
  const Z = 2.4;
  const src = () => (img.currentSrc || img.src).replace('-s.webp', '.webp');
  let auto = 0, user = false, vis = false;
  const show = i => { hs.forEach((h, k) => h.classList.toggle('on', k === i)); tips.forEach((t, k) => t.classList.toggle('on', k === i)); };
  show(0);
  hs.forEach((h, i) => { h.addEventListener('pointerenter', () => { user = true; show(i); }); h.addEventListener('focus', () => { user = true; show(i); }); h.addEventListener('click', () => { user = true; show(i); }); });
  tips.forEach((t, i) => { t.addEventListener('pointerenter', () => { user = true; show(i); }); });
  setInterval(() => { if (!vis || user) return; auto = (auto + 1) % hs.length; show(auto); }, 3200);
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: .3 }).observe(lens);
  if (!fine) return;
  lens.addEventListener('pointermove', e => {
    const r = lens.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    lens.classList.add('over');
    ball.style.transform = ''; ball.style.left = x + 'px'; ball.style.top = y + 'px';
    ball.style.backgroundImage = `url("${src()}")`;
    ball.style.backgroundSize = (r.width * Z) + 'px ' + (r.height * Z) + 'px';
    ball.style.backgroundPosition = (115 - x * Z) + 'px ' + (115 - y * Z) + 'px';
  });
  lens.addEventListener('pointerleave', () => lens.classList.remove('over'));
})();

/* ---------------- menu popup ---------------- */
(() => {
  const items = $$('#mlist li'), phl = $('#phl'), H = 1160;
  const pick = li => {
    items.forEach(x => x.classList.toggle('on', x === li));
    const y0 = +li.dataset.y0, y1 = +li.dataset.y1;
    phl.style.setProperty('--t', (y0 / H * 100) + '%'); phl.style.setProperty('--h', ((y1 - y0) / H * 100) + '%');
  };
  items.forEach(li => { li.tabIndex = 0; li.addEventListener('pointerenter', () => pick(li)); li.addEventListener('click', () => pick(li)); li.addEventListener('focus', () => pick(li)); });
  pick(items[0]);
  let k = 0, user = false, vis = false;
  items.forEach(li => li.addEventListener('pointerenter', () => user = true));
  new IntersectionObserver(es => vis = es[0].isIntersecting, { threshold: .4 }).observe($('#pop'));
  setInterval(() => { if (!vis || user || still) return; k = (k + 1) % items.length; pick(items[k]); }, 3400);
})();

/* ---------------- themes reel (pinned) ---------------- */
const reelStage = $('#reelStage'), reelName = $('#reelName'), reelSteps = $('#reelSteps'), reelHint = $('#reelHint');
const rs = REAL.map((t, i) => {
  const im = document.createElement('img'); im.className = 'rs'; im.alt = 'Окно Shurupov в теме «' + t[1] + '»'; im.loading = 'lazy'; im.decoding = 'async';
  im.src = shot(t[0]);
  im.width = 3792; im.height = 2559; im.style.setProperty('--c', t[2] + '66');
  const ang = (i * 137.5) * Math.PI / 180; im.style.setProperty('--cx', (50 + Math.cos(ang) * 30) + '%'); im.style.setProperty('--cy', (50 + Math.sin(ang) * 30) + '%');
  reelStage.append(im);
  const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', t[2]); b.setAttribute('aria-label', t[1]);
  b.addEventListener('click', () => { const r = reel.getBoundingClientRect(), top = scrollY + r.top, span = reel.offsetHeight - innerHeight; scrollTo({ top: top + span * ((i + .5) / REAL.length), behavior: still ? 'auto' : 'smooth' }); });
  reelSteps.append(b);
  return im;
});
let reelIdx = -1;
function reelUpdate() {
  const r = reel.getBoundingClientRect(), span = reel.offsetHeight - innerHeight;
  const p = clamp(-r.top / span);
  const inView = r.top < innerHeight * .6 && r.bottom > innerHeight * .4;
  const i = Math.min(REAL.length - 1, Math.floor(p * REAL.length * .999));
  if (!inView) { if (reelIdx !== -1) { reelIdx = -1; setAccent(chosen[2]); } return; }
  if (i === reelIdx) return;
  reelIdx = i;
  rs.forEach((im, k) => im.classList.toggle('on', k <= i));
  $$('button', reelSteps).forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); });
  reelName.textContent = REAL[i][1]; setAccent(REAL[i][2]);
  reelHint.textContent = i === REAL.length - 1 ? 'и ещё 43 темы' : 'Листай вниз';
}

/* ---------------- settings pan ---------------- */
const pan = $('#pan'), panImg = $('#panImg');
function panUpdate() {
  const r = pan.getBoundingClientRect(), k = clamp(1 - (r.top + r.height * .2) / innerHeight);
  const over = Math.max(0, panImg.offsetHeight - pan.offsetHeight);
  panImg.parentElement.style.transform = `translateY(${(-over * clamp(k * 1.25)).toFixed(1)}px)`;
}

/* ---------------- FAQ ---------------- */
$$('#faqList .q').forEach(q => {
  const b = $('button', q);
  b.addEventListener('click', () => {
    const open = !q.classList.contains('open');
    $$('#faqList .q.open').forEach(o => { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); });
    if (open) { q.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  });
});

/* ---------------- video dialog ---------------- */
const vd = $('#video'), vid = $('#vid');
$$('[data-video]').forEach(b => b.addEventListener('click', () => { if (!vid.getAttribute('src')) vid.src = vid.dataset.src; vd.showModal(); vid.play().catch(() => { }); }));
vd.addEventListener('close', () => vid.pause());
vd.addEventListener('click', e => { if (e.target === vd || e.target.hasAttribute('data-vclose')) vd.close(); });

/* ---------------- mobile menu ---------------- */
const burger = $('#burger'), sheet = $('#menuSheet');
function menu(open) {
  burger.setAttribute('aria-expanded', open); sheet.hidden = false;
  document.body.style.overflow = open ? 'hidden' : '';
  requestAnimationFrame(() => sheet.classList.toggle('open', open));
  if (!open) setTimeout(() => { if (!sheet.classList.contains('open')) sheet.hidden = true; }, 500);
  $$('a:not(.btn)', sheet).forEach((a, i) => a.style.transitionDelay = open ? (i * 50) + 'ms' : '0ms');
}
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
$$('a', sheet).forEach(a => a.addEventListener('click', () => menu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { menu(false); burger.focus(); } });

/* magnetic big buttons */
if (fine && !still) $$('.btn.lg, .btn.xl').forEach(b => {
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - .5) * 10}px,${((e.clientY - r.top) / r.height - .5) * 8}px)`; });
  b.addEventListener('pointerleave', () => b.style.transform = '');
});

onScroll();
