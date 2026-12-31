import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const load = (name: string) => JSON.parse(readFileSync(`src/content/${name}.json`, 'utf8'));
const saved = load('stats');
// low enough that the cards wait below the screen when the page opens
test.use({ viewport: { width: 1280, height: 600 } });
const numbers = '#glance .stats [data-count]';

test('the score cards show the saved and counted numbers, and link to their source', async ({ page }) => {
  await page.goto('/');
  const card = (name: string) => page.locator('#glance .stats a').filter({ hasText: name });
  for (const [name, n] of [['Publications', saved.publications], ['Citations', saved.citations], ['h-index', saved.hIndex], ['Patents', load('patents').length], ['Open source projects', saved.repositories]] as const) {
    await expect(card(name).locator('[data-count]')).toHaveAttribute('data-count', String(n));
    await expect(card(name)).toHaveAccessibleName(new RegExp(`^${n} ${name}`));
  }
  await expect(card('Citations')).toHaveAttribute('href', /scholar\.google\.com/);
  await expect(card('Patents')).toHaveAttribute('href', '#patents');
  await expect(card('Years in industry')).toHaveAttribute('href', '#experience');
});

// Amin asked for the counters on 2026-12-30; their own computer has animations switched off
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the numbers start at zero and count up once they are on screen (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    const read = () => page.locator(numbers).allTextContents();
    const target = await page.locator(numbers).evaluateAll((all) => all.map((e) => e.getAttribute('data-count')));
    await expect.poll(read).toEqual(target.map(() => '0'));
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as never as { seen: string[] }).seen = seen;
      const note = () => { seen.push(document.querySelectorAll('#glance .stats [data-count]')[1].textContent!); requestAnimationFrame(note); };
      note();
      document.querySelector('.stats')!.scrollIntoView({ block: 'center' });
    });
    await expect.poll(read).toEqual(target);
    const steps = await page.evaluate(() => [...new Set((window as never as { seen: string[] }).seen)].map(Number));
    expect(steps[0]).toBe(0);
    expect(steps.length).toBeGreaterThan(8);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('.stats').scrollIntoViewIfNeeded();
    expect(await read()).toEqual(target);
  });
}

test('scrolling past the cards does not use up the animation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Blog' }).click();
  await expect(page.locator('#blog')).toBeInViewport();
  for (const n of await page.locator(numbers).allTextContents()) expect(n).toBe('0');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the cards show the final numbers', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(numbers).nth(1)).toHaveText(String(saved.citations));
  });
});

test('goes by the latest position when the browser reports several at once', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        // a busy page: "not visible yet" and the real position arrive together
        super((entries, observer) => callback(entries.flatMap((e) => [{ target: e.target, isIntersecting: false } as unknown as IntersectionObserverEntry, e]), observer), options);
      }
    };
  });
  await page.goto('/');
  await page.locator('#glance .stats').scrollIntoViewIfNeeded();
  const first = page.locator('#glance [data-count]').first();
  await expect(first).toHaveText((await first.getAttribute('data-count'))!);
});
