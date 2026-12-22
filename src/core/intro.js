// The intro: the logo comes and goes, then a small storm of cards gathers and opens into the real one. It is plain CSS (only transform and opacity),
// so it stays smooth while the script is busy. It ends as soon as the first screen is ready, and never waits longer than LATEST.
const LOGO = 950, SWIRL = 1250, LATEST = 3900, OPEN = 1100; // the logo stays at least this long; the cards turn at least this long; then it opens
const root = document.documentElement, el = document.querySelector('.intro'); let left = false, cardsAt = 0;

export function skipIntro() { left = true; el?.remove(); root.classList.remove('intro-on'); }

/* the heavy first step is over: the logo may go and the cards may come */
export function introCards() {
  if (!el || cardsAt) return; const wait = Math.max(0, LOGO - performance.now()); cardsAt = performance.now() + wait + 200;
  el.style.setProperty('--wait', wait.toFixed(0) + 'ms'); el.classList.add('cards');
}

export function openIntro(late = false) { // the first screen is ready (or it takes too long: then the still picture of it is behind)
  if (!el || left) return Promise.resolve(); left = true;
  return new Promise(done => setTimeout(() => {
    el.classList.add('open'); done(); setTimeout(() => root.classList.remove('intro-on'), OPEN * 0.42); // the words and the navbar come in while the storm opens
    setTimeout(() => el.remove(), OPEN + 60);
  }, late === true ? 0 : Math.max(0, cardsAt + SWIRL - performance.now())));
}

if (el) { for (const e of ['wheel', 'touchmove']) el.addEventListener(e, x => x.preventDefault(), { passive: false }); setTimeout(() => openIntro(true), Math.max(0, LATEST - performance.now())); }
