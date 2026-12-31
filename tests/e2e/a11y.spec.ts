import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { showCard } from './cards';

test.use({ reducedMotion: 'reduce' } as never);
for (const width of [360, 768, 1280, 1920]) for (const mode of ['dark', 'light']) {
  test(`no accessibility faults or sideways scroll at ${width}px, ${mode}`, async ({ page }) => {
    await page.addInitScript((m) => { localStorage.mode = m; }, mode);
    await page.setViewportSize({ width, height: 900 });
    const check = async (state: string) => {
      const { violations } = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`), state).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), state).toBe(width);
    };
    await page.goto('/');
    await check('as loaded');
    for (const f of await page.locator('[data-figure]').all()) {
      await showCard(page, `[data-figure=${await f.getAttribute('data-figure')}]`);
      await f.scrollIntoViewIfNeeded();
      await expect(f).toHaveAttribute('data-ready', '');
    }
    await showCard(page, '#rm');
    await page.getByRole('button', { name: 'Hybrid', exact: true }).click();
    await check('retrieval card');
    await showCard(page, '#roq');
    await page.getByRole('button', { name: 'Suboptimality risk' }).click();
    await check('plan card');
    await showCard(page, '#graph');
    for (const t of ['ci', 'it', 'n']) await page.locator(`#graph [data-k=${t}]`).press('Enter');
    await check('join graph card');
    await showCard(page, '#tree');
    await page.getByRole('button', { name: 'Convolve the tree' }).click();
    await page.locator('details:not([open])').evaluateAll((d) => d.forEach((x) => { (x as HTMLDetailsElement).open = true; }));
    await page.getByRole('button', { name: 'BibTeX', exact: true }).first().click();
    await check('everything open');
    await page.keyboard.press('Control+k');
    await check('search open');
    await page.keyboard.press('Escape');
    if (width < 1140) {
      await page.getByRole('button', { name: 'Menu' }).click();
      await check('menu open');
    }
    await page.goto('/nowhere');
    await check('404 page');
  });
}
