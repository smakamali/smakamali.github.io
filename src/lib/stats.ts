type Role = { start: string; end: string | null; academic?: boolean };
type Repository = { name: string; fork: boolean; private: boolean };

const months = (month: string): number => {
  const [y, m] = month.split('-').map(Number);
  return y * 12 + m - 1;
};

/** Years worked outside academia: overlapping roles count once, gaps do not count. */
export function industryYears(roles: Role[], now: Date): number {
  const today = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const worked = new Set<number>();
  for (const r of roles) {
    if (r.academic) continue;
    const last = Math.min(today, r.end ? months(r.end) : today);
    for (let m = months(r.start); m <= last; m++) worked.add(m);
  }
  return worked.size / 12;
}

/** Public repositories, without forks and the website itself. */
export const countProjects = (repos: Repository[]): number =>
  repos.filter((r) => !r.fork && !r.private && !r.name.endsWith('.github.io')).length;
