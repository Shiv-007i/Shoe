// Prints the pictures used by the bag, the link preview and the no-motion version: npm run stills (with npm run dev running)
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

// name: [time, colorway, slash, crop x, y, w, h]
const stills = {
  draw: [0, '01', 0],
  cut: [1.1, '01', 0],
  real: [2.2, '01', 0],
  apart: [4, '01', 0],
  close: [7.05, '01', 0],
  sole: [11.2, '01', 0],
  box: [17, '01', 0],
  'way-01': [12.6, '01', 0],
  'way-02': [12.6, '02', 0],
  'way-03': [12.6, '03', 0],
  'buy-01': [14.2, '01', 0, 0, 0.06, 0.64, 0.86],
  'buy-02': [14.2, '02', 0, 0, 0.06, 0.64, 0.86],
  'buy-03': [14.2, '03', 0, 0, 0.06, 0.64, 0.86],
  'thumb-01': [14.3, '01', 0, 0.03, 0.09, 0.6, 0.8, 360],
  'thumb-02': [14.3, '02', 0, 0.03, 0.09, 0.6, 0.8, 360],
  'thumb-03': [14.3, '03', 0, 0.03, 0.09, 0.6, 0.8, 360],
};
mkdirSync('public/stills', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(process.env.RIG ?? 'http://localhost:5188/rig.html');
await page.evaluate(() => window.ready);
for (const [name, [t, way, peel, x = 0, y = 0, w = 1, h = 1, out = 1400]] of Object.entries(stills)) {
  const url = await page.evaluate(
    (o) => {
      window.shot(o.t, o.way, o.peel);
      const c = document.querySelector('canvas');
      const d = document.createElement('canvas');
      d.width = o.out;
      d.height = Math.round((o.out * o.h * c.height) / (o.w * c.width));
      d.getContext('2d').drawImage(c, o.x * c.width, o.y * c.height, o.w * c.width, o.h * c.height, 0, 0, d.width, d.height);
      return d.toDataURL('image/webp', 0.86);
    },
    { t, way, peel, x, y, w, h, out },
  );
  writeFileSync(`public/stills/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
console.log(Object.keys(stills).length, 'stills printed');
