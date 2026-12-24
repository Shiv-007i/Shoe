# OFFSTEP

A site for eight sneakers that don't exist.

**One orange slash cuts through every scene. On one side the shoe is a pencil drawing. On the other, it's real.** Scroll moves the slash. Scroll back and the shoe returns to pencil. Keep going and it turns into a screen print, which is the door to the shop: a second page, completely flat. Along the way each shoe gets its own 3D chapter and its own move.

![The slash crossing the shoe](public/stills/cut.webp)

OFFSTEP is a fictional brand and this is a demo. The bag and the checkout checklist work, and your order gets packed, one box for every pair, but payment stops at "coming soon". It never asks for a card, and delivery details are never saved or sent.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev        # development
npm run build      # finished site in dist/
npm run preview    # serve the finished site
npm test           # browser tests, against the finished site (build first)
```

`npm test` needs Playwright's browser once: `npx playwright install chromium`.

## Put it online

It is a plain static site: no server, no database, no keys. On [Vercel](https://vercel.com/new), import this repository and press Deploy. `vercel.json` has the caching and security rules, and the local preview uses the same ones, so the tests cover them. Every push to `main` then updates the live site.

## How it's made

No Blender, no downloaded models, no photos. Everything is code.

| Where | What |
|---|---|
| `src/models.ts` | The range: eight shoes, three colorways each, with prices and every colour |
| `tools/shoe/` | The shoe factory. `kit.ts` holds the shared pieces, `models.ts` the eight designs. A foot-shaped form is described by curves, panels are cut out of its surface, stitches follow the panel edges, and the sole is sculpted from distance fields. `npm run shoe` writes `public/shoes/`, with a lighter version of each for phones (`npm run shoe -- skid` for just one). |
| `src/shoe/materials.ts` | Mesh, suede, foam, rubber and TPU, with textures drawn by formula |
| `src/stage/ink.ts` | The pencil. Strokes stick to the shoe's surface and keep a steady width as the camera moves. |
| `src/stage/composite.ts` | The Cut. Decides for every pixel whether you see the drawing, the shoe or the print. Also draws the moving wallpaper. |
| `src/stage/story.ts` | The whole story in one table: scene times, camera, slashes, every shoe's signature move, and the packing scene |
| `src/Lineup.tsx`, `src/shop/Reel.tsx` | One chapter per shoe, and the strip for trying them all on |
| `src/route.ts` | The two pages (`#/` and `#/shop`), so Back, Forward and shared links work |
| `src/shop/Mood.tsx` | "Today I am…": pick a mood, and the page turns into the shoe that fits |
| `src/Intro.tsx` | The opening, which is also the loader. It marches in time until the shoe is ready. Long on the first visit, short after that. |
| `src/Bubble.ts` | The drop of ink that opens the shop and drains back into its button |
| `src/shop/Shop.tsx`, `Art.tsx` | The flat shop: one living poster per shoe |
| `src/stage/things.ts`, `src/stage/air.ts` | What floats around each shoe (alarm clocks, ducks, trophies, eyeballs), and how it is placed, drifts, and jumps when the shoe lands |
| `src/stage/packing.ts` | The checkout. Every pair gets its own box: up to four are packed side by side, bigger orders take turns, and finished boxes jump onto a pile |
| `src/stage/kick.ts` | The one place with physics. It loads only if you kick the pile. |
| `src/shop/` | Product panel, bag, size guide, checkout checklist |
| `tools/stills.mjs` | Prints the flat art: two poses of every shoe, three hand-drawn wobbles of each (`npm run stills`, with the dev server on port 5188: `npx vite --port 5188`) |

Add `?steady` to the address to skip the opening and hold idle movement still. The tests use it.

People who turn off motion, or whose browser can't run 3D, get a complete printed version of the page.

## Built with

[Three.js](https://threejs.org), [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Lenis](https://github.com/darkroomengineering/lenis), [Rapier](https://rapier.rs), [meshoptimizer](https://github.com/zeux/meshoptimizer), [Vite](https://vite.dev) and [Playwright](https://playwright.dev).
Type: Anybody, Schibsted Grotesk and Covered By Your Grace, all open fonts from Fontsource.

## Ideas that shaped it

No code was copied from these. They were studied, and the ideas rebuilt.

- [Oryzo](https://oryzo.ai): an object growing out of its own blueprint
- [Anime.js](https://animejs.com): an exploded object turning back into a labelled drawing
- [R3F Sketch Material](https://github.com/abhishekmill/R3FSketchMaterial) by Abhishek Verma: hatching that stays attached to the object
- [Sketchy pencil effect](https://tympanus.net/codrops/2022/11/29/sketchy-pencil-effect-with-three-js-post-processing/) by Maya Nedeljković Batić, and [Moebius-style shading](https://blog.maximeheckel.com/posts/moebius-style-post-processing/) by Maxime Heckel: outlines from surface direction and depth
- [Graza](https://www.graza.co): one flat colour per product, and nothing else to separate them
- [MSCHF](https://store.mschf.com): products as cut-out objects, with no boxes around them
- [1820 Productions](https://tympanus.net/codrops/2026/02/13/1820-productions-minimal-design-maximal-motion/): a long opening once, a short one afterwards
- [Real-Time Hatching](https://gfx.cs.princeton.edu/proj/hatching/hatching.pdf) by Praun et al.: strokes that keep their density as you move closer
