/** Updates the number of public projects in src/content/stats.json. Never fails: if GitHub does not answer, the saved number stays. */
import { readFile, writeFile } from 'node:fs/promises';
import { countProjects } from '../src/lib/stats.ts';

const API = process.env.REPOS_URL ?? 'https://api.github.com/users/smakamali/repos?type=owner&per_page=100';
const FILE = new URL('../src/content/stats.json', import.meta.url);

try {
  const token = process.env.GH_TOKEN;
  const response = await fetch(API, { signal: AbortSignal.timeout(20_000), headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const repositories = countProjects(await response.json());
  if (!repositories) throw new Error('the answer held no projects');
  const before = await readFile(FILE, 'utf8');
  const after = `${JSON.stringify({ ...JSON.parse(before), repositories }, null, 2)}\n`;
  if (after !== before) await writeFile(FILE, after);
  console.log(`${repositories} public projects.`);
} catch (error) {
  console.warn(`Keeping the saved number of projects: ${error.message}`);
}
