import { describe, expect, it } from 'vitest';
import { PASSAGES, QUESTIONS, RESULTS, explain, follow, nearest, retrieve } from '../../src/lib/rag';

const [direct, linked] = QUESTIONS;
const enough = (q: typeof direct, mode: 'vector' | 'graph' | 'hybrid', k: number, hops: number) => retrieve(q, mode, k, hops).missing.length === 0;

describe('vector and graph retrieval', () => {
  it('retrieves the closest passages first and never more than asked', () => {
    for (const q of QUESTIONS) {
      const far = nearest(q, PASSAGES.length).map((p) => Math.hypot(p.x - q.x, p.y - q.y));
      expect(far).toEqual([...far].sort((a, b) => a - b));
      expect(nearest(q, 3)).toHaveLength(3);
    }
  });
  it('follows links outward one step at a time', () => {
    const ends = (hops: number) => follow(linked, hops).map((l) => l.to);
    expect(ends(1)).toEqual(expect.arrayContaining(['seeds', 'clothianidin']));
    expect(ends(1)).not.toContain('honey bees');
    expect(ends(2)).toContain('honey bees');
    expect(ends(2)).not.toContain('pollen');
  });
  it('answers the direct question from a single passage', () => {
    expect(enough(direct, 'vector', 1, 1)).toBe(true);
  });
  it('needs two links, or several passages, for the linked question', () => {
    expect(enough(linked, 'vector', 3, 1)).toBe(false);
    expect(enough(linked, 'vector', 4, 1)).toBe(true);
    expect(enough(linked, 'graph', 1, 1)).toBe(false);
    expect(enough(linked, 'graph', 1, 2)).toBe(true);
  });
  it('hybrid returns the union of both, no more and no less', () => {
    const size = (mode: 'vector' | 'graph' | 'hybrid') => { const r = retrieve(linked, mode, 3, 2); return [r.passages.length, r.links.length]; };
    expect(size('hybrid')).toEqual([size('vector')[0], size('graph')[1]]);
    expect(enough(linked, 'hybrid', 3, 2)).toBe(true);
  });
  it('says what is missing, or gives the answer', () => {
    expect(explain(linked, retrieve(linked, 'vector', 3, 1))).toContain('Not enough');
    expect(explain(linked, retrieve(linked, 'graph', 3, 2))).toContain(linked.answer);
  });
  it('keeps the numbers of Table 2 in the paper', () => {
    // arXiv 2602.17856v1, Table 2: [similarity, sd, faithfulness, sd]
    expect(RESULTS).toEqual({
      paper: { Vector: [0.670, 0.189, 0.841, 0.137], Graph: [0.654, 0.184, 0.785, 0.153], Hybrid: [0.687, 0.187, 0.845, 0.119] },
      database: { Vector: [0.651, 0.188, 0.830, 0.133], Graph: [0.633, 0.174, 0.761, 0.149], Hybrid: [0.662, 0.196, 0.834, 0.121] },
    });
  });
});
