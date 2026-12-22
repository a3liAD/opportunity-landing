// Makes the website in docs/, which GitHub Pages publishes. node build.mjs [address], for example: node build.mjs bystarklabs.com
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import esbuild from 'esbuild';

const address = process.argv[2] ?? (fs.existsSync('address.txt') ? fs.readFileSync('address.txt', 'utf8').trim() : ''), out = 'docs';
const TITLE = 'Opportunity Portal';
const TEXT = 'Jobs, scholarships and trainings across Kurdistan and Iraq, checked and in one place. The ones that fit you come first.';
const read = f => fs.readFileSync(f, 'utf8');
const fill = s => { let before; do { before = s; s = s.replace(/\{\{([\w-]+)\}\}/g, (_, n) => read(`src/partials/${n}.html`).trim()); } while (s !== before); return s; };
const version = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 10); // a changed file gets a new address, so nobody sees an old one

fs.rmSync(out, { recursive: true, force: true }); fs.cpSync('assets', `${out}/assets`, { recursive: true });
const { outputFiles } = await esbuild.build({ entryPoints: ['src/storm/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome100', write: false, legalComments: 'none', logLevel: 'warning' });
const js = outputFiles[0].text, css = ['src/core/base.css', 'src/core/pro.css', 'src/storm/style.css'].map(read).join('\n');
const share = address ? `<meta property="og:url" content="https://${address}/"><meta property="og:image" content="https://${address}/assets/share.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="https://${address}/">` : '';
const html = fill(read('src/storm/index.html')).replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`).replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${TEXT}">
<meta name="theme-color" content="#0B2A20">
<link rel="icon" href="assets/logo.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/InstrumentSans.woff2" as="font" type="font/woff2" crossorigin>
<meta property="og:type" content="website"><meta property="og:title" content="${TITLE}"><meta property="og:description" content="${TEXT}">${share}`)
  .replace('href="style.css"', `href="style.css?v=${version(css)}"`).replace('src="app.js"', `src="app.js?v=${version(js)}"`);
fs.writeFileSync(`${out}/index.html`, html); fs.writeFileSync(`${out}/style.css`, css); fs.writeFileSync(`${out}/app.js`, js);
const home = address ? `https://${address}/` : './';
fs.writeFileSync(`${out}/404.html`, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${TITLE}</title><meta http-equiv="refresh" content="0; url=${home}"></head><body><a href="${home}">${TITLE}</a></body></html>\n`);
fs.writeFileSync(`${out}/robots.txt`, 'User-agent: *\nDisallow: /\n'); // search engines stay out for now, the same rule as the portal
fs.writeFileSync(`${out}/.nojekyll`, ''); if (address) fs.writeFileSync(`${out}/CNAME`, `${address}\n`);
for (const n of ['three', 'lenis']) fs.copyFileSync(`node_modules/${n}/LICENSE`, `${out}/assets/licences/MIT-${n}.txt`);
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`docs/ is ready: ${Math.round(size(out) / 1024)} KB, ${address || 'no address of its own yet'}`);
