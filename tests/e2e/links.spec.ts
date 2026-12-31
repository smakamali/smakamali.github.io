import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';

const profile = JSON.parse(readFileSync('src/content/profile.json', 'utf8'));
const sections = { 'professional-experience': 'experience', education: 'education', publications: 'publications', patents: 'patents', 'blog-posts': 'blog' };
for (const [old, id] of Object.entries(sections)) {
  test(`the old address /${old}/ forwards to #${id}`, async ({ page }) => {
    await page.goto(`/${old}/`);
    await page.waitForURL(`**/#${id}`);
    await expect(page.locator(`#${id}`)).toBeInViewport();
  });
}

test('old file addresses still work', async ({ request }) => {
  for (const f of ['2026/12/US12287788B2.pdf', '2025/08/US12306833B2.pdf', '2026/12/12475121B2.pdf']) {
    const r = await request.get(`/wp-content/uploads/${f}`);
    expect(r.status(), f).toBe(200);
    expect((await r.body()).subarray(0, 5).toString()).toBe('%PDF-');
  }
  expect((await request.get('/wp-content/uploads/2025/08/cropped-20241130_111040-1.jpg')).status()).toBe(200);
});

test('every internal link and file resolves', async ({ page, request }) => {
  await page.goto('/');
  const urls = await page.locator('a[href], link[href], img[src], script[src]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? e.getAttribute('src')!));
  for (const u of new Set(urls)) {
    if (u.startsWith('#')) await expect(page.locator(u), u).toHaveCount(1);
    else if (u.startsWith('/')) expect((await request.get(u)).status(), u).toBe(200);
    else expect(u).toMatch(/^https:\/\//);
  }
});

test('search engines and shared links get the right details', async ({ page, request }) => {
  await page.goto('/');
  const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(person).toMatchObject({ '@type': 'Person', name: 'Amin Kamali', url: 'https://aminkamali.com/', jobTitle: profile.role });
  expect(person.sameAs.map((u: string) => new URL(u).hostname)).toEqual(expect.arrayContaining(['scholar.google.com', 'dblp.org', 'github.com', 'www.linkedin.com']));
  expect(person.email).toBeUndefined();
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://aminkamali.com/');
  const meta = (p: string) => page.locator(`meta[property="${p}"], meta[name="${p}"]`).getAttribute('content');
  expect(await meta('description')).toBe(profile.intro[0].replaceAll('**', ''));
  const card = (await meta('og:image'))!;
  expect(card).toMatch(/^https:\/\/aminkamali\.com\//);
  const { width, height } = await sharp(await (await request.get(new URL(card).pathname)).body()).metadata();
  expect([width, height]).toEqual([1200, 630]);
});

test('the sitemap lists only the home page, and robots.txt points to it', () => {
  expect([...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual(['https://aminkamali.com/']);
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain('Sitemap: https://aminkamali.com/sitemap-index.xml');
});

test('photos carry no camera or location data', async () => {
  for (const f of ['src/assets/portrait.jpg', 'public/wp-content/uploads/2025/08/cropped-20241130_111040-1.jpg', 'public/social-card.png']) {
    expect((await sharp(f).metadata()).exif, f).toBeUndefined();
  }
});
