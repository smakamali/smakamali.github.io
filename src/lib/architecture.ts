/**
 * The cost model figure. The weights are toy numbers, but the operations are the real ones:
 * message passing along joins, mean pooling, tree-shaped filters and max pooling.
 */
import { TABLES, chosen, neighbours, type Table } from './joingraph';

type Vector = number[];
const START: Record<Table, Vector> = {
  t: [0.9, 0.2, 0.5, 0.3], mc: [0.2, 0.8, 0.4, 0.1], cn: [0.1, 0.3, 0.9, 0.5], mi: [0.6, 0.1, 0.2, 0.9],
  it: [0.3, 0.5, 0.1, 0.7], ci: [0.7, 0.6, 0.3, 0.2], n: [0.1, 0.9, 0.6, 0.4],
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mean = (rows: Vector[]): Vector => rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0) / rows.length);
const max = (rows: Vector[]): Vector => rows[0].map((_, i) => Math.max(...rows.map((r) => r[i])));

export const SAY = [
  "A graph neural network passes messages along the joins, so each table's embedding also carries information about its neighbours. Pooling the tables gives one embedding for the whole query.",
  'Each step of the plan is described by its operator (amber) and the embedding of the tables beneath it (blue). When there are several tables, their embeddings are averaged.',
  "A triangular filter slides over the tree and reads a step together with its two inputs, so the model learns from the plan's structure. Pooling the results gives one plan embedding.",
  'The plan and query embeddings are joined and passed to two branches. One predicts the expected execution time and the other its variance, which is what plan selection uses.',
];

/** Two rounds of message passing along the joins. */
export function tableEmbeddings(tables: Table[]): Partial<Record<Table, Vector>> {
  const on = new Set(tables);
  let now: Partial<Record<Table, Vector>> = Object.fromEntries(tables.map((k) => [k, START[k]]));
  for (let round = 0; round < 2; round++) {
    const last = now;
    now = Object.fromEntries(tables.map((k) => {
      const near = neighbours(k, on);
      if (!near.length) return [k, last[k]!];
      const message = mean(near.map((m) => last[m]!));
      return [k, last[k]!.map((x, i) => 0.5 * x + 0.5 * message[i])];
    }));
  }
  return now;
}

export type Node = { label: string; operator: Vector; tables: Table[]; x: number; depth: number; inputs: number[] };

/** A left-deep plan that joins the tables in join-graph order. The last node is the root. */
export function planTree(tables: Table[]): Node[] {
  const on = new Set(tables), left = new Set(tables), order: Table[] = [];
  while (left.size) {
    const next = tables.find((k) => left.has(k) && neighbours(k, on).some((m) => order.includes(m))) ?? [...left][0];
    order.push(next);
    left.delete(next);
  }
  const nodes: Node[] = [];
  const scan = (k: Table, i: number) => nodes.push({ label: `SCAN ${k}`, operator: [1, 0, 0], tables: [k], x: i ? i + 1 : 0, depth: i ? i - 1 : 0, inputs: [] }) - 1;
  if (!order.length) return nodes;
  let root = scan(order[0], 0);
  for (let i = 1; i < order.length; i++) {
    const right = scan(order[i], i);
    const linked = neighbours(order[i], on).some((m) => order.slice(0, i).includes(m));
    const hash = linked && i % 3 !== 0;
    root = nodes.push({
      label: hash ? 'HSJOIN' : 'NLJOIN', operator: hash ? [0, 1, 0] : [0, 0, 1], tables: order.slice(0, i + 1),
      x: (nodes[root].x + nodes[right].x) / 2, depth: i, inputs: [root, right],
    }) - 1;
  }
  return nodes;
}

const drawVector = (v: Vector) =>
  `<span class="vec" aria-hidden="true">${v.map((x) => `<i style="opacity:${(0.12 + 0.88 * clamp(x)).toFixed(2)}"></i>`).join('')}</span>`;

export type Drawing = { tables: string; query: string; plan: string; both: string; tree: string; treeHeight: number; treeLabel: string; output: string; joins: number };

