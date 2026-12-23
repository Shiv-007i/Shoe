// Screenshots of the real page at moments of the story: node tools/pages.mjs out.jpg 1440x810 0 1.1 14.2
// Shots are times in the film, or s0..s9 for screens down the shop page (after any film times), or i0.9 for seconds into the opening.
// FLAT=1 shows the reduced-motion version (times are then ignored: give scene ids).
import { chromium } from '@playwright/test';

const [out, size, ...shots] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const phone = width < 600;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, reducedMotion: process.env.FLAT ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
const url = process.env.URL ?? 'http://localhost:5188/';
const intro = shots.filter((s) => s.startsWith('i'));
await page.goto(url + (intro.length || process.env.LIVE ? '' : '?steady'));
const imgs = [];
const t0 = Date.now();
for (const s of intro) {
  await page.waitForTimeout(Math.max(0, +s.slice(1) * 1000 - (Date.now() - t0)));
  imgs.push((await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'));
}
await page.waitForSelector('.loader.gone', { state: 'attached', timeout: 25000 });
await page.waitForTimeout(shots[0] === '0' ? 2600 : 600);
for (const s of shots.filter((s) => !s.startsWith('i'))) {
  await page.evaluate((v) => {
    const el = document.getElementById(v);
    if (el) return el.scrollIntoView();
    if (v[0] === 's') {
      if (!document.getElementById('shop')) location.hash = '#/shop';
      return new Promise((f) => setTimeout(() => f(scrollTo(0, +v.slice(1) * innerHeight)), document.getElementById('shop')?.dataset.seen ? 0 : 2400));
    }
    scrollTo(0, (+v / 26.7) * document.querySelector('main').offsetHeight);
  }, s);
  await page.waitForTimeout(1000);
  imgs.push((await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'));
}
const cols = Math.min(shots.length, phone ? 5 : 2);
const w = Math.round(1900 / cols);
const sheet = await browser.newPage({ viewport: { width: w * cols, height: Math.round((w * height) / width) * Math.ceil(shots.length / cols) } });
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)">${imgs.map((u) => `<img src="data:image/jpeg;base64,${u}" width=${w} style="display:block">`).join('')}`);
await sheet.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();
