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

test('moving to a control on another card with the keyboard shows that card', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Conservative cost' }).focus();
  await expect.poll(() => shown(page)).toBe(`${titles[1]}, fits`);
  await expect(page.locator('#dn')).toHaveText('2 of 4');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the cards can still be scrolled sideways', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#deck h3')).toHaveText(titles);
    await expect(page.getByRole('button', { name: 'Next card' })).toBeHidden();
    await expect(page.locator('#deck')).toHaveCSS('overflow-x', 'auto');
  });
});
