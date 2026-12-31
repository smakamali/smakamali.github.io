import { expect, test, type Page } from '@playwright/test';

/** scroll positions seen from the click until the page rests */
const watch = (page: Page) => page.evaluate(() => {
  const seen: number[] = [];
  (window as never as { seen: number[] }).seen = seen;
  const note = () => { seen.push(Math.round(scrollY)); requestAnimationFrame(note); };
  note();
});
const positions = (page: Page) => page.evaluate(() => [...new Set((window as never as { seen: number[] }).seen)]);

const rest = (page: Page) => page.waitForFunction(() => {
  const { seen } = window as never as { seen: number[] };
  return seen.length > 20 && seen.at(-1)! > 0 && new Set(seen.slice(-15)).size === 1;
});

// Amin asked for this on 2026-12-30; their own computer has animations switched off
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`menu links glide to their section (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    await watch(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Patents' }).click();
    await rest(page);
    expect(page.url()).toMatch(/#patents$/);
    const seen = await positions(page);
    expect(seen.length).toBeGreaterThan(8);
    // the header shrinks by 32px as the page starts to move, and the browser may correct for that
    for (const [i, y] of seen.slice(1).entries()) expect(y).toBeGreaterThan(seen[i] - 40);
    const top = await page.locator('#patents').evaluate((e) => e.getBoundingClientRect().top);
    expect(Math.abs(top - 51)).toBeLessThan(2);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#patents'))).toBe(true);
  });
}

test('the visitor can take over while the page glides', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Blog' }).click();
  await page.waitForFunction(() => scrollY > 100);
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, -50);
  await page.waitForTimeout(1200);
  expect(await page.locator('#blog').evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThan(300);
});

test('Back returns to where the visitor was', async ({ page }) => {
  await page.goto('/');
  await watch(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Research' }).click();
  await rest(page);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
});
