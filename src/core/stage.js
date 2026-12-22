// The engine every design shares: smooth scroll, one canvas, a watch on the frame rate, chapters, a quiet version.
import * as THREE from 'three';
import Lenis from 'lenis';
import { Tour } from './tour.js';
import { introCards, openIntro, skipIntro } from './intro.js';

const q = new URLSearchParams(location.search);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x, a = 0, b = 1) => { const t = span(x, a, b); return t * t * (3 - 2 * t); };
export const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
export const inOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const outBack = (t, s = 1.4) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function isPhone() { return matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)').matches; }
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl2', { failIfMajorPerformanceCaveat: false }); } catch { return false; }
}

/* Words slide up from behind a line, one after another. Whole words only, so Arabic and Kurdish letters stay joined. */
function splitWords(el) {
  const label = el.textContent.replace(/\s+/g, ' ').trim();
  let i = 0;
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { f.append(' '); return; }
          const o = document.createElement('span'); o.className = 'w'; o.setAttribute('aria-hidden', 'true');
          const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--i', i++); o.append(s); f.append(o);
        });
        n.replaceWith(f);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = label; el.prepend(sr);
}

export class Stage {
  constructor({ canvas = document.querySelector('canvas.gl'), maxDPR = 1.5, minDPR = 0.62, antialias = true, clear = 0x000000, tiers = 3, name = '', looks = null } = {}) {
    this.name = name;
    this.canvas = canvas;
    this.cap = q.has('cap');                       // frame by frame, for stills and films
    this.quiet = !this.cap && (reduced.matches || q.has('quiet') || !hasWebGL());
    this.frames = []; this.updates = []; this.resizes = [];
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.t = 0; this.y = 0; this.v = 0; this.last = 0; this.running = true; this.shown = false;
    this.tier = 0; this.tiers = tiers;
    document.documentElement.classList.add('js');
    if (window.parent !== window) { // shown inside the overview page
      document.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
      addEventListener('keydown', e => { const k = { Escape: 'overview', ArrowRight: 'next', ArrowLeft: 'prev' }[e.key]; if (k) parent.postMessage('mockups:' + k, '*'); });
    }
    document.querySelectorAll('[data-split]').forEach(splitWords);
    this.chapters = [...document.querySelectorAll('[data-ch]')].map(el => ({ id: el.dataset.ch, el, top: 0, h: 1, p: 0, says: [...el.querySelectorAll('[data-at]')].map(s => { const [a, b] = s.dataset.at.split(',').map(Number); return { el: s, a, b, on: null }; }) }));
    this.by = Object.fromEntries(this.chapters.map(c => [c.id, c]));
    if (this.quiet || this.cap) skipIntro();
    if (this.quiet) { this.goQuiet(); return; }

    if (!this.cap) requestAnimationFrame(() => this.chapters[0]?.says[0]?.el.classList.add('on')); // the first words don't wait for the scene
    this.maxDPR = maxDPR; this.minDPR = minDPR;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: antialias && !isPhone(), alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: this.cap, stencil: false });
    canvas.addEventListener('webglcontextlost', () => { if (this.quiet) return; this.quiet = true; this.running = false; this.lenis?.destroy(); this.chapters.forEach(c => c.says.forEach(s => s.el.classList.remove('on', 'gone'))); this.goQuiet(); }); // the graphics chip gave up: still pictures take over
    this.renderer.setClearColor(clear, 1);
    this.renderer.info.autoReset = false;
    this.dpr = Math.min(devicePixelRatio || 1, isPhone() ? Math.min(maxDPR, 1.6) : maxDPR);
    if (q.has('dpr')) this.dpr = +q.get('dpr');
    if (q.has('tier')) this.tier = +q.get('tier');

    if (document.querySelector('[data-tour]')) this.tour = new Tour(this, looks);
    if (!this.cap) {
      this.lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.2, autoRaf: false });
      addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { this.pointer.tx = e.clientX / innerWidth * 2 - 1; this.pointer.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
      document.addEventListener('visibilitychange', () => { this.last = 0; });
    } else { document.documentElement.classList.add('cap'); }
    addEventListener('resize', () => this.resize());
    /* a link reached with Tab brings its chapter into view */
    document.addEventListener('focusin', e => {
      if (!e.target.matches?.(':focus-visible')) return;
      const s = e.target.closest('[data-at]'); if (!s) return;
      const c = this.chapters.find(c => c.el.contains(s)); const say = c.says.find(x => x.el === s);
      if (say && !say.on) this.to(c.id, lerp(say.a, Math.min(say.b, 1), 0.5));
    });
    document.querySelectorAll('[data-to]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const [id, p] = a.dataset.to.split(','); this.to(id, +(p || 0)); }));
  }

  goQuiet() {
    document.documentElement.classList.add('quiet');
    this.chapters.forEach(c => { if (c.el.dataset.still) { const im = new Image(); im.alt = ''; im.className = 'still'; im.src = isPhone() ? c.el.dataset.still.replace('/stills/', '/stills/phone/') : c.el.dataset.still; c.el.prepend(im); } });
    document.querySelectorAll('[data-to]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); this.by[a.dataset.to.split(',')[0]].el.scrollIntoView(); }));
    document.documentElement.classList.add('ready');
  }

  to(id, p = 0) { this.tour?.pause(); const c = this.by[id]; const y = Math.min(this.max, c.top + c.h * p); if (this.lenis) this.lenis.scrollTo(y, { duration: 1.6 }); else scrollTo(0, y); }

  measure() {
    this.vh = innerHeight; this.vw = innerWidth;
    const y0 = scrollY;
    this.chapters.forEach(c => { const r = c.el.getBoundingClientRect(); c.top = r.top + y0; c.h = r.height; });
    this.max = Math.max(1, document.documentElement.scrollHeight - this.vh);
  }

  resize() {
    if (this.quiet) return;
    // On a phone the address bar comes and goes; only a change of width (or a big one) is a real resize
    const w = innerWidth, h = innerHeight;
    if (this.w === w && isPhone() && Math.abs(h - this.h) < 130 && this.w) { return; }
    this.w = w; this.h = h; this.phone = isPhone();
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.measure();
    this.resizes.forEach(f => f(w, h, this.phone));
    if (this.tour?.on) { this.tour.on = false; this.tour.play(); } // the page has another length now
  }

  setDPR(d) { this.dpr = d; this.renderer.setPixelRatio(d); this.renderer.setSize(this.w, this.h, false); this.resizes.forEach(f => f(this.w, this.h, this.phone, true)); } // true: only the pixels changed, the words are where they were

  /* how far through a chapter: 0 when its top reaches the top of the screen, 1 when the next one does */
  progress(c) { return (this.y - c.top) / Math.max(1, c.h); }
  p(id) { return this.by[id].p; }

  step(dt) {
    this.p01 = clamp(this.y / this.max);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * Math.min(1, dt * 3.2);
    this.pointer.y += (this.pointer.ty - this.pointer.y) * Math.min(1, dt * 3.2);
    for (const c of this.chapters) {
      c.p = this.progress(c);
      for (const s of c.says) {
        const on = c.p >= s.a && c.p <= s.b;
        if (on !== s.on) { s.on = on; s.el.classList.toggle('on', on); s.el.classList.toggle('gone', !on && c.p > s.b); }
      }
    }
    for (const f of this.updates) f(dt, this.t, this);
    this.tour?.dress(dt);
  }

  /* the words, chips, phones and glass buttons: drawn once, too faint to see, so Chrome has built everything it needs for them */
  async warmWords() {
    const frame = () => new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 150); }), hid = this.chapters.flatMap(c => c.says).map(s => s.el).filter(e => !e.classList.contains('on'));
    await Promise.race([Promise.all([...document.querySelectorAll('.say img')].map(im => im.decode?.().catch(() => {}))), new Promise(r => setTimeout(r, 400))]);
    hid.forEach(e => e.classList.add('pre')); this.tour?.button.classList.add('pre'); await frame();
    hid.forEach(e => { e.classList.add('cut'); e.classList.remove('pre'); }); this.tour?.button.classList.remove('pre'); await frame(); hid.forEach(e => e.classList.remove('cut')); // gone at once, no fading out
  }

  /* The sharpness is chosen before anything is shown: every scene is drawn once behind the curtain, which also puts all
     pictures and programs on the graphics chip, so nothing has to be fetched in the middle of a scroll. */
  async warm() {
    const gl = this.renderer.getContext(), px = new Uint8Array(4), cost = [], t0 = performance.now(), frame = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 120); });
    const at = y => { this.y = Math.min(this.max, y); this.chapters.forEach(c => { c.p = this.progress(c); }); const tone = document.body.dataset.tone; for (const f of this.updates) f(0.016, this.t, this); if (tone !== undefined) document.body.dataset.tone = tone; this.renderer.info.reset(); this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    await (this.wordsReady ||= this.warmWords());
    at(0); introCards(); // everything heavy is done: now the cards of the intro may move
    for (const c of this.chapters) {
      at(c.top + c.h * 0.55); await frame(); const t1 = performance.now(); at(c.top + c.h * 0.6); cost.push(performance.now() - t1); await frame();
      if (performance.now() - t0 > 6000) break;
    }
    if (!q.has('dpr')) { cost.sort((a, b) => a - b); const heavy = cost[Math.floor(cost.length * 0.6)]; if (heavy > 24) this.setDPR(Math.max(this.minDPR, this.dpr * Math.max(0.7, Math.sqrt(22 / heavy)))); performance.measure('warm', { start: t0, end: performance.now(), detail: cost.map(x => Math.round(x)) }); }
    at(0);
  }

  /* If it still runs slowly for a while, take one small step down, too small to notice. If that doesn't help, the limit is
     elsewhere (a phone or laptop saving its battery draws 30 a second at most): put it back and leave it. */
  watch(ms) {
    if (!this.shown || this.settled || q.has('dpr') || ms > 250) return;
    this.frames.push(ms); if (this.frames.length < 70) return;
    const s = this.frames.slice(10).sort((x, y) => x - y), mid = s[s.length >> 1], slow = s[Math.floor(s.length * 0.8)], now = Math.max(mid, slow * 0.8); this.frames.length = 0;
    if (this.trial && now > this.trial.was * 0.93) { this.misses = (this.misses || 0) + 1; if (this.misses > 0) { this.setDPR(this.trial.top); if (mid > 36 && this.tier < this.tiers) this.onTier?.(++this.tier); this.settled = true; return; } }
    if (mid > 19.5 || slow > 27) { const low = Math.max(this.minDPR, (this.trial?.top ?? this.dpr) * 0.72); if (this.dpr > low + 0.03) { this.trial = { was: now, top: this.trial?.top ?? this.dpr }; this.setDPR(Math.max(low, this.dpr * 0.86)); } else if (this.tier < this.tiers) this.onTier?.(++this.tier); else this.settled = true; } else this.trial = null;
  }

  start() { this.w = 0;
    if (this.quiet) return;
    this.resize();
    if (this.cap) {
      window.__cap = { max: () => this.max, chapters: () => this.chapters.map(c => [c.id, c.top, c.h]), at: (y, t) => { const dt = Math.max(0, t - this.t); this.y = y; this.t = t; document.documentElement.scrollTop = y; this.step(dt || 0.016); this.renderer.info.reset(); this.draw(); }, info: () => ({ calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles }) };
      this.y = 0; this.step(0.016); this.draw(); this.reveal(); window.__ready = true; return;
    }
    if ('scrollRestoration' in history && !q.has('keep')) { history.scrollRestoration = 'manual'; scrollTo(0, 0); }
    const loop = now => {
      requestAnimationFrame(loop);
      if (document.hidden || !this.running) { this.last = 0; return; }
      const ms = this.last ? now - this.last : 16; this.last = now;
      const dt = Math.min(0.05, ms / 1000);
      this.lenis.raf(now);
      this.y = this.lenis.scroll ?? scrollY; this.v = this.lenis.velocity || 0; this.tour?.tick(dt);
      this.t += dt;
      this.watch(ms); // before drawing: a new size clears the canvas
      this.step(dt);
      this.renderer.info.reset();
      this.draw();
      if (!this.shown) this.reveal();
      window.__fps?.(ms);
    };
    this.warm().then(() => openIntro()).then(() => { this.y = 0; requestAnimationFrame(loop); });
    /* text that arrives late (a font) can move the chapters */
    document.fonts?.ready.then(() => this.measure());
    addEventListener('load', () => this.measure());
  }
  reveal() { this.shown = true; this.frames.length = 0; requestAnimationFrame(() => document.documentElement.classList.add('ready')); }
}

