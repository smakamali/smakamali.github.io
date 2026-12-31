import { esc, plain } from './text';

type Role = { id: string; role: string; company: string; row?: string; start: string; end: string | null; dates: string };
type Degree = { id: string; degree: string; school: string; start?: string; end?: string };
type Paper = { id: string; title: string; venue: string; year: number; sort: number };
type OlderPaper = { id: string; title: string; venue: string; at: number; url: string };
type Patent = { id: string; title: string; detail: string; date: string };
export type Content = { experience: Role[]; education: Degree[]; publications: Paper[]; olderPapers: OlderPaper[]; patents: Patent[] };

export type Item = { title: string; detail: string; href: string; cta: string };
export type Bar = { key: string; from: number; to: number };
export type Mark = { key: string; at: number };
export type Timeline = {
  from: number; to: number;
  lanes: { name: string; study: boolean; bars: Bar[] }[];
  papers: Mark[]; patents: Mark[];
  items: Record<string, Item>;
};

/** '2024-05' as a position in years; `end` places it at the end of that month instead of the start. */
export const toYear = (month: string, end: boolean): number => {
  const [y, m] = month.split('-').map(Number);
  return +(y + (m - 1 + +end) / 12).toFixed(3);
};
const dayToYear = (d: Date): number => {
  const y = d.getUTCFullYear(), start = Date.UTC(y, 0, 1);
  return +(y + (d.getTime() - start) / (Date.UTC(y + 1, 0, 1) - start)).toFixed(3);
};

export function buildTimeline(c: Content, now: Date): Timeline {
  const today = dayToYear(now);
  const items: Timeline['items'] = {};
  const lanes = new Map<string, Timeline['lanes'][number]>();
  const add = (name: string, study: boolean, bar: Bar) => {
    if (!lanes.has(name)) lanes.set(name, { name, study, bars: [] });
    lanes.get(name)!.bars.push(bar);
  };
  for (const d of c.education) {
    if (!d.start || !d.end) continue;
    add('Education', true, { key: d.id, from: toYear(d.start, false), to: toYear(d.end, true) });
    items[d.id] = { title: plain(d.degree), detail: plain(d.school), href: '#education', cta: 'Go to Education' };
  }
  for (const r of c.experience) {
    add(r.row ?? r.company, false, { key: r.id, from: toYear(r.start, false), to: r.end ? toYear(r.end, true) : today });
    items[r.id] = { title: plain(r.role), detail: `${r.company}, ${r.dates}`, href: `#${r.id}`, cta: 'Read about this role' };
  }
  const papers: Mark[] = [];
  for (const p of c.publications) {
    papers.push({ key: p.id, at: Math.floor(p.sort / 100) + ((p.sort % 100) - 0.5) / 12 });
    items[p.id] = { title: p.title, detail: /20\d\d/.test(p.venue) ? p.venue : `${p.venue}, ${p.year}`, href: `#${p.id}`, cta: 'Go to this paper' };
  }
  for (const p of c.olderPapers) {
    papers.push({ key: p.id, at: p.at });
    items[p.id] = { title: p.title, detail: p.venue, href: p.url, cta: 'Open the paper' };
  }
  const patents = c.patents.map((p) => {
    items[p.id] = { title: p.title, detail: p.detail, href: `#${p.id}`, cta: 'Go to this patent' };
    return { key: p.id, at: dayToYear(new Date(p.date)) };
  });
  const list = [...lanes.values()];
  for (const l of list) l.bars.sort((a, b) => a.from - b.from);
  list.sort((a, b) => a.bars[0].from - b.bars[0].from);
  const byDate = (a: Mark, b: Mark) => a.at - b.at;
  return {
    from: Math.floor(Math.min(...list.flatMap((l) => l.bars.map((b) => b.from)), ...papers.map((p) => p.at))),
    to: Math.ceil(Math.max(today, ...list.flatMap((l) => l.bars.map((b) => b.to)))),
    lanes: list, papers: papers.sort(byDate), patents: patents.sort(byDate), items,
  };
}

/** Row for each marker so that neighbours closer than `gap` pixels do not cover each other. */
export function stack(xs: number[], gap: number): number[] {
  const last: number[] = [];
  return xs.map((x) => {
    let row = 0;
    while (last[row] !== undefined && x - last[row] < gap) row++;
    last[row] = x;
    return row;
  });
}

/** `width` is the width of the track in pixels. */
export function drawTimeline(t: Timeline, selected: string, width: number): string {
  const share = (y: number) => ((y - t.from) / (t.to - t.from)) * 100;
  const px = (y: number) => (share(y) / 100) * width;
  const at = (key: string) => `data-e="${esc(key)}" aria-pressed="${key === selected}"`;
  const bars = t.lanes.map((l) => `<div class="lane"><b>${esc(l.name)}</b><div class="trk">${l.bars.map((b) => {
    const item = t.items[b.key], roomy = px(b.to) - px(b.from) >= 100;
    return `<button class="rl${l.study ? ' st2' : ''}" ${at(b.key)} aria-label="${esc(`${item.title}, ${item.detail}`)}" style="left:${share(b.from)}%;width:calc(${share(b.to) - share(b.from)}% - 2px)${roomy ? '' : ';padding:0'}">${roomy ? esc(item.title) : ''}</button>`;
  }).join('')}</div></div>`);
  const marks = (name: string, kind: string, list: Mark[]) => {
    const rows = stack(list.map((m) => px(m.at)), 24);
    const buttons = list.map((m, i) => `<button class="mk${kind}" ${at(m.key)} aria-label="${esc(t.items[m.key].title)}" style="left:${share(m.at)}%;top:${7 + rows[i] * 24}px"></button>`);
    return `<div class="lane o"><b>${name}</b><div class="trk" style="height:${38 + Math.max(0, ...rows) * 24}px">${buttons.join('')}</div></div>`;
  };
  const years: string[] = [];
  for (let y = t.from; y < t.to; y += 3) {
    const tight = t.to - y < 2;
    years.push(`<span style="${tight && width < 400 ? 'right:0' : `left:${share(y)}%`}${tight ? ';padding:0' : ''}">${y}</span>`);
  }
  return `${bars.join('')}${marks('Papers', '', t.papers)}${marks('Patents', ' pt', t.patents)}<div class="axis" aria-hidden="true">${years.join('')}</div>`;
}

export const drawDetail = ({ title, detail, href, cta }: Item): string =>
  `${esc(title)}<span>${esc(detail)}. <a href="${esc(href)}">${cta}</a></span>`;
