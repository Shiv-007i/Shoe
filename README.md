# OFFSTEP: SHIFT-01

A scroll-driven site for a sneaker that doesn't exist.

**One orange slash cuts through every scene. On one side the shoe is a pencil drawing. On the other, it's real.** Scroll moves the slash. Scroll back and the shoe returns to pencil. On the buying page you drag the slash yourself.

![The slash crossing the shoe](public/stills/cut.webp)

OFFSTEP is a fictional brand and this is a demo. The bag and the checkout checklist work, but payment stops at "coming soon". It never asks for a card, and delivery details are never saved or sent.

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

## How it's made

No Blender, no downloaded models, no photos. Everything is code.

| Where | What |
|---|---|
| `tools/shoe/` | Builds the shoe. A foot-shaped form is described by curves, panels are cut out of its surface, stitches follow the panel edges, and the sole is sculpted from distance fields. `npm run shoe` writes `public/shoe.bin`, plus a lighter one for phones. |
| `src/shoe/materials.ts` | Mesh, suede, foam, rubber and TPU, with textures drawn by formula |
| `src/stage/ink.ts` | The pencil. Strokes stick to the shoe's surface and keep a steady width as the camera moves. |
| `src/stage/composite.ts` | The Cut. Decides for every pixel whether you see the drawing or the shoe. |
| `src/stage/story.ts` | The whole story in one table: scene times, camera, and slashes |
| `src/stage/kick.ts` | The one place with physics. It loads only if you kick the box. |
| `src/shop/` | Product panel, bag, size guide, checkout checklist |
| `tools/stills.mjs` | Prints the pictures for the bag and the no-motion version (`npm run stills`, with the dev server on port 5188: `npx vite --port 5188`) |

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
- [Real-Time Hatching](https://gfx.cs.princeton.edu/proj/hatching/hatching.pdf) by Praun et al.: strokes that keep their density as you move closer
