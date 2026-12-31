import { esc } from './text';

/**
 * Three ways to retrieve context for a language model, after sections 3.5 and 5.2 of arXiv 2602.17856.
 * The questions, passages and positions are a small illustrative example. RESULTS holds the measured numbers.
 */
export type Mode = 'vector' | 'graph' | 'hybrid';
type Passage = { n: number; x: number; y: number; text: string };
type Link = { from: string; rel: string; to: string; source: number; gap?: string };
type Question = { id: string; text: string; x: number; y: number; start: string; needs: number[]; answer: string };
type Retrieved = { passages: Passage[]; links: Link[]; needs: number[]; missing: Link[] };

/** x and y stand in for an embedding: passages about similar things lie close together. */
export const PASSAGES: Passage[] = [
  { n: 1, x: 112, y: 205, text: 'Glyphosate blocks EPSP synthase, an enzyme that plants need to make some amino acids.' },
  { n: 2, x: 125, y: 150, text: 'Soil microbes break glyphosate down into AMPA.' },
  { n: 3, x: 148, y: 72, text: 'Thiamethoxam is often applied to seeds before planting.' },
  { n: 4, x: 208, y: 66, text: 'Thiamethoxam breaks down into clothianidin.' },
  { n: 5, x: 264, y: 132, text: 'Clothianidin is highly toxic to honey bees.' },
  { n: 6, x: 280, y: 74, text: 'Clothianidin can stay in soil for months.' },
  { n: 7, x: 272, y: 200, text: 'Honey bees collect pollen from flowering crops.' },
  { n: 8, x: 40, y: 112, text: 'Rain can wash atrazine from fields into streams.' },
];

export const LINKS: Link[] = [
  { from: 'glyphosate', rel: 'blocks', to: 'EPSP synthase', source: 1, gap: 'what glyphosate blocks' },
  { from: 'EPSP synthase', rel: 'helps make', to: 'amino acids', source: 1, gap: 'why EPSP synthase matters to a plant' },
  { from: 'glyphosate', rel: 'breaks down into', to: 'AMPA', source: 2 },
  { from: 'thiamethoxam', rel: 'is applied to', to: 'seeds', source: 3 },
  { from: 'thiamethoxam', rel: 'breaks down into', to: 'clothianidin', source: 4, gap: 'what thiamethoxam breaks down into' },
  { from: 'clothianidin', rel: 'is toxic to', to: 'honey bees', source: 5, gap: 'what clothianidin harms' },
  { from: 'clothianidin', rel: 'stays in', to: 'soil', source: 6 },
  { from: 'honey bees', rel: 'collect', to: 'pollen', source: 7 },
  { from: 'atrazine', rel: 'washes into', to: 'streams', source: 8 },
];

export const QUESTIONS: Question[] = [
  { id: 'direct', text: 'How does glyphosate act on weeds?', x: 78, y: 180, start: 'glyphosate', needs: [0, 1], answer: 'it blocks EPSP synthase, which plants need to make some amino acids.' },
  { id: 'linked', text: 'What could thiamethoxam harm once it has broken down?', x: 186, y: 100, start: 'thiamethoxam', needs: [4, 5], answer: 'honey bees, because it breaks down into clothianidin.' },
];

/** Table 2: similarity to the reference answer, its standard deviation, faithfulness, its standard deviation. */
export const RESULTS: Record<'paper' | 'database', Record<string, [number, number, number, number]>> = {
  paper: { Vector: [0.670, 0.189, 0.841, 0.137], Graph: [0.654, 0.184, 0.785, 0.153], Hybrid: [0.687, 0.187, 0.845, 0.119] },
  database: { Vector: [0.651, 0.188, 0.830, 0.133], Graph: [0.633, 0.174, 0.761, 0.149], Hybrid: [0.662, 0.196, 0.834, 0.121] },
};

/** Where the figure starts: the linked question, with settings where vector search just falls short. */
export const BEGIN = { question: QUESTIONS[1], mode: 'vector' as Mode, k: 3, hops: 2 };

const distance = (q: Question, p: Passage) => Math.hypot(p.x - q.x, p.y - q.y);

export const nearest = (q: Question, k: number): Passage[] =>
  [...PASSAGES].sort((a, b) => distance(q, a) - distance(q, b)).slice(0, k);

/** The links reached within `hops` steps of the concept named in the question, nearest first. */
export function follow(q: Question, hops: number): Link[] {
  const reached = new Set([q.start]), found = new Set<Link>();
  for (let i = 0; i < hops; i++) {
    const edge = [...reached];
    for (const l of LINKS) {
      if (!edge.includes(l.from) && !edge.includes(l.to)) continue;
      found.add(l);
      reached.add(l.from).add(l.to);
    }
  }
  return [...found];
}

