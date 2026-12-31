import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { showCard } from './cards';

const load = (name: string) => JSON.parse(readFileSync(`src/content/${name}.json`, 'utf8'));
const roles = load('experience'), older = load('older-papers').map((p: { id: string }) => p.id);
// degrees without years stay off the timeline
const bars = roles.length + load('education').filter((d: { start?: string; end?: string }) => d.start && d.end).length;
const items = bars + load('publications').length + older.length + load('patents').length;

/** figures load their script when they come near the screen */
const open = async (page: Page, figure: string) => {
  await page.goto('/');
  await page.locator(`[data-figure=${figure}]`).scrollIntoViewIfNeeded();
  await page.locator(`[data-figure=${figure}][data-ready]`).waitFor();
  await showCard(page, `[data-figure=${figure}]`);
};

test('plan selection: both views answer to the keyboard', async ({ page }) => {
  await open(page, 'roq');
  const say = page.locator('#ps');
  await expect(say).toContainText('Plan B wins');
  const weight = page.getByRole('slider', { name: /Weight given to risk/ });
  await weight.focus();
  await page.keyboard.press('Home');
  await expect(say).toContainText('Plan A wins because it has the lowest cost');
  await page.getByRole('button', { name: 'Suboptimality risk' }).press('Enter');
  await expect(weight).toBeHidden();
  await expect(page.locator('#pairs .pr')).toHaveCount(4);
  await page.getByRole('button', { name: 'Examine Plan A' }).press('Space');
  await expect(page.locator('#pairs')).toContainText('the risk of choosing Plan A');
  await expect(page.getByRole('button', { name: 'Examine Plan A' })).toBeFocused();
  await page.getByRole('slider', { name: /Uncertainty of Plan A/ }).press('Home');
  await expect(say).toContainText('now certain enough');
});

test('join graph drives the query, the matrix and the cost model', async ({ page }) => {
  await open(page, 'joingraph');
  const cast = page.getByRole('button', { name: 'cast_info' });
  await expect(page.locator('#sq')).not.toContainText('cast_info');
  await cast.press('Enter');
  await expect(cast).toHaveAttribute('aria-pressed', 'true');
  await expect(cast).toBeFocused();
  await expect(page.locator('#sq')).toContainText('t.id = ci.movie_id');
  await expect(page.locator('#emb .er')).toHaveCount(5);
  await showCard(page, '#tree');
  await page.getByRole('button', { name: 'Convolve the tree' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Move the filter' })).toBeVisible();
  await showCard(page, '#graph');
  for (const t of await page.locator('#graph [aria-pressed=true]').evaluateAll((g) => g.map((x) => x.getAttribute('aria-label')!))) {
    await page.getByRole('button', { name: t, exact: true }).press('Space');
  }
  await expect(page.locator('#sq')).toHaveText('Select a table to start a query.');
  await expect(page.locator('#emb')).toHaveText('Select a table in the join graph.');
  await expect(page.locator('#tree > *')).toHaveCount(0);
});

test('vector and graph retrieval: each method, both sliders and the results switch', async ({ page }) => {
  await open(page, 'rag');
  const figure = page.locator('[data-figure=rag]'), say = page.locator('#rs');
  const passages = page.getByRole('slider', { name: /Passages to retrieve/ }), steps = page.getByRole('slider', { name: /Steps to follow/ });
  await expect(say).toContainText('Not enough');
  await expect(steps).toBeHidden();
  await passages.press('ArrowRight');
  await expect(say).toContainText('Enough to answer');
  await figure.getByRole('button', { name: 'Graph', exact: true }).press('Enter');
  await expect(passages).toBeHidden();
  await expect(page.locator('#rv')).toBeHidden();
  await expect(say).toContainText('Enough to answer');
  await steps.press('Home');
  await expect(say).toContainText('Not enough');
  await figure.getByRole('button', { name: 'Hybrid', exact: true }).press('Enter');
  await expect(page.locator('#rv')).toBeVisible();
  await expect(page.locator('#rg')).toBeVisible();
  await expect(page.locator('#rl li')).toHaveCount(6);
  await figure.getByRole('button', { name: /glyphosate/ }).press('Enter');
  await expect(say).toContainText('EPSP synthase');
  await expect(page.locator('#r-database')).toBeHidden();
  await figure.getByRole('button', { name: 'Database' }).press('Enter');
  await expect(page.locator('#r-database')).toContainText('0.834');
  await expect(page.locator('#r-paper')).toBeHidden();
  // the plan figure keeps its own buttons
  await showCard(page, '#roq');
  await expect(page.getByRole('button', { name: 'Conservative cost' })).toHaveAttribute('aria-pressed', 'true');
});

test('every timeline item names itself and links to the right place', async ({ page }) => {
  await open(page, 'timeline');
  const keys = await page.locator('#tl [data-e]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.e!));
  expect(keys).toHaveLength(items);
  // big enough to press, and never overlapping (WCAG 2.2 target size)
  const boxes = await page.locator('#tl .mk').evaluateAll((b) => b.map((x) => x.getBoundingClientRect().toJSON()));
  for (const [i, a] of boxes.entries()) {
    expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(24);
    for (const b of boxes.slice(i + 1)) expect(a.x + 23.5 > b.x && b.x + 23.5 > a.x && a.y + 23.5 > b.y && b.y + 23.5 > a.y).toBe(false);
  }
  for (const k of keys) {
    const item = page.locator(`#tl [data-e="${k}"]`);
    await item.press('Enter');
    await expect(item).toBeFocused();
    expect(await item.getAttribute('aria-label')).toBeTruthy();
    const href = (await page.locator('#ts a').getAttribute('href'))!;
    if (older.includes(k)) expect(href).toMatch(/^https:\/\//);
    else await expect(page.locator(href)).toHaveCount(1);
  }
});

test.describe('by touch, on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  test('figures respond to taps', async ({ page }) => {
    await open(page, 'timeline');
    await page.locator('[data-figure=joingraph]').scrollIntoViewIfNeeded();
    await page.locator('[data-figure=joingraph][data-ready]').waitFor();
    await showCard(page, '#roq');
    await page.getByRole('button', { name: 'Suboptimality risk' }).tap();
    await expect(page.locator('#pairs .pr')).toHaveCount(4);
    await showCard(page, '#graph');
    await page.getByRole('button', { name: 'info_type' }).tap();
    await expect(page.locator('#sq')).toContainText('info_type');
    await page.locator(`#tl [data-e="${roles[0].id}"]`).tap();
    await expect(page.locator('#ts')).toContainText(`${roles[0].company}, ${roles[0].dates}`);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('each figure still shows a picture and its caption', async ({ page }) => {
    await page.goto('/');
    for (const id of ['#roq', '#graph', '#tree', '#out', '#rv svg']) expect(await page.locator(`${id} > *`).count(), id).toBeGreaterThan(4);
    await expect(page.locator('#tl .rl')).toHaveCount(bars);
    await expect(page.locator('#sq')).toContainText('SELECT COUNT(*)');
    await expect(page.locator('#pc')).toContainText('Illustrative numbers');
    await expect(page.getByRole('slider')).toHaveCount(0);
  });
});
