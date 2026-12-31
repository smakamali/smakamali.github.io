import { describe, expect, it } from 'vitest';
import { PLANS, choose, drawPlans, risk, suboptimality } from '../../src/lib/roq';
import { buildTimeline, drawTimeline, stack, toYear } from '../../src/lib/timeline';
import { adjacency, drawGraph, joinsAmong, sqlFor } from '../../src/lib/joingraph';
import { planTree, tableEmbeddings } from '../../src/lib/architecture';

describe('plan selection', () => {
  it('gives even odds to two identical plans', () => {
    expect(risk({ name: 'x', mean: 50, sd: 8 }, { name: 'y', mean: 50, sd: 8 })).toBeCloseTo(0.5, 6);
  });
  it('matches the normal distribution for one standard deviation', () => {
    expect(risk({ name: 'x', mean: 5, sd: 3 }, { name: 'y', mean: 0, sd: 4 })).toBeCloseTo(0.841345, 4);
  });
  it('weighs risk: the cheapest-looking plan wins only when risk is ignored', () => {
    expect(PLANS[choose(PLANS, 'cons', 0)].name).toBe('Plan A');
    expect(PLANS[choose(PLANS, 'cons', 1)].name).toBe('Plan B');
  });
  it('by suboptimality risk, Plan A wins only once its prediction is certain', () => {
    const a = (sd: number) => PLANS.map((p, i) => (i ? p : { ...p, sd }));
    expect(choose(a(28), 'risk', 1)).toBe(1);
    expect(choose(a(8), 'risk', 1)).toBe(0);
  });
  it('averages the risk against each other plan', () => {
    const [a, b, c] = PLANS;
    expect(suboptimality(0, [a, b, c])).toBeCloseTo((risk(a, b) + risk(a, c)) / 2, 9);
  });
  it('draws one curve pair per plan and marks the chosen one', () => {
    const { svg } = drawPlans(PLANS, 'cons', 1, 600);
    expect(svg.match(/<path/g)).toHaveLength(8);
    expect(svg.match(/>chosen</g)).toHaveLength(1);
  });
});

describe('career timeline', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  const role = (id: string, company: string, start: string, end: string | null) => ({ id, company, start, end, role: id, dates: 'd' });
  const data = {
    experience: [role('tiger', 'Tiger', '2026-04', null), role('hc', 'Health Canada', '2024-05', '2026-04'), role('gh', 'GradHub.ai', '2024-01', '2026-12')],
    education: [{ id: 'msc', degree: 'M.Sc.', school: 'uO', start: '2011-01', end: '2013-04' }, { id: 'bsc', degree: 'B.Sc.', school: 'S' }],
    publications: [{ id: 'p1', title: 'P <1>', venue: 'V', year: 2024, sort: 202401 }],
    olderPapers: [{ id: 'o1', title: 'Old', venue: 'W 2012', at: 2012.5, url: 'https://example.org/a' }],
    patents: [{ id: 't1', title: 'T', detail: 'US 1', date: '2025-01-01' }],
  };
  it('turns months into positions', () => {
    expect(toYear('2026-12', true)).toBe(2027);
    expect(toYear('2026-04', true)).toBeCloseTo(2026.333, 3);
    expect(toYear('2024-05', false)).toBeCloseTo(2024.333, 3);
  });
  it('puts roles that name the same row on one row, and keeps each employer in the detail', () => {
    const roles = [{ ...role('ra', 'Center, Uni', '2011-01', '2013-12'), row: 'Uni' }, role('phd-role', 'Uni', '2019-09', '2025-09')];
    const u = buildTimeline({ ...data, experience: roles }, now);
    expect(u.lanes.filter((l) => !l.study).map((l) => [l.name, l.bars.map((b) => b.key)])).toEqual([['Uni', ['ra', 'phd-role']]]);
    expect(u.items.ra.detail).toMatch(/^Center, Uni, /);
  });
  it('orders lanes by first start and leaves out degrees without years', () => {
    const t = buildTimeline(data, now);
    expect(t.lanes.map((l) => l.name)).toEqual(['Education', 'GradHub.ai', 'Health Canada', 'Tiger']);
    expect(t.lanes[0].bars).toEqual([{ key: 'msc', from: 2011, to: 2013.333 }]);
    expect([t.from, t.to]).toEqual([2011, 2027]);
  });
  it('grows the axis by itself in a new year', () => {
    expect(buildTimeline(data, new Date('2027-03-01T00:00:00Z')).to).toBe(2028);
  });
  it('links each item to its place, and older papers to their publishers', () => {
    const t = buildTimeline(data, now);
    expect(t.items.tiger.href).toBe('#tiger');
    expect(t.items.o1).toMatchObject({ href: 'https://example.org/a', cta: 'Open the paper' });
    expect(t.items.p1.detail).toBe('V, 2024');
    expect(t.items.o1.detail).toBe('W 2012');
  });
  it('stacks markers that would overlap', () => {
    expect(stack([0, 10, 30, 34], 23)).toEqual([0, 1, 0, 1]);
  });
  it('escapes titles', () => {
    expect(drawTimeline(buildTimeline(data, now), 'tiger', 900)).toContain('aria-label="P &lt;1&gt;"');
  });
});

describe('join graph', () => {
  it('writes the query for the chosen tables', () => {
    expect(sqlFor(new Set(['t', 'mc']))).toBe('SELECT COUNT(*)\nFROM title t,\n     movie_companies mc\nWHERE t.id = mc.movie_id;');
    expect(sqlFor(new Set(['t']))).toBe('SELECT COUNT(*)\nFROM title t;');
    expect(sqlFor(new Set())).toBe('Select a table to start a query.');
  });
  it('keeps only joins between chosen tables, in the matrix too', () => {
    const on = new Set(['t', 'cn', 'mc'] as const);
    expect(joinsAmong(on)).toHaveLength(2);
    expect(adjacency(on)).toEqual({ keys: ['t', 'mc', 'cn'], joined: [[0, 1, 0], [0, 0, 1], [0, 0, 0]] });
  });
  it('shows all seven tables as switches', () => {
    expect(drawGraph(new Set(['t'])).match(/role="button"/g)).toHaveLength(7);
  });
});

describe('cost model figure', () => {
  it('builds a left-deep plan with one join fewer than tables', () => {
    const tree = planTree(['t', 'mc', 'cn', 'mi']);
    expect(tree.filter((n) => n.inputs.length)).toHaveLength(3);
    expect(tree.at(-1)?.tables).toHaveLength(4);
  });
  it('leaves a lone table unchanged by message passing', () => {
    expect(tableEmbeddings(['t'])).toEqual({ t: [0.9, 0.2, 0.5, 0.3] });
  });
});
