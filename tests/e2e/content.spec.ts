import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const load = (name: string): Record<string, string>[] => JSON.parse(readFileSync(`src/content/${name}.json`, 'utf8'));
const papers = load('publications'), patents = load('patents'), roles = load('experience');
const preprints = papers.filter((p) => p.type === 'preprint').length;

test('sections come in the order Amin set', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('main [id]:is(section, .hero)').evaluateAll((s) => s.map((x) => x.id)))
    .toEqual(['home', 'experience', 'research', 'publications', 'patents', 'projects', 'education', 'blog', 'contact']);
});

test('the introduction shows every profile link, in both places', async ({ page }) => {
  await page.goto('/');
  const links = JSON.parse(readFileSync('src/content/profile.json', 'utf8')).links.map((l: { url: string }) => l.url).sort();
  for (const place of ['#home', '#contact']) {
    const shown = await page.locator(`${place} .links a:not([data-mail])`).evaluateAll((a) => a.map((x) => x.getAttribute('href')!));
    expect(shown.sort(), place).toEqual(links);
  }
});

test('projects and degrees keep the order of their files', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('#projects h3').allTextContents()).toEqual(load('projects').map((x) => x.name));
  expect(await page.locator('#education h3').allTextContents()).toEqual(load('education').map((x) => x.degree));
});

test.describe('publications', () => {
  const shown = '#pubs .pub:not([hidden])';
  test.beforeEach(async ({ page }) => { await page.goto('/'); });

  test('search, type filter and sort work together', async ({ page }) => {
    await expect(page.locator(shown)).toHaveCount(papers.length);
    await page.getByRole('button', { name: /^Preprint/ }).click();
    await expect(page.locator(shown)).toHaveCount(preprints);
    await expect(page.locator('#cnt')).toHaveText(`Showing ${preprints} of ${papers.length}`);
    await page.getByRole('button', { name: /^All/ }).click();
    await page.getByRole('searchbox', { name: 'Search publications' }).fill('join order');
    await expect(page.locator(shown).first()).toContainText('A novel framework for join order selection');
    await page.getByRole('searchbox', { name: 'Search publications' }).fill('');
    await expect(page.locator(shown).first()).toContainText(String(Math.max(...papers.map((p) => Number(p.year)))));
    await page.getByRole('button', { name: 'Newest first' }).click();
    await expect(page.locator(shown).first()).toContainText(String(Math.min(...papers.map((p) => Number(p.year)))));
  });

  test('typed text is never treated as markup', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search publications' }).fill('<img src=x>');
    await expect(page.locator('#qsql img')).toHaveCount(0);
    await expect(page.locator('#cnt')).toContainText('No publications match');
  });

  test('BibTeX can be copied', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const first = page.locator('#pubs .pub').first();
    await first.getByRole('button', { name: 'BibTeX', exact: true }).click();
    await first.getByRole('button', { name: 'Copy BibTeX' }).click();
    await expect(first.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe((await first.locator('pre').textContent())!);
  });

  test('Amin’s name is bold in every author list', async ({ page }) => {
    expect(await page.locator('#pubs .au b').allTextContents()).toEqual(papers.map(() => expect.stringMatching(/^Kamali, A/)));
  });

  test('a link to a filtered-out paper brings it back', async ({ page }) => {
    await page.getByRole('button', { name: /^Preprint/ }).click();
    await page.locator('#research a[href="#kamali2024robopt"]').click();
    await expect(page.locator('#kamali2024robopt')).toBeInViewport();
  });
});

test('all roles open and close together', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open all roles' }).click();
  await expect(page.locator('.role[open]')).toHaveCount(roles.length);
  await page.getByRole('button', { name: 'Close all roles' }).click();
  await expect(page.locator('.role[open]')).toHaveCount(0);
});

test('the Email buttons are plain mail links whose address arrives by script', async ({ page }) => {
  await page.goto('/');
  const links = page.getByRole('link', { name: 'Email', exact: true });
  await expect(links).toHaveCount(2);
  for (const l of await links.all()) {
    expect(await l.getAttribute('href')).toBe('#contact');
    await l.focus();
    expect(await l.getAttribute('href')).toMatch(/^mailto:[a-z]+@aminkamali\.com$/);
  }
});

test('no built file holds the email address', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(html|js|css|xml|json|txt|svg)$/.test(f.name));
  expect(files.length).toBeGreaterThan(3);
  for (const f of files) expect(readFileSync(`${f.parentPath}/${f.name}`, 'utf8'), f.name).not.toMatch(/[\w.]+(@|%40|&#64;)aminkamali\.com|mailto:/i);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('everything can still be read', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#pubs .pub')).toHaveCount(papers.length);
    await expect(page.locator('#pats .pub')).toHaveCount(patents.length);
    await expect(page.locator('.role')).toHaveCount(roles.length);
    for (const x of await page.locator('.pub, .role').all()) await expect(x).toBeVisible();
    await expect(page.locator('#pubs .abs').first()).toBeVisible();
    const role = page.locator('#health-canada');
    await expect(role.locator('ul')).toBeHidden();
    await role.locator('summary').click();
    await expect(role.locator('ul')).toBeVisible();
  });
});