export function drawModel(on: ReadonlySet<Table>, step: number, filterAt: number, width: number): Drawing {
  const keys = chosen(on);
  if (!keys.length) {
    return { tables: 'Select a table in the join graph.', query: '', plan: '', both: '', tree: '', treeHeight: 0, treeLabel: 'No plan yet', output: '', joins: 0 };
  }
  const e = tableEmbeddings(keys);
  const rows = keys.map((k) => e[k]!);
  const query = [...mean(rows), ...max(rows)];
  const nodes = planTree(keys);
  const n = keys.length;
  const joins = nodes.filter((v) => v.inputs.length);
  const input = nodes.map((v) => [...v.operator, ...mean(v.tables.map((k) => e[k]!))]);
  const none = input[0].map(() => 0);
  const convolved = nodes.map((v, at) => {
    const a = input[at], b = v.inputs.length ? input[v.inputs[0]] : none, c = v.inputs.length ? input[v.inputs[1]] : none;
    return [0, 1, 2, 3].map((i) => clamp(0.45 * a[3 + i] + 0.3 * b[3 + ((i + 1) % 4)] + 0.25 * c[3 + ((i + 2) % 4)] + 0.2 * a[i % 3] - 0.1 * b[i % 3]));
  });
  const plan = max(convolved);

  const levels = Math.max(1, n), row = levels > 5 ? 58 : 66, height = levels * row + 6;
  const x = (v: Node) => (n === 1 ? width / 2 : 30 + (v.x / n) * (width - 60));
  const y = (v: Node) => height - (v.depth + 1) * row + 22;
  const focus = step === 2 && joins.length ? joins[filterAt % joins.length] : null;
  const cell = 6, block = 7 * cell + 9;
  let tree = '';
  if (focus) {
    const [l, r] = focus.inputs.map((i) => nodes[i]);
    tree += `<path d="M${x(focus)} ${y(focus) - 30}L${x(l) - 36} ${y(l) + 28}L${x(r) + 36} ${y(r) + 28}Z" fill="var(--soft)" stroke="var(--mark)" stroke-width="2" stroke-linejoin="round"/>`;
  }
  for (const v of nodes) for (const c of v.inputs) {
    tree += `<line x1="${x(v)}" y1="${y(v) + 16}" x2="${x(nodes[c])}" y2="${y(nodes[c]) - 15}" stroke="var(--ctl)" stroke-width="2"/>`;
  }
  nodes.forEach((v, at) => {
    const inside = focus && (v === focus || focus.inputs.includes(at));
    tree += `<text x="${x(v)}" y="${y(v) - 3}" text-anchor="middle" class="hi" style="font-size:12.5px" stroke="var(${inside ? '--soft' : '--bg'})" stroke-width="4" paint-order="stroke">${v.label}</text>`
      + `<rect x="${x(v) - block / 2 - 2}" y="${y(v) + 2}" width="${block + 4}" height="14" fill="var(--bg)" rx="2"/>`
      + input[at].map((q, i) => `<rect x="${x(v) - block / 2 + i * (cell + 1) + (i > 2 ? 3 : 0)}" y="${y(v) + 3}" width="${cell}" height="12" rx="1" fill="var(${i < 3 ? '--warm' : '--mark'})" fill-opacity="${i > 2 && step === 0 ? 0.08 : (0.12 + 0.88 * q).toFixed(2)}"/>`).join('');
  });

  const time = 22 + 11 * (n - 1) + 14 * plan[0], spread = 5 + 2.2 * (n - 1) + 8 * plan[3];
  let curve = '';
  for (let v = 0; v <= 120; v += 2) curve += `${v ? 'L' : 'M'}${v * 2} ${(84 - Math.min(62, 480 / spread) * Math.exp(-((v - time) ** 2) / (2 * spread ** 2))).toFixed(1)}`;
  const at = (lo: number, hi: number) => Math.min(hi, Math.max(lo, time * 2));
  const output = `<path d="${curve}L240 84L0 84Z" fill="var(--mark)" fill-opacity=".45"/><path d="${curve}" fill="none" stroke="var(--mark)" stroke-width="2"/>`
    + `<line x1="${time * 2}" x2="${time * 2}" y1="14" y2="88" stroke="var(--ink)" stroke-width="2"/>`
    + `<line x1="${(time - spread) * 2}" x2="${(time + spread) * 2}" y1="94" y2="94" stroke="var(--warm)" stroke-width="4" stroke-linecap="round"/>`
    + `<text x="${at(50, 150)}" y="10" text-anchor="middle">expected time</text><text x="${at(40, 200)}" y="114" text-anchor="middle">variance</text>`;

  return {
    tables: keys.map((k) => `<div class="er"><span>${TABLES[k].name}</span>${drawVector(e[k]!)}</div>`).join(''),
    query: drawVector(query), plan: drawVector(plan), both: drawVector([...plan, ...query]),
    tree, treeHeight: height, treeLabel: `Query plan tree with ${n} table scan${n === 1 ? '' : 's'} and ${n - 1} join${n === 2 ? '' : 's'}`,
    output, joins: joins.length,
  };
}
