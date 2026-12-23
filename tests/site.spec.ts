import { Page, expect, test } from '@playwright/test';

const END = 17;
/** Compare the picture alone: the words around it have their own timing. */
const ONLY_3D = 'main, header { visibility: hidden !important }';
const open = async (page: Page) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForSelector('.loader.gone', { state: 'attached' });
  return errors;
};
const go = async (page: Page, t: number, wait = 700) => {
  await page.evaluate((v) => scrollTo(0, v * (document.documentElement.scrollHeight - innerHeight)), t / END);
  await page.waitForTimeout(wait);
};
/** The share of pixels that visibly differ between two pictures. */
const changed = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (pics) => {
      const [x, y] = await Promise.all(
        pics.map(async (p) => {
          const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${p}`)).blob());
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
const buyScene = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Buy', exact: true }).click();
const landed = (page: Page) => expect(page.locator('#buy')).toHaveClass(/on/);

test('the story plays, and plays back the same', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(2400);
  const canvas = page.locator('canvas');
  const seen: Buffer[] = [];
  const times = [0.9, 4, 7.6, 10, 12.6, 16];
  for (const t of times) {
    await go(page, t);
    seen.push(await canvas.screenshot({ style: ONLY_3D }));
  }
  for (let i = times.length - 1; i >= 0; i--) {
    await go(page, times[i]);
    expect(Buffer.compare(seen[i], await canvas.screenshot({ style: ONLY_3D })), `scene at ${times[i]} differs on the way back up`).toBe(0);
  }
  expect(new Set(seen.map((b) => b.length)).size).toBe(times.length);
  expect(errors).toEqual([]);
});

test('buying: size, bag, checklist, and an honest ending', async ({ page }) => {
  const errors = await open(page);
  await buyScene(page);
  await landed(page);
  const product = page.locator('.product');
  await product.getByRole('button', { name: 'Add to bag' }).click();
  await expect(product.getByRole('alert')).toHaveText('Pick a size first.');
  await product.getByRole('radio', { name: '9', exact: true }).check({ force: true });
  await product.getByRole('radio', { name: /Volt/ }).check({ force: true });
  await product.getByRole('button', { name: 'Add to bag' }).click();
  const bag = page.getByRole('dialog', { name: 'Bag' });
  await expect(bag).toContainText('Volt, UK 9');
  await bag.getByRole('button', { name: /One more/ }).click();
  await expect(bag.locator('.sum')).toContainText('₹17,998');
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
  await order.getByLabel('Name').fill('Test Person');
  await order.getByLabel('Address').fill('1 Test Street');
  await order.getByLabel('City').fill('Testpur');
  await order.getByLabel('PIN code').fill('12');
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(order.getByText('A PIN code has 6 digits.')).toBeVisible();
  await order.getByLabel('PIN code').fill('400001');
  await expect(order.locator('.checklist .done')).toHaveCount(3);
  expect(await order.locator('input[autocomplete^="cc-"], input[type="password"]').count()).toBe(0);
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeFocused();
  await expect(order.locator('.slip')).toContainText('₹17,998');
  await order.getByRole('button', { name: 'Back to the shoe' }).click();
  await expect(order).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Test Person');
  expect(errors).toEqual([]);
});

test('Buy now orders one pair and leaves the bag alone', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('offstep-bag', JSON.stringify([{ way: '03', size: 7, qty: 1 }])));
  await open(page);
  await buyScene(page);
  await landed(page);
  await page.locator('.product').getByRole('radio', { name: '10', exact: true }).check({ force: true });
  await page.locator('.product').getByRole('button', { name: 'Buy now' }).click();
  const order = page.getByRole('dialog', { name: 'Checkout' });
  await expect(order.locator('.sum')).toContainText('₹8,999');
  await expect(order).not.toContainText('Ultra');
  await page.keyboard.press('Escape');
  await expect(order).toBeHidden();
  await expect(page.getByRole('button', { name: 'Bag, 1 pair', exact: true })).toBeVisible();
});

test('a damaged saved bag is ignored', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('offstep-bag', JSON.stringify([{ way: '99', size: 7, qty: 1 }, null, { way: '01', size: 8, qty: -4 }, { way: '01', size: 8, qty: 1 }])),
  );
  const errors = await open(page);
  await expect(page.getByRole('button', { name: 'Bag, 1 pair', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('works from the keyboard', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to buying the shoe')).toBeFocused();
  await page.keyboard.press('Enter');
  await landed(page);
  await page.locator('input[name="buy-way"]').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.price')).toContainText('Volt');
  await page.getByRole('slider').focus();
  await page.keyboard.press('End');
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '100% drawn');
  const sizes = page.getByRole('button', { name: 'Which size am I?' });
  await sizes.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Choose UK 8' }).press('Enter');
  await expect(page.locator('input[name="size"]:checked')).toHaveCount(1);
  await expect(sizes).toBeFocused();
});

test('the box can be kicked, and the story gets it back', async ({ page }) => {
  const errors = await open(page);
  await go(page, END, 900);
  const canvas = page.locator('canvas');
  // The camera leans towards the mouse, so hold it still in the middle.
  await page.mouse.move(720, 405);
  await page.waitForTimeout(1800);
  const before = await canvas.screenshot({ style: ONLY_3D });
  await page.getByRole('button', { name: 'Kick the box' }).click();
  await expect(page.getByRole('button', { name: 'Again' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await changed(page, before, await canvas.screenshot({ style: ONLY_3D }))).toBeGreaterThan(0.03);
  await page.waitForTimeout(3500);
  await page.mouse.move(720, 405);
  await go(page, 15.5);
  await go(page, END, 1800);
  expect(await changed(page, before, await canvas.screenshot({ style: ONLY_3D }))).toBeLessThan(0.002);
  expect(errors).toEqual([]);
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
    await page.locator('.product').getByRole('radio', { name: '8', exact: true }).check({ force: true });
    await page.locator('.product').getByRole('button', { name: 'Buy now' }).click();
    await expect(page.getByRole('dialog', { name: 'Checkout' })).toBeVisible();
    for (const img of await page.locator('img.still').all()) {
      await page.keyboard.press('Escape');
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });

for (const [width, height] of [[360, 640], [390, 844], [844, 390], [768, 1024], [1280, 640]])
  test(`fits ${width}x${height}`, async ({ browser }) => {
    const phone = Math.min(width, height) < 700;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone, baseURL: 'http://localhost:4188' });
    await open(page);
    for (const [t, sel] of [[0, '.hello .button'], [2.2, '.shout p'], [6.3, '.swatch'], [12.6, '.picker .button'], [14.2, '.product .hot'], [14.2, '.product h2'], [END, '.end .small']] as const) {
      await go(page, t, 1100);
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.x, `${sel} is off the left`).toBeGreaterThanOrEqual(-6);
      expect(box.x + box.width, `${sel} is off the right`).toBeLessThanOrEqual(width + 6);
      expect(box.y, `${sel} is under the header`).toBeGreaterThanOrEqual(40);
      expect(box.y + box.height, `${sel} is below the fold`).toBeLessThanOrEqual(height + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
