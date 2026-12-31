import Parser from 'rss-parser';

export type Post = { id: string; title: string; url: string; byline: string; date: string; image?: string };

const byline = (author: string, d: Date): string => {
  const day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(/\s/g, ' ').toLowerCase();
  return `by ${author} on ${day} at ${time}`;
};

/** Main image of a post: the first one hosted on Medium's image server, which leaves out tracking pixels. */
const mainImage = (html = ''): string | undefined => /<img[^>]+src="(https:\/\/cdn-images-1\.medium\.com\/[^"]+)"/.exec(html)?.[1];

/** Posts in a Medium feed. Anything that is not a feed gives an empty list. */
export async function parseFeed(xml: string): Promise<Post[]> {
  let feed;
  try {
    feed = await new Parser().parseString(xml);
  } catch {
    return [];
  }
  return feed.items.flatMap((item): Post[] => {
    const id = /\/p\/([0-9a-f]+)$/.exec(item.guid ?? '')?.[1];
    const url = item.link?.split('?')[0] ?? '';
    const date = new Date(item.isoDate ?? '');
    if (!id || !item.title || !url.startsWith('https://') || Number.isNaN(date.getTime())) return [];
    const image = mainImage(item['content:encoded'] ?? item.content);
    return [{ id, title: item.title, url, byline: byline(item.creator ?? 'Amin Kamali', date), date: date.toISOString().slice(0, 10), ...(image && { image }) }];
  });
}

/** Newest first. Fresh details win, but thumbnails saved on the site and posts that left the feed are kept. */
export function mergePosts(saved: Post[], fresh: Post[]): Post[] {
  const posts = new Map(saved.map((p) => [p.id, p]));
  for (const p of fresh) {
    const local = posts.get(p.id)?.image;
    posts.set(p.id, local?.startsWith('/') ? { ...p, image: local } : p);
  }
  return [...posts.values()].sort((a, b) => b.date.localeCompare(a.date));
}
