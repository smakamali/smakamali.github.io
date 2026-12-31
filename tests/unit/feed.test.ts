import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mergePosts, parseFeed } from '../../src/lib/feed';

const xml = readFileSync(new URL('../fixtures/medium-feed.xml', import.meta.url), 'utf8');
const saved = JSON.parse(readFileSync(new URL('../fixtures/posts.json', import.meta.url), 'utf8'));
const item = (extra: string, id = 'abc123def456') => `<rss version="2.0"><channel><title>x</title><item><title><![CDATA[A <b>& more]]></title><link>https://medium.com/@a/a-title-${id}?source=rss</link><guid isPermaLink="false">https://medium.com/p/${id}</guid><pubDate>Tue, 05 Jan 2027 20:01:52 GMT</pubDate>${extra}</item></channel></rss>`;

it('reads the three posts in the saved feed', async () => {
  const posts = await parseFeed(xml);
  expect(posts.map(({ id, title, url, date, byline }) => ({ id, title, url, date, byline })))
    .toEqual(saved.map(({ id, title, url, date, byline }: Record<string, string>) => ({ id, title, url, date, byline })));
  for (const p of posts) expect(p.image).toMatch(/^https:\/\/cdn-images-1\.medium\.com\//);
});

it.each([['empty', ''], ['a block page', '<!doctype html><title>Just a moment...</title>'], ['a feed without posts', '<rss version="2.0"><channel><title>x</title></channel></rss>']])(
  'keeps the saved posts when Medium answers with %s', async (_, body) => {
    expect(mergePosts(saved, await parseFeed(body))).toEqual(saved);
  });

it('adds a new post on top and keeps the saved thumbnails', async () => {
  const posts = mergePosts(saved, [...await parseFeed(item('<content:encoded xmlns:content="http://purl.org/rss/1.0/modules/content/"><![CDATA[<img alt="" src="https://cdn-images-1.medium.com/max/1024/1*x.png" />]]></content:encoded>')), ...await parseFeed(xml)]);
  expect(posts).toHaveLength(4);
  expect(posts[0]).toMatchObject({ id: 'abc123def456', title: 'A <b>& more', image: 'https://cdn-images-1.medium.com/max/1024/1*x.png' });
  expect(posts[1].image).toBe('/blog/b35b23ac2051.jpg');
});

it('takes a post without an image, and ignores a tracking pixel or an unsafe link', async () => {
  expect((await parseFeed(item('')))[0].image).toBeUndefined();
  expect((await parseFeed(item('<description><![CDATA[<img src="https://medium.com/_/stat?event=post.clientViewed" width="1" height="1">]]></description>')))[0].image).toBeUndefined();
  expect(await parseFeed(item('').replace('https://medium.com/@a/', 'javascript:'))).toEqual([]);
});

it('shows encoded characters in a title as characters', async () => {
  expect((await parseFeed(item('').replace('A <b>& more', 'R&amp;D &#8217;24 &lt;b&gt;')))[0].title).toBe('R&D \u201924 <b>');
});

it('skips a post whose address is not a valid one', async () => {
  expect(await parseFeed(item('').replace('https://medium.com/@a/', 'https://a b/'))).toEqual([]);
});
