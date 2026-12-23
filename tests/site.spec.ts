import { Locator, Page, expect, test } from '@playwright/test';

const END = 16.1;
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
const shopTop = (page: Page) => page.evaluate(() => Math.round(document.getElementById('shop')!.getBoundingClientRect().top));
const toShop = async (page: Page) => {
  await page.getByRole('navigation').getByRole('button', { name: 'Shop' }).click();
  await expect.poll(() => shopTop(page)).toBe(0);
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

test('the story plays, and plays back the same', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(2400);
  const canvas = page.locator('canvas');
  const seen: Buffer[] = [];
  const times = [0.9, 4, 7.6, 10, 12.6, 15.8];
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

test('the bubble opens the shop and drains back into the film', async ({ page }) => {
  const errors = await open(page);
  await go(page, 4);
  await page.getByRole('navigation').getByRole('button', { name: 'Shop' }).click();
  await expect(page.locator('.ink-ring')).toHaveCount(3);
  await expect.poll(() => shopTop(page)).toBe(0);
  await expect(page.locator('.shop-top.built')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The flat shop' })).toBeFocused();
  await poster(page, 'SKID-02');
  await page.getByRole('button', { name: 'Explore' }).click();
  await expect(page.locator('.ink-ring')).toHaveCount(0, { timeout: 4000 });
  // It picks the film up where it was left.
  await expect(page.locator('#apart')).toHaveClass(/on/);
  // A hurried double click must not leave paint on the screen.
  const shop = page.getByRole('navigation').getByRole('button', { name: 'Shop' });
  await shop.dblclick();
  await expect.poll(() => shopTop(page)).toBe(0);
  await expect(page.locator('.ink-ring')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('every shoe and colorway can be bought from its poster', async ({ page }) => {
  const errors = await open(page);
  await toShop(page);
  const prices: Record<string, string> = { 'SHIFT-01': '₹8,999', 'SKID-02': '₹6,499', 'STOMP-03': '₹11,999', 'SLIP-04': '₹5,499' };
  const last: Record<string, string> = { 'SHIFT-01': 'Ultra', 'SKID-02': 'Cherry', 'STOMP-03': 'Midnight', 'SLIP-04': 'Ink' };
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
  await page.getByRole('button', { name: 'Bag, 4 pairs' }).click();
  await expect(page.getByRole('dialog', { name: 'Bag' }).locator('.sum')).toContainText('₹32,996');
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
  expect(await order.locator('input[autocomplete^="cc-"], input[type="password"]').count()).toBe(0);
  await order.getByRole('button', { name: 'Buy now' }).click();
  await expect(page.locator('html')).toHaveClass(/packing/);
  for (const says of ['In you go.', 'Tucked in.', 'Lid on.', 'Taped.']) await expect(order.locator('.pack-words b')).toHaveText(says);
  await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeFocused();
  await expect(order.locator('.slip')).toContainText('2 pairs, packed');
  await expect(order.locator('.slip')).toContainText('₹10,998');
  await order.getByRole('button', { name: 'Kick the box' }).click();
  await expect(order.getByRole('button', { name: 'Again' })).toBeVisible();
  await order.getByRole('button', { name: 'Keep looking' }).click();
  await expect(order).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/packing/);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Test Person');
  expect(errors).toEqual([]);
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
  await expect(product.getByRole('heading')).toHaveText('STOMP-03');
  await expect(product.locator('.price')).toContainText('Moss');
  for (const code of ['SKID-02', 'SLIP-04', 'SHIFT-01', 'SLIP-04']) await product.getByRole('radio', { name: code }).check({ force: true });
  await expect(product.getByRole('heading')).toHaveText('SLIP-04');
  await page.mouse.move(720, 405);
  await page.waitForTimeout(3500);
  const a = await page.locator('canvas').screenshot({ style: ONLY_3D });
  await product.getByRole('radio', { name: 'SHIFT-01' }).check({ force: true });
  await page.waitForTimeout(2500);
  expect(await changed(page, a, await page.locator('canvas').screenshot({ style: ONLY_3D }))).toBeGreaterThan(0.03);
  expect(errors).toEqual([]);
});

test('works from the keyboard', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to the shop')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => shopTop(page)).toBe(0);
  await expect(page.getByRole('heading', { name: 'The flat shop' })).toBeFocused();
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
  await go(page, 14.2);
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
    const p = page.locator('#shop-stomp');
    await p.locator('.sizes').getByRole('radio', { name: '8', exact: true }).check({ force: true });
    await p.getByRole('button', { name: 'Buy now' }).click();
    const order = page.getByRole('dialog', { name: 'Checkout' });
    await order.getByRole('checkbox').check();
    await fillDoor(order);
    await order.getByRole('button', { name: 'Buy now' }).click();
    await expect(order.getByRole('heading', { name: 'Payments are coming soon.' })).toBeVisible();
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
    for (const [t, sel] of [[0, '.hello .button'], [2.2, '.shout p'], [6.3, '.swatch'], [12.6, '.picker .button'], [14.2, '.product .hot'], [14.2, '.product h2'], [15.9, '#print .button']] as const) {
      await go(page, t, 1100);
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.x, `${sel} is off the left`).toBeGreaterThanOrEqual(-6);
      expect(box.x + box.width, `${sel} is off the right`).toBeLessThanOrEqual(width + 6);
      expect(box.y, `${sel} is under the header`).toBeGreaterThanOrEqual(40);
      expect(box.y + box.height, `${sel} is below the fold`).toBeLessThanOrEqual(height + 1);
    }
    for (const [i, id] of ['shift', 'skid', 'stomp', 'slip'].entries()) {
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
