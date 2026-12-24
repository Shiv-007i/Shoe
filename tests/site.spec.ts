import { Locator, Page, expect, test } from '@playwright/test';
import { airAt } from '../src/stage/air';
import { LINEUP, at, moveAt, poseAt } from '../src/stage/story';

const END = 25.7;
/** Compare the picture alone: the words around it have their own timing. */
const ONLY_3D = 'main, header, .shop, .tapes { visibility: hidden !important }';
/** `?steady` skips the opening and holds idle movement still, so pictures can be compared. */
const open = async (page: Page, query = '?steady') => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/' + query);
  await page.waitForSelector('.loader.gone', { state: 'attached' });
  return errors;
};
const go = async (page: Page, t: number, wait = 700) => {
  await page.evaluate(([v, end]) => scrollTo(0, (v * document.querySelector('main')!.offsetHeight) / (end + 1)), [t, END]);
  await page.waitForTimeout(wait);
};
const inShop = (page: Page) => expect(page.locator('#shop')).toBeVisible();
const toShop = async (page: Page) => {
  if (await page.locator('#shop').count()) return page.evaluate(() => scrollTo(0, 0));
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Shop' }).click();
  await inShop(page);
  await expect(page.locator('.ink-ring')).toHaveCount(0);
};
const poster = async (page: Page, id: string) => {
  await page.locator('.shelf').getByRole('button', { name: id }).click();
  await page.waitForTimeout(1300);
  return page.locator(`#shop-${id.split('-')[0].toLowerCase()}`);
};
const fillDoor = async (order: Locator) => {
  await order.getByLabel('Name').fill('Test Person');
  await order.getByLabel('Address').fill('1 Test Street');
  await order.getByLabel('City').fill('Testpur');
  await order.getByLabel('PIN code').fill('400001');
};

/** The share of pixels that visibly differ between two pictures. */
const changed = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (pics) => {
      const [x, y] = await Promise.all(
        pics.map(async (p) => {
          const i = await createImageBitmap(new Blob([Uint8Array.from(atob(p), (c) => c.charCodeAt(0))]));
          const g = new OffscreenCanvas(i.width, i.height).getContext('2d')!;
          g.drawImage(i, 0, 0);
          return g.getImageData(0, 0, i.width, i.height).data;
        }),
      );
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 60) n++;
      return n / (x.length / 4);
    },
    [a.toString('base64'), b.toString('base64')],
  );

test('the story plays, and plays back the same', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(2400);
  const canvas = page.locator('canvas');
  const seen: Buffer[] = [];
  // Every shoe has to be in the studio before pictures can be compared.
  await page.waitForTimeout(4500);
  const times = [0.9, 4, 7.6, 10, 12.6, 14.93, 17.3, 20.4, 25.4];
  for (const t of times) {
    await go(page, t);
    seen.push(await canvas.screenshot({ style: ONLY_3D }));
  }
  for (let i = times.length - 1; i >= 0; i--) {
    await go(page, times[i]);
    // Graphics cards round the last digit differently now and then, so ask what an eye would see.
    expect(await changed(page, seen[i], await canvas.screenshot({ style: ONLY_3D })), `scene at ${times[i]} differs on the way back up`).toBeLessThan(0.0002);
  }
  expect(new Set(seen.map((b) => b.length)).size).toBe(times.length);
  expect(errors).toEqual([]);
});

test('the air is full around every shoe, and clears where it would be in the way', () => {
  for (const t of [0, 2, at.soleHold, at.line + 1, at.buy - 0.2, at.buyHold]) expect(airAt(t), `${t}`).toBeGreaterThan(0.95);
  // The parts and their notes, the close-ups, and the flat print stay as they are.
  for (const t of [at.apartHold, at.mesh, at.tpu, at.print, at.end]) expect(airAt(t), `${t}`).toBeLessThan(0.001);
});

test('every shoe moves, gently and without jumps', () => {
  for (const id of ['shift' as const, ...LINEUP]) {
    let last = moveAt(id, 0);
    let most = 0;
    for (let s = 1 / 60; s < 12; s += 1 / 60) {
      const m = moveAt(id, s);
      most = Math.max(most, Math.abs(m.y) + Math.abs(m.pitch) + Math.abs(m.roll) + Math.abs(m.turn));
      for (const k of ['y', 'roll', 'pitch', 'turn'] as const) {
        expect(Math.abs(m[k]), `${id} ${k} is too big`).toBeLessThan(0.5);
        expect(Math.abs(m[k] - last[k]), `${id} ${k} jumps`).toBeLessThan(0.12);
      }
      last = m;
    }
    expect(most, `${id} stands still`).toBeGreaterThan(0.05);
  }
});

