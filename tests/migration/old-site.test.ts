/** One-time check that the move from WordPress kept Amin's wording. Not part of `npm test`, so content can change freely. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const load = (name: string) => JSON.parse(readFileSync(new URL(`../../src/content/${name}.json`, import.meta.url), 'utf8'));
const flat = (s: string) => s.replace(/\*\*/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
/** corrections Amin approved on 2026-12-30, as [old site, new site] */
const APPROVED: [string, string][] = [
  ['feature scores', 'feature stores'],
  ['aiming for scalability and reliability,', 'aiming for scalability and reliability.'],
  ['query optimization Integrated **RESTful APIs**', 'query optimization\n- – Integrated **RESTful APIs**'],
  ['Lead a team of graduate', 'Led a team of graduate'],
  ['Zuzate, C.', 'Zuzarte, C.'],
  ['April 2026 – present', 'Apr 2026 – Present'],
  ['Jan 2021 – July 2023', 'Jan 2021 – Jul 2023'],
  ['GradHub.ai — Jan 2024 – Present', 'GradHub.ai — Jan 2024 – Dec 2026'],
];
const inventory = APPROVED.reduce((text, [from, to]) => {
  if (text.split(from).length !== 2) throw new Error(`Expected once: ${from}`);
  return text.replace(from, to);
}, readFileSync(new URL('../fixtures/content-inventory.md', import.meta.url), 'utf8'));
const section = (from: string, to: string) =>
  inventory.slice(inventory.indexOf(`## ${from} /`), inventory.indexOf(`## ${to} /`)).split('\n').slice(1)
    .filter((l) => l.trim() && !l.startsWith('Copyright'));
/** all text of a content file, with list markers and markup removed */
const textOf = (...names: string[]) => flat(names.map((n) => JSON.stringify(load(n)).replace(/\\"/g, '"')).join(' '));

describe('content files', () => {
  it.each([['publications', 9], ['patents', 4], ['experience', 8], ['education', 3], ['projects', 7], ['older-papers', 5], ['posts', 3]])(
    '%s holds %i entries with unique ids', (name, n) => {
      const items = load(name as string);
      expect(items).toHaveLength(n as number);
      expect(new Set(items.map((x: { id: string }) => x.id)).size).toBe(n);
    });

  it('marks three patents granted and one pending', () => {
    expect(load('patents').map((p: { status: string }) => p.status).sort()).toEqual(['Granted', 'Granted', 'Granted', 'Pending']);
  });

  it('gives GradHub.ai the end date Amin asked for', () => {
    const g = load('experience').find((r: { company: string }) => r.company === 'GradHub.ai');
    expect(g).toMatchObject({ dates: 'Jan 2024 – Dec 2026', start: '2024-01', end: '2026-12' });
  });

  it('shows the two private projects as in progress and without links', () => {
    for (const name of ['roq-postgres', 'RiskRAG']) {
      const p = load('projects').find((x: { name: string }) => x.name === name);
      expect(p.status).toBe('In progress');
      expect(p.url).toBeUndefined();
    }
  });
});

describe('wording matches the old site', () => {
  const lines = (from: string, to: string) => section(from, to)
    .map((l) => flat(l.replace(/^#+ /, '').replace(/^- (– )?/, '').replace(/\s*<[^>]*>/g, '')))
    .filter((l) => l);

  it('experience', () => {
    const t = textOf('experience');
    for (const l of lines('Experience', 'Education')) for (const part of l.split(' — ')) expect(t).toContain(part);
  });
  it('education', () => {
    const t = textOf('education');
    for (const l of lines('Education', 'Publications')) if (l !== 'Courses:') expect(t).toContain(l);
  });
  it('patents', () => {
    const t = textOf('patents');
    for (const l of lines('Patents', 'Blog')) expect(t).toContain(l);
  });
  it('publications: authors, titles and venues', () => {
    const t = textOf('publications');
    const cites = lines('Publications', 'Patents').map((l) => /^(.*?) \((\d{4})\)\. (.*)$/.exec(l)).filter(Boolean) as RegExpExecArray[];
    expect(cites).toHaveLength(7);
    for (const [, authors, year, rest] of cites) {
      expect(t).toContain(authors);
      const pub = load('publications').find((p: { title: string }) => rest.includes(flat(p.title)));
      expect(pub, rest).toBeDefined();
      expect(String(pub.year)).toBe(year);
    }
  });
  it('introduction', () => {
    const t = textOf('profile');
    for (const l of inventory.split('\n').filter((x) => /^(I am a \*\*|I hold a|Today I)/.test(x))) expect(t).toContain(flat(l));
  });
});
