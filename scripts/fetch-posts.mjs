/** Adds new Medium posts to src/content/posts.json. Never fails: if Medium does not answer, the saved posts stay. */
import { readFile, writeFile } from 'node:fs/promises';
import { mergePosts, parseFeed } from '../src/lib/feed.ts';

const FEED = process.env.FEED_URL ?? 'https://medium.com/feed/@sma.kamali';
const FILE = new URL('../src/content/posts.json', import.meta.url);

try {
  const response = await fetch(FEED, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Medium answered ${response.status}`);
  const fresh = await parseFeed(await response.text());
  if (!fresh.length) throw new Error('the answer held no posts');
  const before = await readFile(FILE, 'utf8');
  const after = `${JSON.stringify(mergePosts(JSON.parse(before), fresh), null, 2)}\n`;
  if (after === before) console.log('No new posts.');
  else {
    await writeFile(FILE, after);
    console.log('Updated src/content/posts.json.');
  }
} catch (error) {
  console.warn(`Keeping the saved posts: ${error.message}`);
}
