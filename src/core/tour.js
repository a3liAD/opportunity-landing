// "Discover": the page plays itself. While words are on screen it moves slowly, so there is time to read; in between it glides to the next ones.
// Scrolling, touching or pressing a scroll key hands the page back at once; the small button continues from wherever the visitor is.
import { clamp, path } from './stage.js';
import { glass } from './glass.js';

const READ = [2, 3];            // seconds a block of words stays: short ones 2, long ones up to 3
const GLIDE = [1.5, 4.2];       // seconds between two blocks
const GLIDE_SPEED = 0.55;       // screens a second
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab']);
const words = el => { const c = el.cloneNode(true); c.querySelectorAll('.w, a, button, img').forEach(x => x.remove()); return c.textContent.trim().split(/\s+/).filter(Boolean).length; };

export class Tour {
  constructor(st, looks) {
    this.st = st; this.looks = looks; st.chapters.forEach(c => c.says.forEach(s => { s.words = words(s.el); s.more = +(s.el.dataset.more || 0); // extra seconds for scenes with more to watch
      })); this.on = false; this.begun = false; this.t = 0;
    const b = this.button = document.createElement('button'); b.type = 'button'; b.className = 'tour'; b.hidden = true;
    b.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="rail" cx="18" cy="18" r="15.5"/><circle class="done" cx="18" cy="18" r="15.5" pathLength="100"/><path class="i-pause" d="M14 12.5v11M22 12.5v11"/><path class="i-play" d="M15 11.8v12.4L25 18z"/></svg><span></span>';
    this.ring = b.querySelector('.done'); this.label = b.querySelector('span'); document.body.append(b); glass(b); document.querySelectorAll('[data-tour]').forEach(glass);
    b.addEventListener('click', () => this.on ? this.pause(true) : this.play());
    document.querySelectorAll('[data-tour]').forEach(x => x.addEventListener('click', () => { this.play(); this.button.focus({ preventScroll: true }); }));
    addEventListener('wheel', e => { if (this.on && (this.t > 0.6 || Math.abs(e.deltaY) > 60)) this.pause(); }, { passive: true, capture: true });
    addEventListener('touchmove', () => this.pause(), { passive: true });
    addEventListener('pointerdown', e => { if (e.clientX >= document.documentElement.clientWidth) this.pause(); }); // the scroll bar
    addEventListener('keydown', e => { if (!this.on) return; if (e.key === ' ' && e.target !== b) { e.preventDefault(); this.pause(true); } else if (KEYS.has(e.key)) this.pause(); });
  }

  /* one stop for each block of words: where it begins and ends on the page, and how long it takes to read */
  stops() {
    const { chapters, max } = this.st, out = [];
    for (const c of chapters) for (const s of c.says) {
      const n = s.words; if (!n) continue;
      const a = c.top + c.h * s.a, b = Math.min(max, c.top + c.h * s.b), last = out.at(-1);
      if (last && a < last.b - (last.b - last.a) * 0.5) { last.a = Math.max(last.a, a); last.b = Math.min(last.b, b); last.n += n; } else out.push({ a, b, n, more: s.more });
    }
    this.first1 = out[0].b; this.last0 = out.at(-1).a - innerHeight * 0.06; // the last screen has its own buttons: ours leaves before it
    return out.map(({ a, b, n, more }) => ({ a: a + (b - a) * 0.07, b: b >= max - 1 ? max : b - (b - a) * 0.09, time: clamp(1.2 + n * 0.06, ...READ) + more }));
  }

  plan(from) {
    const keys = [{ s: 0, v: [from] }]; let t = 0, y = from;
    this.stops().forEach((s, i) => {
      if (i === 0 || s.b <= from + 8) return;           // the first screen has been read: that is where the button is
      if (from < s.a) { t += clamp((s.a - y) / (GLIDE_SPEED * innerHeight), ...GLIDE); keys.push({ s: t, v: [s.a] }); t += s.time; } else t += Math.max(1.4, s.time * (s.b - from) / (s.b - s.a));
      keys.push({ s: t, v: [s.b] }); y = s.b;
    });
    return { at: path(keys.length > 1 ? keys : [...keys, { s: 0.1, v: [from] }]), end: t };
  }

  play() {
    if (this.st.quiet || this.on) return;
    if (!this.st.shown) { this.waiting = true; return; } // pressed while the page is still loading
    this.waiting = false; Object.assign(this, this.plan(this.st.y)); this.t = 0; this.on = this.begun = true; this.show();
  }

  pause(glide = false) {
    this.waiting = false; if (!this.on) return;
    this.on = false; this.show(); if (glide) this.st.lenis.scrollTo(this.st.y + (this.speed || 0) * 0.17, { duration: 0.5, easing: t => 1 - (1 - t) ** 3 }); // slows to a stop
  }

  show() { this.button.hidden = !this.begun; this.button.classList.toggle('playing', this.on); this.label.textContent = this.on ? 'Pause' : 'Continue'; this.button.setAttribute('aria-label', this.on ? 'Pause the tour' : 'Continue the tour'); }

  /* the glass turns light or dark, and as thick as it has to be, for what is behind it here (measured by tools/looks.mjs) */
  dress(dt) {
    const { st } = this, ch = st.chapters; let i = 0; while (i < ch.length - 1 && st.y >= ch[i + 1].top) i++; const u = i + clamp(ch[i].p), L = this.looks?.[st.phone ? 'tall' : 'wide']; if (!L) return;
    const [, tone, tint] = L.findLast(x => u >= x[0]); this.tint = this.tint === undefined ? tint : this.tint + (tint - this.tint) * Math.min(1, dt * 7);
    if (tone !== this.tone) { this.tone = tone; this.button.classList.toggle('lite', tone === 1); }
    const v = this.tint.toFixed(2); if (v !== this.last) { this.last = v; this.button.style.setProperty('--tint', v); }
  }

  /* once a frame: where the page should be now */
  tick(dt) {
    const { st } = this; if (this.waiting) this.play();
    if (this.on) {
      this.t += dt; const y = this.at(Math.min(this.t, this.end))[0]; this.speed = (y - st.y) / Math.max(dt, 0.001);
      st.lenis.scrollTo(y, { immediate: true, force: true }); st.y = y;
      if (this.t >= this.end) { this.on = this.begun = false; this.show(); }
    }
    if (this.begun) { const away = st.y > this.last0 || (st.phone && st.y < this.first1) || (!this.on && st.y < innerHeight * 0.25); if (away !== this.button.hidden) this.button.hidden = away; }
    const k = Math.round(clamp(st.y / st.max) * 200) / 2; if (this.begun && k !== this.k) { this.k = k; this.ring.style.strokeDashoffset = 100 - k; }
  }
}
