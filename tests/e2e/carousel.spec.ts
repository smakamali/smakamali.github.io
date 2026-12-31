import { expect, test, type Page } from '@playwright/test';

const titles = ['Vector and graph retrieval for chatbots', 'Robust plan evaluation', 'Learning from the structure of queries', "Inside Roq's cost model"];
const open = async (page: Page) => {
  await page.goto('/');
  await page.locator('#deck').scrollIntoViewIfNeeded();
  await page.locator('[data-figure=roq][data-ready]').waitFor({ state: 'attached' });
};
/** the card that fills the carousel, and whether the carousel is as tall as that card */
const shown = (page: Page) => page.locator('#deck').evaluate((deck) => {
  const left = deck.getBoundingClientRect().left;
  const card = [...deck.children].find((c) => Math.abs(c.getBoundingClientRect().left - left) < 2 + parseFloat(getComputedStyle(deck).paddingLeft));
  return card ? `${card.querySelector('h3')!.textContent}, ${Math.abs(deck.clientHeight - (card as HTMLElement).offsetHeight) < 3 ? 'fits' : 'wrong height'}` : 'between cards';
});

test('sections come in the order Amin chose, in the page and in the menu', async ({ page }) => {
  await page.goto('/');
  const order = ['experience', 'education', 'research', 'publications', 'projects', 'patents', 'blog'];
  expect(await page.locator('main > [id]').evaluateAll((s) => s.map((x) => x.id))).toEqual(['home', 'glance', ...order, 'contact']);
  expect(await page.locator('.top nav a').evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).hash.slice(1)))).toEqual(order);
});

// the visitor's computer may have animations switched off, as Amin's has
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the arrows move through the four cards (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page);
    const next = page.getByRole('button', { name: 'Next card' }), previous = page.getByRole('button', { name: 'Previous card' });
    await expect(previous).toBeDisabled();
    for (const [i, t] of titles.entries()) {
      await expect.poll(() => shown(page)).toBe(`${t}, fits`);
      await expect(page.locator('#dn')).toHaveText(`${i + 1} of 4`);
      if (i < 3) await next.press('Enter');
    }
    await expect(next).toBeDisabled();
    await previous.click();
    await expect.poll(() => shown(page)).toBe(`${titles[2]}, fits`);
    await page.getByRole('button', { name: titles[0] }).click();
    await expect.poll(() => shown(page)).toBe(`${titles[0]}, fits`);
  });
}

for (const width of [360, 1280]) {
  test(`one card at a time fills the full width of the section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const deck = (await page.locator('#deck').boundingBox())!, heading = (await page.locator('#research .sql').boundingBox())!;
    expect(deck.width).toBeCloseTo(heading.width, 0);
    for (const card of await page.locator('#deck > *').all()) expect((await card.boundingBox())!.width).toBeCloseTo(deck.width, 0);
    expect((await page.locator('#deck > *').nth(1).boundingBox())!.x).toBeGreaterThanOrEqual(deck.x + deck.width);
  });
}

test('after an arrow, the Tab key continues in the card it brought in', async ({ page }) => {
  await open(page);
  const next = page.getByRole('button', { name: 'Next card' });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => shown(page)).toBe(`${titles[1]}, fits`);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => [...document.querySelectorAll('.slide')].findIndex((s) => s.contains(document.activeElement)))).toBe(1);
  await expect.poll(() => shown(page)).toBe(`${titles[1]}, fits`);
});

test('two quick presses move two cards', async ({ page }) => {
  await open(page);
  await page.locator('#dx').evaluate((b: HTMLElement) => { b.click(); b.click(); });
  await expect.poll(() => shown(page)).toBe(`${titles[2]}, fits`);
});

test('an arrow keeps the focus when it reaches the last card', async ({ page }) => {
  await open(page);
  const next = page.getByRole('button', { name: 'Next card' });
  for (const i of [2, 3, 4]) {
    await next.press('Enter');
    await expect(page.locator('#dn')).toHaveText(`${i} of 4`);
  }
  await expect(next).toBeDisabled();
  await expect(next).toBeFocused();
});

test('a card the browser restored is the one the controls show', async ({ page }) => {
  // stands in for a browser that puts the sideways position back before the scripts run
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/*.js', async (route) => { await held; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForFunction(() => {
    const deck = document.querySelector('#deck');
    if (!deck || deck.scrollWidth < 3 * deck.clientWidth) return false;
    deck.scrollLeft = deck.scrollWidth;
    return deck.scrollLeft > 0;
  });
  await page.waitForTimeout(200); // its scroll event has passed by now
  release();
  await expect(page.locator('#dn')).toHaveText('4 of 4');
  await expect.poll(() => shown(page)).toBe(`${titles[3]}, fits`);
});

test('pages without the carousel keep their menu, search and colour button', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/nowhere');
  const before = await page.locator('html').getAttribute('data-mode');
  await page.locator('#mode').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-mode', before!);
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the cards can still be scrolled sideways', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#deck h3')).toHaveText(titles);
    await expect(page.getByRole('button', { name: 'Next card' })).toBeHidden();
    await expect(page.locator('#deck')).toHaveCSS('overflow-x', 'auto');
    // a mouse needs the scrollbar
    await expect(page.locator('#deck')).toHaveCSS('scrollbar-width', 'auto');
  });
});