test('OFFSTEP has left before Move different arrives', async ({ page }) => {
  await open(page);
  let met = false;
  for (let t = 1.2; t < 2.6; t += 0.06) {
    await go(page, t, 60);
    if (!(await page.locator('#real').evaluate((e) => e.classList.contains('on')))) continue;
    met = true;
    expect(poseAt(t, false).word, `both headlines at ${t.toFixed(2)}`).toBeLessThan(0.02);
  }
  expect(met).toBe(true);
});

test('runs under the live site\'s security rules, and can be shared', async ({ page }) => {
  const res = (await page.goto('/?steady'))!;
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  const picture = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect((await page.request.get(picture!)).headers()['content-type']).toBe('image/jpeg');
});

test('the pictures in the reel wait until the 3D is ready', async ({ page }) => {
  let early = 0;
  let opened = false;
  page.on('request', (r) => r.url().includes('/flat-') && !opened && early++);
  await page.route('**/shoes/shift.bin', async (r) => {
    await new Promise((f) => setTimeout(f, 1500));
    opened = true;
    await r.continue();
  });
  await open(page);
  expect(early).toBe(0);
  await go(page, 23.8, 1200);
  expect(await page.locator('.reel .sticker').first().evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('flat-shift');
});

test('the opening plays, can be hurried, and is short the second time', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.march b')).toBeVisible();
  await expect(page.locator('.crash').first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.intro.gone')).toBeAttached({ timeout: 15000 });
  await page.reload();
  await expect(page.locator('.crash').first()).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Space');
  await expect(page.locator('.march b')).toHaveCount(0);
  await expect(page.locator('.intro.gone')).toBeAttached();
  expect(errors).toEqual([]);
});

test('the shop is its own page, and Back returns to the film where it was left', async ({ page }) => {
  const errors = await open(page);
  await go(page, 4);
  const main = page.getByRole('navigation', { name: 'Main' });
  await main.getByRole('button', { name: 'Shop' }).click();
  await expect(page.locator('.ink-ring')).toHaveCount(3);
  await inShop(page);
  await expect(page).toHaveURL(/#\/shop$/);
  await expect(page).toHaveTitle(/treat your feet/);
  await expect(page.getByRole('heading', { name: 'Treat your feet' })).toBeFocused();
  await expect(page.locator('main')).toBeHidden();
  await expect(page.locator('.end-2d button')).toHaveText(['Pick a pair']);
  await poster(page, 'SKID-02');
  await page.goBack();
  await expect(page.locator('#shop')).toHaveCount(0);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#apart')).toHaveClass(/on/);
  await page.goForward();
  await inShop(page);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  await main.getByRole('button', { name: 'Explore' }).click();
  await expect(page.locator('#apart')).toHaveClass(/on/);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  // A hurried double click must not leave paint on the screen.
  await main.getByRole('button', { name: 'Shop' }).dblclick();
  await inShop(page);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  // A shared link opens straight on one shoe, and the film can still be reached.
  await page.goto('about:blank');
  await page.goto('/?steady#/shop/scout');
  await expect(page.locator('#shop-scout h3')).toBeInViewport();
  await page.waitForSelector('.loader.gone', { state: 'attached' });
  await main.getByRole('button', { name: 'Explore' }).click();
  await expect(page.locator('#draw')).toHaveClass(/on/);
  expect(errors).toEqual([]);
});

const story = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.scene.on')].map((e) => e.id).join());

test('a double click on Shop is one step back, and Back closes an open bag', async ({ page }) => {
  await open(page);
  await go(page, 14.2);
  const main = page.getByRole('navigation', { name: 'Main' });
  const steps = await page.evaluate(() => history.length);
  await main.getByRole('button', { name: 'Shop' }).dblclick();
  await inShop(page);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  expect(await page.evaluate(() => history.length)).toBe(steps + 1);
  await page.getByRole('button', { name: /^Bag/ }).click();
  await expect(page.getByRole('dialog', { name: 'Bag' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#shop')).toHaveCount(0);
  await expect(page.locator('#show-stomp')).toHaveClass(/on/);
});

test('resizing keeps the same scene, in the film and from the shop', async ({ page }) => {
  await open(page);
  await go(page, 14.2);
  expect(await story(page)).toBe('show-stomp');
  await page.setViewportSize({ width: 1000, height: 500 });
  await page.waitForTimeout(700);
  expect(await story(page)).toBe('show-stomp');
  await toShop(page);
  await page.setViewportSize({ width: 1440, height: 810 });
  await page.goBack();
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator('#show-stomp')).toHaveClass(/on/);
});

test('Tab only reaches what can be seen', async ({ page }) => {
  await open(page);
  await go(page, 14.2);
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const seen = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      return e === document.body || !e.closest('.scene') || !!e.closest('.scene.on') ? '' : e.outerHTML.slice(0, 120);
    });
    expect(seen).toBe('');
  }
});

test('a shoe that will not load is not asked for on every frame', async ({ page }) => {
  let asked = 0;
  await page.route('**/shoes/spike.bin', (r) => (asked++, r.fulfill({ status: 404, body: '' })));
  await open(page);
  await go(page, 11.4 + 5 * 1.6 + 1, 3000);
  expect(asked).toBeGreaterThan(0);
  expect(asked).toBeLessThan(4);
});

test('the shop does not download shoes nobody is looking at', async ({ page }) => {
  const shoes: string[] = [];
  page.on('response', (r) => r.url().endsWith('.bin') && shoes.push(r.url().split('/').pop()!));
  await page.goto('/?steady#/shop');
  await page.waitForSelector('.loader.gone', { state: 'attached' });
  await page.waitForTimeout(2500);
  expect([...new Set(shoes)]).toEqual(['shift.bin']);
});

test('the film comes back after the graphics card is reset', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(4000);
  await go(page, 12.6);
  // The canvas itself is replaced, so the whole page is photographed.
  const shot = () => page.screenshot({ style: ONLY_3D });
  const before = await shot();
  await page.evaluate(async () => {
    const x = document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    x.loseContext();
    await new Promise((f) => setTimeout(f, 600));
    x.restoreContext();
  });
  await expect.poll(async () => changed(page, before, await shot()), { timeout: 15000 }).toBeLessThan(0.004);
});

