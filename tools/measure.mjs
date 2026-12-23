// Scrolls the whole built site down and up, and reports how steady the frames are.
// node tools/measure.mjs 1440x810          (npm run preview -- --port 4188 must be running)
import { chromium } from '@playwright/test';

const [width, height] = (process.argv[2] ?? '1440x810').split('x').map(Number);
const phone = width < 600;
const browser = await chromium.launch({ headless: !process.env.SHOW, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2.5 : 1.25, isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
const started = Date.now();
await page.goto('http://localhost:4188/');
await page.waitForSelector('.loader.gone', { state: 'attached' });
const ready = Date.now() - started;
if (process.env.SLOW) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
await page.waitForTimeout(2500);
const r = await page.evaluate(async () => {
  const run = (from, to, ms) =>
    new Promise((done) => {
      const out = [];
      const max = document.documentElement.scrollHeight - innerHeight;
      const t0 = performance.now();
      let last = t0;
      const f = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        scrollTo(0, (from + (to - from) * k) * max);
        out.push([now - last, (scrollY / document.querySelector('main').offsetHeight) * 26.7]);
        last = now;
        k < 1 ? requestAnimationFrame(f) : done(out.slice(2));
      };
      requestAnimationFrame(f);
    });
  const all = [...(await run(0, 1, 17000)), ...(await run(1, 0, 9000))];
  const d = all.map((a) => a[0]).sort((a, b) => a - b);
  const at = (p) => +d[Math.floor(d.length * p)].toFixed(1);
  return {
    frames: d.length, middle: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(0.9999), over50: d.filter((x) => x > 50).length,
    slowestAt: all.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([ms, t]) => `${ms.toFixed(0)}ms at ${t.toFixed(1)}`),
    canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height],
  };
});
console.log(`${width}x${height}`, { ready, ...r });
await browser.close();
