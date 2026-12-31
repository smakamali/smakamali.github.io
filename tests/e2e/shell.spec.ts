import { expect, test } from '@playwright/test';

test('the header shrinks and turns into blurred glass once the page scrolls', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('.top .w');
  await expect(bar).toHaveCSS('height', '84px');
  await page.mouse.wheel(0, 400);
  await expect(bar).toHaveCSS('height', '52px');
  const glass = await page.locator('.top').evaluate((e) => getComputedStyle(e, '::before').backdropFilter);
  expect(glass).toContain('blur(16px)');
  await expect(page.getByRole('link', { name: 'Download CV' })).toBeInViewport();
});

test('dark is the default, and the chosen mode is there before the page paints', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  // stop every external script: only the inline one in <head> may set the mode
  await page.route(/\.js$/, (r) => r.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
});

test('search opens with Ctrl+K, moves by keyboard and jumps to a result', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Search/ }).focus();
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox', { name: 'Search this site' });
  await expect(box).toBeFocused();
  await box.fill('hybrid cost');
  const options = page.getByRole('option');
  await expect(options).toHaveCount(2);
  await page.keyboard.press('ArrowDown');
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(page.getByRole('button', { name: /^Search/ })).toBeFocused();
  await page.keyboard.press('Control+k');
  await box.fill('health canada');
  await page.keyboard.press('Enter');
  await expect(page.locator('#health-canada')).toBeInViewport();
  await expect(page.locator('#health-canada')).toHaveAttribute('open', '');
});

test('search says so when nothing matches', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search this site' }).fill('zzzz');
  await expect(page.getByText('No results')).toBeVisible();
});

test('the phone menu opens and closes with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const button = page.getByRole('button', { name: 'Menu' });
  await expect(nav).toBeHidden();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(button).toBeFocused();
});

test('an unknown address shows the 404 page', async ({ page }) => {
  const r = await page.goto('/no-such-page');
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Amin Kamali, Ph.D.');
});

test('a mangled address after # does not break the page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#%');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await page.getByRole('button', { name: 'Open all roles' }).click();
  await expect(page.locator('.role:not([open])')).toHaveCount(0);
  expect(errors).toEqual([]);
});
