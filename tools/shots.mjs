// Photographs the shoe into one contact sheet: node tools/shots.mjs out.jpg "side,,1" "hero,01" "heel,03,1.6"
import { chromium } from '@playwright/test';

const [out, ...shots] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(process.env.RIG ?? 'http://localhost:5188/rig.html');
await page.evaluate(() => window.ready);
const urls = [];
for (const s of shots) {
  const [view, way = '', zoom = '1', tx = '0'] = s.split(',');
  urls.push(
    await page.evaluate(
      ([v, w, z, x]) => {
        window.shot(v, w === 'flat' ? '01' : w || '01', w === 'flat', +z, +x);
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
      },
      [view, way, zoom, tx],
    ),
  );
}
const cols = Math.min(shots.length, 2);
await page.setViewportSize({ width: 900 * cols, height: 600 * Math.ceil(shots.length / cols) });
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},900px)">${urls.map((u) => `<img src="${u}" width=900>`).join('')}`);
await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
await browser.close();
