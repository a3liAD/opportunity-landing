# The landing page of the Opportunity Portal

This is the first page people see before they open the [Opportunity Portal](https://portal.bystarklabs.com): thousands of job posts fly around in a storm, go through a gate, and come out clean, with the few that fit you on top.

**It is live: https://bystarklabs.com**

- A short **intro** plays while the page loads: the logo, then a small storm of job cards that opens into the first screen.
- **Discover** on the first screen plays the whole page by itself, in 52 seconds. The glass button pauses it, and so do the mouse wheel, a finger, the space bar and the arrow keys.

It is a website of its own. It only links to the portal and never calls it, so a problem here can't touch the portal, and the other way round.

## Change it and put it online

You need [Node.js](https://nodejs.org) 20 or newer, and Chrome for the checks.

```
npm install
npm run build     # makes the website in docs/
npm run check     # opens it at laptop and phone size and looks for errors; pictures in raw/site.jpg
```

Then commit and push to `main`. GitHub Pages publishes the `docs/` folder by itself, usually within a few minutes. To go back, revert the commit and push again.

To see it on your computer, open `docs/index.html` with a double click.

## What is where

| Folder | What it holds |
|---|---|
| `src/storm/` | The page itself: the words (`index.html`), the look (`style.css`), the 3D scenes (`main.js`) and the background colour of each scene (`rooms.js`) |
| `src/core/` | Smooth scrolling, the intro, the Discover tour, the glass buttons and the job cards |
| `src/partials/` | Small pieces used in the page: the logo, the buttons, the cards of the intro |
| `assets/` | Fonts, pictures of the portal, and a still picture of each scene |
| `tools/` | Checks, and the scripts that measure the background or make the still pictures |
| `docs/` | The finished website. Never edit it by hand: `npm run build` makes it again |

`address.txt` holds the website's own address, `bystarklabs.com`. The build writes it into `docs/CNAME`, where GitHub Pages looks for it. The domain is at Namecheap: four `A` records for `@` to GitHub's servers, and a `CNAME` for `www`.

## Good to know

- The numbers on the page (posts, sources, tests) are plain text from 22 December 2026. They don't change by themselves: edit `src/storm/index.html` and `src/storm/main.js`.
- The job titles on the cards are real ones from public posts. Lana is a made-up person on a test copy of the portal.
- People who asked their device for less motion get a calm page with still pictures, and no intro.
- Chrome and Edge bend the picture behind the glass buttons. Other browsers show plain frosted glass.
- After changing colours or moving words, measure again what is behind the logo and the glass button: `node tools/tones.mjs` and `node tools/looks.mjs`, then build.
- Checked at laptop and phone size in Chrome on a laptop, not yet on a real phone.
- Search engines are asked to stay away for now (`robots.txt`, written by `build.mjs`).

## Made with

[three.js](https://threejs.org) and [Lenis](https://lenis.darkroom.engineering) (both MIT). The fonts are Instrument Sans, Public Sans and Noto Sans Arabic (all SIL Open Font License). The licences are in `docs/assets/licences/`.

By Stark Labs, for AI Olympiad 2026.