export async function fonts(list) { try { await Promise.all(list.map(([f, s]) => document.fonts.load(f, s))); } catch { /* the fallback face is fine */ } }

/* A picture packed into the script (a file:// page may not hand its own picture files to WebGL) */
export function texture(url, { srgb = true, aniso = 4, mip = true, flipY = true } = {}) {
  const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.flipY = flipY; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.ready = new Promise(r => { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; r(t); }; im.onerror = () => r(t); im.src = url; });
  return t;
}

/* Smooth path through keys [{ s, v: [..] }]; s grows. Tangents by finite differences, flattened at turning points. */
export function path(keys) {
  const n = keys.length, dim = keys[0].v.length, m = [];
  for (let i = 0; i < n; i++) {
    m.push(new Array(dim).fill(0).map((_, d) => {
      if (i === 0 || i === n - 1) return 0;
      const a = (keys[i].v[d] - keys[i - 1].v[d]) / (keys[i].s - keys[i - 1].s), b = (keys[i + 1].v[d] - keys[i].v[d]) / (keys[i + 1].s - keys[i].s);
      if (a * b <= 0) return 0;
      const w1 = 2 * (keys[i + 1].s - keys[i].s) + (keys[i].s - keys[i - 1].s), w2 = (keys[i + 1].s - keys[i].s) + 2 * (keys[i].s - keys[i - 1].s);
      return (w1 + w2) / (w1 / a + w2 / b);
    }));
  }
  return (s, out = []) => {
    let i = 0; while (i < n - 2 && s > keys[i + 1].s) i++;
    const h = keys[i + 1].s - keys[i].s, t = clamp((s - keys[i].s) / h), t2 = t * t, t3 = t2 * t;
    for (let d = 0; d < dim; d++) out[d] = (2 * t3 - 3 * t2 + 1) * keys[i].v[d] + (t3 - 2 * t2 + t) * h * m[i][d] + (-2 * t3 + 3 * t2) * keys[i + 1].v[d] + (t3 - t2) * h * m[i + 1][d];
    return out;
  };
}
