// Liquid glass, like the buttons of iOS 26: the page behind the button is bent at the rounded edge, a little differently for red, green and
// blue, as in real glass. Chrome and Edge can bend it; other browsers get frosted glass from the style sheet.
const NS = 'http://www.w3.org/2000/svg'; let defs, count = 0;
const bends = () => !!navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium');

/* how far a ray is moved by a rounded edge, for every pixel of the button: red = sideways, green = up and down, grey = not at all */
function lens(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), r = Math.min(w, h) / 2, edge = r * 0.62, thick = r * 1.45, D = new Float32Array(w * h * 2); let most = 0.001;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2, qx = Math.max(Math.abs(px) - (w / 2 - r), 0) * Math.sign(px), qy = Math.max(Math.abs(py) - (h / 2 - r), 0) * Math.sign(py), len = Math.hypot(qx, qy), t = Math.min(1, Math.max(0.02, (r - len) / edge)); if (t >= 1 || !len) continue;
    const s = 1 - t, a = Math.atan(s / Math.sqrt(1 - s * s)), move = Math.min(r * 1.25, thick * (0.35 + 0.65 * Math.sqrt(1 - s * s)) * Math.tan(a - Math.asin(Math.sin(a) / 1.5))), i = (y * w + x) * 2; D[i] = -qx / len * move; D[i + 1] = -qy / len * move; most = Math.max(most, move);
  }
  for (let i = 0; i < w * h; i++) { im.data[i * 4] = 127.5 + 127.5 * D[i * 2] / most; im.data[i * 4 + 1] = 127.5 + 127.5 * D[i * 2 + 1] / most; im.data[i * 4 + 2] = 127; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  return { url: c.toDataURL(), scale: most * 2 };
}

export function glass(el) {
  el.classList.add('glass');
  el.addEventListener('pointermove', e => { const q = el.getBoundingClientRect(); el.style.setProperty('--px', ((e.clientX - q.left) / q.width * 100).toFixed(0) + '%'); });
  if (!bends()) return;
  if (!defs) { defs = document.createElementNS(NS, 'svg'); defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.setAttribute('aria-hidden', 'true'); defs.style.position = 'absolute'; document.body.append(defs); }
  const id = 'glass' + ++count, f = document.createElementNS(NS, 'filter'); f.id = id; defs.append(f); let W = 0, H = 0;
  const cut = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (!w || !h || (w === W && h === H)) return; W = w; H = h; const { url, scale } = lens(w, h);
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
    const one = (n, k, row) => `<feDisplacementMap in="soft" in2="map" scale="${(scale * k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${row}" result="c${n}"/>`;
    f.innerHTML = `<feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.25" result="soft"/>${one(1, 1, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0')}${one(2, 0.93, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0')}${one(3, 0.86, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0')}<feBlend in="c1" in2="c2" mode="screen" result="c12"/><feBlend in="c12" in2="c3" mode="screen" result="all"/><feColorMatrix in="all" type="saturate" values="1.35"/>`;
    el.style.backdropFilter = `url(#${id})`;
  };
  new ResizeObserver(cut).observe(el); cut();
}
