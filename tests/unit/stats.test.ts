import { describe, expect, it } from 'vitest';
import { countProjects, industryYears } from '../../src/lib/stats';

describe('years in industry', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  const role = (start: string, end: string | null, academic?: boolean) => ({ start, end, academic });
  it('counts overlapping roles once and leaves gaps and academic roles out', () => {
    expect(industryYears([role('2020-01', '2021-12'), role('2021-01', '2022-06')], now)).toBe(2.5);
    expect(industryYears([role('2020-01', '2020-12'), role('2022-01', '2022-12')], now)).toBe(2);
    expect(industryYears([role('2020-01', '2020-12'), role('2010-01', '2019-12', true)], now)).toBe(1);
  });
  it('counts a current role, and one that ends later, up to this month', () => {
    expect(industryYears([role('2026-01', null)], now)).toBe(1);
    expect(industryYears([role('2026-01', '2030-01')], now)).toBe(1);
  });
});

describe('open source projects', () => {
  it('leaves out forks, private repositories and the website itself', () => {
    const repo = (name: string, more = {}) => ({ name, fork: false, private: false, ...more });
    expect(countProjects([repo('a'), repo('b'), repo('c', { fork: true }), repo('d', { private: true }), repo('smakamali.github.io')])).toBe(2);
  });
});
