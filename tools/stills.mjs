// Prints every flat picture the site uses: npm run stills (with npx vite --port 5188 running)
import { chromium } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const only = process.argv[2];
const scenes = { draw: 0, cut: 1.1, real: 2.2, apart: 4, close: 7.05, sole: 11.2, print: 16, box: 'p4' };
const save = (name, url) => writeFileSync(`public/stills/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
if (!only) rmSync('public/stills', { recursive: true, force: true });
mkdirSync('public/stills', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const open = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(process.env.RIG ?? 'http://localhost:5188/rig.html');
  await page.evaluate(() => window.ready);
  return page;
};
const film = async () => {
  const page = await open(1600, 900);
  save('footprint', await page.evaluate(() => window.stage.footprint()));
  for (const [name, t] of Object.entries(scenes))
    save(name, await page.evaluate(async (v) => {
      await window.shot(String(v), 'shift', '01', 0);
      const c = document.querySelector('canvas');
      const d = Object.assign(document.createElement('canvas'), { width: 1400, height: 788 });
      d.getContext('2d').drawImage(c, 0, 0, 1400, 788);
      return d.toDataURL('image/webp', 0.86);
    }, t));
};
// Each shoe as a printed sticker: two poses, three slightly different pulls of each, stacked in one strip.
const stickers = async (model) => {
  const page = await open(800, 540);
  for (const way of ['01', '02', '03'])
    save(`flat-${model}-${way}`, await page.evaluate(async ([m, y]) => {
      const c = document.querySelector('canvas');
      const d = Object.assign(document.createElement('canvas'), { width: 800, height: 540 * 6 });
      const tall = m === 'stomp' || m === 'scout';
      const base = { az: -0.3, el: 0.1, dist: tall ? 8.7 : 7.1, tx: 0.02, ty: tall ? 1.22 : 0.82 };
      const poses = [base, { ...base, az: -0.5, pitch: -0.3, y: 0, ty: base.ty + 0.02, dist: base.dist * 1.06 }];
      for (let i = 0; i < 6; i++) {
        await window.sticker(m, y, poses[i < 3 ? 0 : 1], (i % 3) * 13.7);
        d.getContext('2d').drawImage(c, 0, i * 540);
      }
      return d.toDataURL('image/webp', 0.8);
    }, [model, way]));
};
await Promise.all([!only && film(), ...['shift', 'skid', 'stomp', 'slip', 'spring', 'scout', 'spike', 'siesta'].filter((m) => !only || m === only).map(stickers)]);
await browser.close();
console.log('printed');
