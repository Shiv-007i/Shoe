// Photographs moments of the story into one contact sheet.
// node tools/shots.mjs out.jpg 1440x810 0 1.1 "12.4,skid,03" "14.2,shift,02,.5" p2.6,stomp      (time in screens or p + packing seconds, shoe, colorway, slash)
import { chromium } from '@playwright/test';

const [out, size, ...shots] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(process.env.RIG ?? 'http://localhost:5188/rig.html');
await page.evaluate(() => window.ready);
const urls = [];
for (const s of shots) {
  const [t, model = 'shift', way = '01', peel = '0'] = s.split(',');
  urls.push(
    await page.evaluate(async ([a, b, c, d]) => {
      await window.shot(a, b, c, +d);
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);
    }, [t, model, way, peel]),
  );
}
const cols = Math.min(shots.length, width < height ? 5 : 2);
const w = Math.round(1900 / cols);
await page.setViewportSize({ width: w * cols, height: Math.round((w * height) / width) * Math.ceil(shots.length / cols) });
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)">${urls.map((u) => `<img src="${u}" width=${w} style="display:block">`).join('')}`);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();