export function retrieve(q: Question, mode: Mode, k: number, hops: number): Retrieved {
  const passages = mode === 'graph' ? [] : nearest(q, k);
  const links = mode === 'vector' ? [] : follow(q, hops);
  const missing = q.needs.map((i) => LINKS[i]).filter((l) => !links.includes(l) && !passages.some((p) => p.n === l.source));
  return { passages, links, needs: q.needs, missing };
}

const useful = (r: Retrieved, item: Passage | Link) => r.needs.some((i) => ('n' in item ? LINKS[i].source === item.n : LINKS[i] === item));

export function explain(q: Question, r: Retrieved): string {
  if (r.missing.length) return `Not enough to answer: nothing retrieved says ${r.missing[0].gap}.`;
  const extra = [...r.passages, ...r.links].filter((i) => !useful(r, i)).length;
  return `Enough to answer: ${q.answer}${extra ? ` ${extra} of the ${r.passages.length + r.links.length} items retrieved ${extra === 1 ? 'is' : 'are'} not needed.` : ''}`;
}

/** The passages as numbered dots; the search circle reaches the last one retrieved. */
export function drawVectors(q: Question, k: number): string {
  const found = nearest(q, k);
  const reach = distance(q, found[found.length - 1]) + 14;
  return `<circle cx="${q.x}" cy="${q.y}" r="${reach.toFixed(1)}" fill="var(--soft)" fill-opacity=".35" stroke="var(--mark)" stroke-dasharray="4 4"/>`
    + found.map((p) => `<line x1="${q.x}" y1="${q.y}" x2="${p.x}" y2="${p.y}" stroke="var(--mark)" stroke-width="1.5"/>`).join('')
    + PASSAGES.map((p) => {
      const on = found.includes(p);
      return `<circle cx="${p.x}" cy="${p.y}" r="12" fill="var(${on ? '--mark' : '--well'})" stroke="var(${on ? '--mark' : '--ctl'})" stroke-width="1.5"/>`
        + `<text x="${p.x}" y="${p.y + 4.5}" text-anchor="middle"${on ? ' style="fill:var(--onmark)"' : ''}>${p.n}</text>`;
    }).join('')
    + `<rect x="${q.x - 8}" y="${q.y - 8}" width="16" height="16" transform="rotate(45 ${q.x} ${q.y})" fill="var(--warm)"/>`;
}

const NODES: Record<string, [number, number]> = {
  seeds: [32, 32], thiamethoxam: [66, 82], clothianidin: [176, 56], soil: [272, 24], 'honey bees': [236, 118], pollen: [272, 176],
  atrazine: [40, 138], streams: [130, 138], glyphosate: [84, 190], 'EPSP synthase': [186, 200], 'amino acids': [250, 238], AMPA: [30, 238],
};

/** Concepts and the links between them; everything within reach of the question's concept is highlighted. */
export function drawConcepts(q: Question, hops: number): string {
  const found = follow(q, hops);
  const reached = new Set([q.start, ...found.flatMap((l) => [l.from, l.to])]);
  const lines = LINKS.map((l) => {
    const [x1, y1] = NODES[l.from], [x2, y2] = NODES[l.to], on = found.includes(l);
    const length = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / length, uy = (y2 - y1) / length;
    const tx = x2 - ux * 10, ty = y2 - uy * 10; // tip of the arrow, at the edge of the circle
    const at = (back: number, side: number) => `${(tx - ux * back - uy * side).toFixed(1)} ${(ty - uy * back + ux * side).toFixed(1)}`;
    return `<path d="M${x1} ${y1}L${at(0, 0)}M${at(7, 4)}L${at(0, 0)}L${at(7, -4)}" fill="none" stroke="var(${on ? '--mark' : '--ctl'})" stroke-width="${on ? 2.5 : 1.2}"/>`;
  }).join('');
  return lines + Object.entries(NODES).map(([name, [x, y]]) => {
    const on = reached.has(name), start = name === q.start;
    const label = name === 'seeds' ? y - 14 : y + 21; // above, clear of the link from below
    return `<circle cx="${x}" cy="${y}" r="8" fill="var(${start ? '--warm' : on ? '--mark' : '--well'})" stroke="var(${start ? '--warm' : on ? '--mark' : '--ctl'})" stroke-width="1.5"/>`
      + `<text x="${x}" y="${label}" text-anchor="middle" class="halo${on ? ' hi' : ''}">${name}</text>`;
  }).join('');
}

/** What the language model would receive. */
export function listContext(r: Retrieved): string {
  const item = (tag: string, text: string, needed: boolean) =>
    `<li${needed ? ' class="need"' : ''}><span class="tag">${tag}</span><span>${text}${needed ? ' <b>needed</b>' : ''}</span></li>`;
  return r.passages.map((p) => item(String(p.n), esc(p.text), useful(r, p))).join('')
    + r.links.map((l) => item('link', `${esc(l.from)} <i>${esc(l.rel)}</i> ${esc(l.to)}`, useful(r, l))).join('');
}
