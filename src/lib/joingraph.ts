/** A small join graph over the Join Order Benchmark's IMDb tables. */
export const TABLES = {
  t: { name: 'title', x: 210, y: 150 },
  mc: { name: 'movie_companies', x: 104, y: 70 },
  cn: { name: 'company_name', x: 66, y: 215 },
  mi: { name: 'movie_info', x: 318, y: 70 },
  it: { name: 'info_type', x: 368, y: 215 },
  ci: { name: 'cast_info', x: 210, y: 255 },
  n: { name: 'name', x: 300, y: 268 },
} as const;
export type Table = keyof typeof TABLES;
type Join = readonly [Table, Table, string];

export const START: Table[] = ['t', 'mc', 'cn', 'mi'];

const JOINS: readonly Join[] = [
  ['t', 'mc', 't.id = mc.movie_id'],
  ['mc', 'cn', 'mc.company_id = cn.id'],
  ['t', 'mi', 't.id = mi.movie_id'],
  ['mi', 'it', 'mi.info_type_id = it.id'],
  ['t', 'ci', 't.id = ci.movie_id'],
  ['ci', 'n', 'ci.person_id = n.id'],
];

export const chosen = (on: ReadonlySet<Table>): Table[] => (Object.keys(TABLES) as Table[]).filter((k) => on.has(k));
export const joinsAmong = (on: ReadonlySet<Table>): Join[] => JOINS.filter(([a, b]) => on.has(a) && on.has(b));
export const neighbours = (k: Table, on: ReadonlySet<Table>): Table[] =>
  joinsAmong(on).flatMap(([a, b]) => (a === k ? [b] : b === k ? [a] : []));

export function sqlFor(on: ReadonlySet<Table>): string {
  const keys = chosen(on);
  if (!keys.length) return 'Select a table to start a query.';
  const joins = joinsAmong(on);
  const from = keys.map((k) => `${TABLES[k].name} ${k}`).join(',\n     ');
  const where = joins.length ? `\nWHERE ${joins.map((j) => j[2]).join('\n  AND ')}` : '';
  return `SELECT COUNT(*)\nFROM ${from}${where};`;
}

/** Upper half of the adjacency matrix; the graph has no direction, so the rest would repeat it. */
export function adjacency(on: ReadonlySet<Table>): { keys: Table[]; joined: number[][] } {
  const keys = chosen(on);
  return { keys, joined: keys.map((a, i) => keys.map((b, j) => +(j > i && neighbours(a, on).includes(b)))) };
}

export function drawGraph(on: ReadonlySet<Table>): string {
  const lines = JOINS.map(([a, b]) => {
    const live = on.has(a) && on.has(b);
    const [p, q] = [TABLES[a], TABLES[b]];
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="var(${live ? '--mark' : '--ctl'})" stroke-width="${live ? 3 : 1.5}"${live ? '' : ' stroke-dasharray="4 5"'}/>`;
  });
  const nodes = (Object.keys(TABLES) as Table[]).map((k) => {
    const { name, x, y } = TABLES[k];
    const live = on.has(k);
    return `<g role="button" tabindex="0" data-k="${k}" aria-pressed="${live}" aria-label="${k} ${name}">`
      + `<circle cx="${x}" cy="${y}" r="24" fill="var(${live ? '--soft' : '--pan'})" stroke="var(${live ? '--mark' : '--ctl'})" stroke-width="2"/>`
      + `<text class="hi" x="${x}" y="${y + 5}" text-anchor="middle" style="font-size:15px">${k} </text>`
      + `<text x="${x}" y="${k === 'cn' ? y + 42 : y - 32}" text-anchor="middle" stroke="var(--pan)" stroke-width="5" paint-order="stroke" style="font-size:14px">${name}</text></g>`;
  });
  return lines.join('') + nodes.join('');
}

export function drawMatrix(on: ReadonlySet<Table>): string {
  const { keys, joined } = adjacency(on);
  if (keys.length < 2) return '';
  const head = `<span></span>${keys.map((k) => `<span>${k}</span>`).join('')}`;
  const rows = keys.map((a, i) => `<span>${a}</span>${joined[i].map((v, j) => (j <= i ? '<span></span>' : `<span class="c${v ? ' on' : ''}">${v}</span>`)).join('')}`);
  return head + rows.join('');
}