test('the printed version takes over when the graphics card stays away', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('html')).toHaveClass(/flat/, { timeout: 8000 });
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('losing the graphics card in the background does not cost the visitor the 3D', async ({ page }) => {
  await open(page);
  const hide = (hidden: boolean) =>
    page.evaluate((v) => {
      Object.defineProperty(document, 'hidden', { get: () => v, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.evaluate(() => {
    const x = document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    x.loseContext();
    Object.assign(window, { x });
  });
  await page.waitForTimeout(5000);
  await expect(page.locator('html')).not.toHaveClass(/flat/);
  // Back on the page, the wait starts.
  await hide(false);
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as unknown as { x: WEBGL_lose_context }).x.restoreContext());
  await page.waitForTimeout(4000);
  await expect(page.locator('html')).not.toHaveClass(/flat/);
  await expect(page.locator('canvas')).toHaveCount(1);
});

for (const gap of [0, 150, 450])
  test(`a double click on Explore (${gap} ms) goes back once, to the same scene`, async ({ page }) => {
    await page.goto('about:blank');
    await open(page);
    await go(page, 14.2);
    await toShop(page);
    const explore = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Explore' });
    await explore.evaluate(async (e: HTMLElement, ms) => {
      e.click();
      if (ms) await new Promise((f) => setTimeout(f, ms));
      e.click();
    }, gap);
    await page.waitForTimeout(2500);
    await expect(page.locator('#shop')).toHaveCount(0);
    expect(await story(page)).toBe('show-stomp');
  });

test('hurried clicks through the menu end where the last one said', async ({ page }) => {
  await open(page);
  await go(page, 14.2);
  await page.evaluate(async () => {
    const [logo, explore, , shop] = document.querySelectorAll<HTMLElement>('header button');
    for (const b of [shop, explore, logo]) {
      b.click();
      await new Promise((f) => setTimeout(f, 180));
    }
  });
  await expect(page.locator('#shop')).toHaveCount(0, { timeout: 6000 });
  await expect(page.locator('#draw')).toHaveClass(/on/);
  expect(await page.evaluate(() => location.hash)).not.toContain('shop');
});

test('the words of every scene can be read ahead of time', async ({ page }) => {
  await open(page);
  for (const name of ['Leaves a mark.', 'You said you would never wear clogs. They heard you.', 'They could be yours.']) await expect(page.getByRole('heading', { name })).toHaveCount(1);
});

test('a picked shoe turns up even if its first download fails', async ({ page }) => {
  let bad = true;
  let asked = 0;
  await page.route('**/shoes/spike.bin', (r) => (asked++, bad ? r.fulfill({ status: 503, body: '' }) : r.continue()));
  await open(page);
  await go(page, 23.8, 1500);
  const shot = () => page.locator('canvas').screenshot({ style: ONLY_3D });
  const shift = await shot();
  await page.locator('.reel').getByRole('radio', { name: 'SPIKE-07' }).check({ force: true });
  await page.waitForTimeout(2000);
  const empty = await shot();
  bad = false;
  await expect.poll(() => asked, { timeout: 9000 }).toBeGreaterThan(1);
  // Unpacking takes longer on a busy computer, so wait for the shoe and not for the clock.
  await expect.poll(async () => changed(page, empty, await shot()), { timeout: 15000 }).toBeGreaterThan(0.03);
  expect(await changed(page, shift, await shot())).toBeGreaterThan(0.03);
});

test('two tabs share one bag', async ({ page, context }) => {
  const other = await context.newPage();
  for (const [p, id] of [[page, 'skid'], [other, 'slip']] as const) {
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto('/#/shop');
    await expect(p.locator(`#shop-${id}`)).toBeAttached();
  }
  for (const [p, id] of [[page, 'skid'], [other, 'slip']] as const) {
    await p.locator(`#shop-${id} .sizes input`).first().check({ force: true });
    await p.locator(`#shop-${id}`).getByRole('button', { name: 'Add to bag' }).click();
  }
  for (const p of [page, other]) await expect(p.locator('.bag-button')).toHaveAccessibleName('Bag, 2 pairs');
  // Without smooth scrolling, Shop still leads back to the top.
  await page.keyboard.press('Escape');
  await page.evaluate(() => scrollTo(0, 3000));
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Shop' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('every shoe performs in 3D, and its card sells it', async ({ page }) => {
  const errors = await open(page, '');
  await page.waitForTimeout(3500);
  for (const [i, id] of ['skid', 'stomp', 'slip', 'snap', 'scout', 'spike', 'siesta'].entries()) {
    await go(page, 11.4 + i * 1.6 + 0.95, 500);
    const scene = page.locator(`#show-${id}`);
    await expect(scene).toHaveClass(/on/);
    const shot = () => page.locator('canvas').screenshot({ style: ONLY_3D });
    const first = await shot();
    await page.waitForTimeout(420);
    expect(await changed(page, first, await shot()), `${id} stands still`).toBeGreaterThan(0.004);
  }
  await page.locator('#show-siesta').getByRole('button', { name: /Try on/ }).click();
  await expect(page.locator('.product h2')).toHaveText('SIESTA-08');
  await page.getByRole('button', { name: 'Next shoe' }).click();
  await expect(page.locator('.product h2')).toHaveText('SHIFT-01');
  await page.getByRole('button', { name: 'Previous shoe' }).click();
  await expect(page.locator('.product h2')).toHaveText('SIESTA-08');
  await page.getByRole('navigation', { name: 'Shoes' }).getByRole('button', { name: 'SPIKE-07' }).click({ force: true, timeout: 3000 }).catch(() => {});
  await go(page, 11.4 + 5 * 1.6 + 0.95);
  await page.locator('#show-spike').getByRole('button', { name: /Get SPIKE-07/ }).click();
  await expect(page).toHaveURL(/#\/shop\/spike$/);
  await expect(page.locator('#shop-spike h3')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('SHIFT-01 can be bought from its own 3D scenes', async ({ page }) => {
  const errors = await open(page);
  await expect(page.getByRole('navigation', { name: 'Main' })).not.toContainText(/2D|3D/);
  await go(page, 9.9);
  await expect(page.locator('#sole').getByRole('button', { name: 'Get SHIFT-01 for ₹8,999' })).toBeVisible();
  await go(page, 2.2);
  await page.locator('#real').getByRole('button', { name: 'Try on SHIFT-01' }).click();
  await expect(page.locator('#buy')).toHaveClass(/on/);
  await go(page, 2.2);
  await page.locator('#real').getByRole('button', { name: 'Get SHIFT-01 for ₹8,999' }).click();
  await expect(page).toHaveURL(/#\/shop\/shift$/);
  await expect(page.locator('#shop-shift h3')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('Today I am: every mood finds its shoe, and surprise me finds another', async ({ page }) => {
  const errors = await open(page);
  await toShop(page);
  await page.getByRole('button', { name: 'Which pair am I?' }).click();
  const today = page.locator('#today');
  // The page glides there; wait for it to arrive.
  await expect.poll(async () => Math.abs((await today.boundingBox())!.y)).toBeLessThan(1);
  const moods = { 'falling over': 'SKID-02', 'being loud': 'STOMP-03', 'in a hurry': 'SLIP-04', 'past caring': 'SNAP-05', 'getting lost': 'SCOUT-06', winning: 'SPIKE-07', 'doing nothing': 'SIESTA-08', 'running late': 'SHIFT-01' };
  const left = async () => (await today.locator('h2').boundingBox())!.x;
  const x = await left();
  for (const [mood, code] of Object.entries(moods)) {
    await today.getByRole('radio', { name: mood }).check({ force: true });
    await expect(today.locator('h3')).toHaveText(code);
    expect(Math.abs((await left()) - x), 'the words jump while the colour spreads').toBeLessThan(2);
  }
  await expect(today.locator('.ink-drop')).toHaveCount(0);
  await expect(today).toHaveCSS('background-color', 'rgb(255, 106, 30)');
  await today.getByRole('button', { name: /Surprise me/ }).click();
  await page.waitForTimeout(1800);
  await expect(today.locator('h3')).not.toHaveText('SHIFT-01');
  const code = await today.locator('h3').innerText();
  await today.getByRole('button', { name: /Show me/ }).click();
  await expect(page.locator('.wall h3', { hasText: code })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('every shoe and colorway can be bought from its poster', async ({ page }) => {
  const errors = await open(page);
  await toShop(page);
  const prices: Record<string, string> = { 'SHIFT-01': '₹8,999', 'SKID-02': '₹6,499', 'STOMP-03': '₹11,999', 'SLIP-04': '₹5,499', 'SNAP-05': '₹4,499', 'SCOUT-06': '₹10,999', 'SPIKE-07': '₹12,499', 'SIESTA-08': '₹3,999' };
  const last: Record<string, string> = { 'SHIFT-01': 'Ultra', 'SKID-02': 'Cherry', 'STOMP-03': 'Midnight', 'SLIP-04': 'Ink', 'SNAP-05': 'Night shift', 'SCOUT-06': 'Night', 'SPIKE-07': 'Siren', 'SIESTA-08': 'Midnight snack' };
  for (const code of Object.keys(prices)) {
    await toShop(page);
    const p = await poster(page, code);
    await expect(p.locator('.price')).toHaveText(prices[code]);
    await p.locator('.ways input').nth(2).check({ force: true });
    await p.locator('.sizes input').nth(1).check({ force: true });
    await expect(p.locator('.ink-drop')).toHaveCount(0, { timeout: 3000 });
    await p.getByRole('button', { name: 'Add to bag' }).click();
    await expect(page.getByRole('dialog', { name: 'Bag' })).toContainText(`${last[code]}, UK 7`);
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Bag, 8 pairs' }).click();
  await expect(page.getByRole('dialog', { name: 'Bag' }).locator('.sum')).toContainText('₹64,992');
  expect(errors).toEqual([]);
});

test('checkout: the checklist, the packing, and an honest ending', async ({ page }) => {
  const errors = await open(page);
  await toShop(page);
  const p = await poster(page, 'SLIP-04');
  await p.getByRole('button', { name: 'Add to bag' }).click();
  await expect(p.getByRole('alert')).toHaveText('Pick a size first.');
  await p.locator('.sizes').getByRole('radio', { name: '9', exact: true }).check({ force: true });
  await p.getByRole('button', { name: 'Add to bag' }).click();
  const bag = page.getByRole('dialog', { name: 'Bag' });
  await bag.getByRole('button', { name: /One more/ }).click();
  await expect(bag.locator('.sum')).toContainText('₹10,998');
  await page.reload();
  await page.waitForSelector('.loader.gone', { state: 'attached' });
  await page.getByRole('button', { name: 'Bag, 2 pairs' }).click();
  await bag.getByRole('button', { name: 'Check out' }).click();
  const order = page.getByRole('dialog', { name: 'Checkout' });
  // No gaps: the last step sits right under the one before it.
  const [third, last] = await Promise.all([2, 3].map((i) => order.locator('.checklist > li').nth(i).boundingBox()));
  expect(last!.y - third!.y).toBeLessThan(420);
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(order.getByText('Tick this so we know you checked.')).toBeVisible();
  await order.getByRole('checkbox').check();
  await fillDoor(order);
  await order.getByLabel('PIN code').fill('12');
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(order.getByText('A PIN code has 6 digits.')).toBeVisible();
  await order.getByLabel('PIN code').fill('400001');
  await expect(order.locator('.checklist .done')).toHaveCount(3);
  await noteWords(page);
  expect(await order.locator('input[autocomplete^="cc-"], input[type="password"]').count()).toBe(0);
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(page.locator('html')).toHaveClass(/packing/);
  await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeFocused({ timeout: 12000 });
  expect(await words(page)).toEqual(['In you all go.', 'Lids on.', '1 of 2', 'Both.']);
  await expect(order.locator('.slip')).toContainText('2 pairs, packed');
  await expect(order.locator('.slip')).toContainText('₹10,998');
  await order.getByRole('button', { name: 'Kick the pile' }).click();
  await expect(order.getByRole('button', { name: 'Again' })).toBeVisible();
  await order.getByRole('button', { name: 'Keep looking' }).click();
  await expect(order).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/packing/);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Test Person');
  expect(errors).toEqual([]);
});

/** Writes down every caption the packing shows. Some are up for a third of a second. */
const noteWords = (page: Page) =>
  page.evaluate(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => {
      const b = document.querySelector('.pack-words b')?.textContent;
      if (b && b !== said.at(-1)) said.push(b);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
const words = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);

/** Opens the checkout for a bag with these pairs in it, and buys. */
const buyBag = async (page: Page, lines: { model: string; way: string; size: number; qty: number }[]) => {
  await page.addInitScript((l) => localStorage.setItem('offstep-bag', JSON.stringify(l)), lines);
  const errors = await open(page);
  await page.getByRole('button', { name: /^Bag/ }).click();
  await page.getByRole('button', { name: 'Check out' }).click();
  const order = page.getByRole('dialog', { name: 'Checkout' });
  await order.getByRole('checkbox').check();
  await fillDoor(order);
  await noteWords(page);
  await order.getByRole('button', { name: 'Buy now' }).click();
  return { order, errors };
};
const EIGHT = ['shift', 'skid', 'stomp', 'slip', 'snap', 'scout', 'spike', 'siesta'];

test('six pairs take turns: four boxes, then two more, then one pile', async ({ page }) => {
  const { order, errors } = await buyBag(page, EIGHT.slice(0, 6).map((model) => ({ model, way: '01', size: 7, qty: 1 })));
  await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeFocused({ timeout: 15000 });
  expect(await words(page)).toEqual(['In you all go.', 'Lids on.', '1 of 6', '2 of 6', '3 of 6', '4 of 6', '5 of 6', 'All 6.']);
  // The receipt lists all six, and the buttons under it stay in view.
  await expect(order.locator('.slip-lines p')).toHaveCount(6);
  await expect(order.getByRole('button', { name: 'Kick the pile' })).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(1300);
  const pile = await page.screenshot({ style: ONLY_3D });
  await order.getByRole('button', { name: 'Kick the pile' }).click();
  await expect(order.getByRole('button', { name: 'Again' })).toBeVisible();
  await page.waitForTimeout(700);
  expect(await changed(page, pile, await page.screenshot({ style: ONLY_3D }))).toBeGreaterThan(0.02);
  expect(errors).toEqual([]);
});

test('a huge order shows a full pile, counts the rest, and is quick', async ({ page }) => {
  const { order, errors } = await buyBag(page, EIGHT.map((model) => ({ model, way: '02', size: 9, qty: 5 })));
  const start = Date.now();
  await expect.poll(() => words(page), { timeout: 16000 }).toContain('And 20 more.');
  await expect(order.locator('.slip')).toContainText('40 pairs, packed');
  expect(Date.now() - start).toBeLessThan(16000);
  expect(errors).toEqual([]);
});

test('skipping a long packing jumps to the finished pile', async ({ page }) => {
  const { order } = await buyBag(page, EIGHT.map((model) => ({ model, way: '01', size: 8, qty: 1 })));
  await page.waitForTimeout(1500);
  await order.getByRole('button', { name: 'Skip' }).click();
  await page.waitForTimeout(2000);
  const a = await page.screenshot({ style: ONLY_3D });
  await page.waitForTimeout(1500);
  expect(await changed(page, a, await page.screenshot({ style: ONLY_3D })), 'boxes are still being packed').toBeLessThan(0.0002);
});

test('one pair still gets its own close-up', async ({ page }) => {
  const { order } = await buyBag(page, [{ model: 'snap', way: '01', size: 8, qty: 1 }]);
  await expect(order.getByRole('button', { name: 'Kick the box' })).toBeVisible({ timeout: 9000 });
  expect(await words(page)).toEqual(['In you go.', 'Tucked in.', 'Lid on.', 'Taped.']);
});

test('the packing can be skipped, and leaving puts the film back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('offstep-bag', JSON.stringify([{ model: 'stomp', way: '03', size: 7, qty: 1 }])));
  await open(page);
  await go(page, 12.6);
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot({ style: ONLY_3D });
  await page.getByRole('button', { name: 'Bag, 1 pair', exact: true }).click();
  await page.getByRole('button', { name: 'Check out' }).click();
  const order = page.getByRole('dialog', { name: 'Checkout' });
  await order.getByRole('checkbox').check();
  await fillDoor(order);
  await order.getByRole('button', { name: 'Buy now' }).click();
  await order.getByRole('button', { name: 'Skip' }).click();
  await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(order).toBeHidden();
  await page.mouse.move(720, 405);
  await page.waitForTimeout(1900);
  expect(await changed(page, before, await canvas.screenshot({ style: ONLY_3D }))).toBeLessThan(0.004);
});

test('Buy now orders one pair and leaves the bag alone', async ({ page }) => {
  // A bag saved before there was a second shoe has no model in it.
  await page.addInitScript(() => localStorage.setItem('offstep-bag', JSON.stringify([{ way: '03', size: 7, qty: 1 }])));
  await open(page);
  await toShop(page);
  const p = await poster(page, 'SKID-02');
  await p.locator('.sizes').getByRole('radio', { name: '10', exact: true }).check({ force: true });
  await p.getByRole('button', { name: 'Buy now' }).click();
  const order = page.getByRole('dialog', { name: 'Checkout' });
  await expect(order.locator('.sum')).toContainText('₹6,499');
  await expect(order).not.toContainText('Ultra');
  await page.keyboard.press('Escape');
  await expect(order).toBeHidden();
  await expect(page.getByRole('button', { name: 'Bag, 1 pair', exact: true })).toBeVisible();
});

test('a damaged saved bag is ignored', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'offstep-bag',
      JSON.stringify([{ model: 'shift', way: '99', size: 7, qty: 1 }, null, 7, { model: 'clog', way: '01', size: 8, qty: 1 }, { model: 'skid', way: '01', size: 8, qty: -4 }, { model: 'skid', way: '01', size: 8, qty: 1 }]),
    ),
  );
  const errors = await open(page);
  await expect(page.getByRole('button', { name: 'Bag, 1 pair', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a poster leads to the same shoe in 3D, and quick changes settle on the last one', async ({ page }) => {
  const errors = await open(page);
  await toShop(page);
  const p = await poster(page, 'STOMP-03');
  await p.locator('.ways input').nth(1).check({ force: true });
  await expect(p.locator('.ink-drop')).toHaveCount(0, { timeout: 3000 });
  await p.getByRole('button', { name: 'Look at it in 3D' }).click();
  const product = page.locator('.product');
  await expect(page.locator('#buy')).toHaveClass(/on/);
  await expect(product.locator('h2')).toHaveText('STOMP-03');
  await expect(product.locator('.price')).toContainText('Moss');
  const reel = page.locator('.reel');
  for (const code of ['SKID-02', 'SNAP-05', 'SHIFT-01', 'SLIP-04']) await reel.getByRole('radio', { name: code }).check({ force: true });
  await expect(product.locator('h2')).toHaveText('SLIP-04');
  await page.mouse.move(720, 405);
  await page.waitForTimeout(3500);
  const a = await page.locator('canvas').screenshot({ style: ONLY_3D });
  await reel.getByRole('radio', { name: 'SHIFT-01' }).check({ force: true });
  await page.waitForTimeout(2500);
  expect(await changed(page, a, await page.locator('canvas').screenshot({ style: ONLY_3D }))).toBeGreaterThan(0.03);
  expect(errors).toEqual([]);
});

test('works from the keyboard', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to the shop')).toBeFocused();
  await page.keyboard.press('Enter');
  await inShop(page);
  await expect(page.locator('.ink-ring')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Treat your feet' })).toBeFocused();
  const shift = page.locator('#shop-shift');
  await shift.locator('.ways input').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(shift.locator('.row')).toContainText('Volt');
  const sizes = shift.getByRole('button', { name: 'Which size am I?' });
  await sizes.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Choose UK 8' }).press('Enter');
  await expect(shift.locator('.sizes input:checked')).toHaveCount(1);
  await expect(sizes).toBeFocused();
  // Tabbing back to a poster that is covered by later ones brings it to the front.
  await poster(page, 'SLIP-04');
  await page.locator('#shop-slip .ways input').first().focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#shop-stomp').getByRole('button', { name: 'Look at it in 3D' })).toBeFocused();
  await expect.poll(() => page.evaluate(() => Math.round(document.getElementById('shop-slip')!.getBoundingClientRect().top / innerHeight))).toBe(1);
  await page.goBack();
  await expect(page.locator('#shop')).toHaveCount(0);
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  await go(page, 23.8);
  await page.getByRole('slider').focus();
  await page.keyboard.press('End');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '100% drawn');
});

for (const [name, setup] of [
  ['reduced motion', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  [
    'no 3D',
    (page: Page) =>
      page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      }),
  ],
] as const)
  test(`${name}: the printed version is complete`, async ({ page }) => {
    await setup(page);
    const errors = await open(page);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Leaves a mark.' })).toBeVisible();
    for (const img of await page.locator('img.still').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }
    await toShop(page);
    const p = page.locator('#shop-stomp');
    await p.locator('.sizes').getByRole('radio', { name: '8', exact: true }).check({ force: true });
    await p.getByRole('button', { name: 'Buy now' }).click();
    const order = page.getByRole('dialog', { name: 'Checkout' });
    await order.getByRole('checkbox').check();
    await fillDoor(order);
    await order.getByRole('button', { name: 'Buy now' }).click();
    await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeVisible();
    expect(errors).toEqual([]);
  });

for (const [width, height] of [[360, 640], [390, 844], [844, 390], [768, 1024], [1280, 640], [1440, 810], [1912, 980]])
  test(`fits ${width}x${height}`, async ({ browser }) => {
    const phone = Math.min(width, height) < 700;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone, baseURL: 'http://localhost:4188' });
    await open(page);
    for (const [t, sel] of [[0, '.hello .button'], [2.2, '.shout p'], [2.2, '#real .buttons'], [9.9, '#sole .buttons'], [6.3, '.swatch'], [12.6, '#show-skid .hype'], [14.2, '#show-stomp .hype'], [23.8, '.product h2'], [23.8, '.product .hot'], [23.8, '.product .sizes'], [23.8, '.reel'], [25.4, '#print .button']] as const) {
      await go(page, t, 1100);
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.x, `${sel} is off the left`).toBeGreaterThanOrEqual(-6);
      expect(box.x + box.width, `${sel} is off the right`).toBeLessThanOrEqual(width + 6);
      expect(box.y, `${sel} is under the header`).toBeGreaterThanOrEqual(40);
      expect(box.y + box.height, `${sel} is below the fold`).toBeLessThanOrEqual(height + 1);
    }
    await toShop(page);
    await page.evaluate(() => scrollTo(0, document.getElementById('today')!.offsetTop));
    await page.waitForTimeout(700);
    for (const sel of ['.today-list h2', '.today-list .text-button', '.today-card']) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.x, `${sel} is off the left`).toBeGreaterThanOrEqual(-6);
      expect(box.x + box.width, `${sel} is off the right`).toBeLessThanOrEqual(width + 6);
      expect(box.y, `${sel} is under the header`).toBeGreaterThanOrEqual(48);
      expect(box.y + box.height, `${sel} is below the fold`).toBeLessThanOrEqual(height + 1);
    }
    for (const [i, id] of ['shift', 'skid', 'stomp', 'slip', 'snap', 'scout', 'spike', 'siesta'].entries()) {
      await page.evaluate((n) => {
        const wall = document.querySelector<HTMLElement>('.wall')!;
        scrollTo(0, wall.getBoundingClientRect().top + scrollY + n * (wall.firstElementChild as HTMLElement).offsetHeight);
      }, i);
      await page.waitForTimeout(700);
      const ticket = (await page.locator(`#shop-${id} .ticket`).boundingBox())!;
      expect(ticket.y, `${id} ticket is under the header`).toBeGreaterThanOrEqual(50);
      expect(ticket.y + ticket.height, `${id} ticket is below the fold`).toBeLessThanOrEqual(height + 1);
      expect(ticket.x + ticket.width).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
