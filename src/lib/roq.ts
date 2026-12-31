/** Two ways to choose a query plan under uncertainty, after sections 3.3.1 and 3.3.2 of the Roq paper. */
export type Plan = { name: string; mean: number; sd: number };
export type View = 'cons' | 'risk';

/** Illustrative numbers, not measurements. */
export const PLANS: Plan[] = [
  { name: 'Plan A', mean: 46, sd: 28 },
  { name: 'Plan B', mean: 52, sd: 7 },
  { name: 'Plan C', mean: 68, sd: 8 },
  { name: 'Plan D', mean: 76, sd: 15 },
];

/** Standard normal CDF (Abramowitz and Stegun 7.1.26). */
const phi = (z: number): number => {
  const t = 1 / (1 + (0.3275911 * Math.abs(z)) / Math.SQRT2);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erf = 1 - poly * Math.exp((-z * z) / 2);
  return z < 0 ? (1 - erf) / 2 : (1 + erf) / 2;
};

/** Chance that plan `a` costs more than plan `b`. */
export const risk = (a: Plan, b: Plan): number => phi((a.mean - b.mean) / Math.hypot(a.sd, b.sd));

/** Average chance that plan `i` costs more than each alternative. */
export const suboptimality = (i: number, plans: Plan[]): number =>
  plans.reduce((sum, p, j) => (j === i ? sum : sum + risk(plans[i], p)), 0) / (plans.length - 1);

const score = (plans: Plan[], view: View, k: number): number[] =>
  plans.map((p, i) => (view === 'risk' ? suboptimality(i, plans) : p.mean + k * p.sd));

/** Index of the plan with the lowest score. */
export const choose = (plans: Plan[], view: View, k: number): number => {
  const s = score(plans, view, k);
  return s.indexOf(Math.min(...s));
};

const percent = (v: number) => `${Math.round(v * 100)}%`;
const bell = (v: number, p: { mean: number; sd: number }) => Math.exp(-((v - p.mean) ** 2) / (2 * p.sd ** 2));

export function drawPlans(plans: Plan[], view: View, k: number, width: number): { svg: string; height: number } {
  const risky = view === 'risk';
  const left = 62, right = risky ? 64 : 8, row = 66, top = risky ? 22 : 12, max = 130;
  const height = top + row * plans.length + 34;
  const x = (v: number) => +(left + (Math.max(0, v) / max) * (width - left - right)).toFixed(1);
  const scores = score(plans, view, k);
  const best = choose(plans, view, k);
  const rows = plans.map((p, i) => {
    const y = top + row * (i + 1) - 6;
    const h = Math.min(56, (7 * 52) / p.sd);
    let curve = '';
    for (let v = 0; v <= max; v++) curve += `${v ? 'L' : 'M'}${x(v)} ${(y - h * bell(v, p)).toFixed(1)}`;
    const won = i === best;
    const line = won ? '--mark' : i === 0 ? '--warm' : '--ctl';
    const mark = risky
      ? `<text x="${width}" y="${y - 10}" text-anchor="end" class="${won ? 'hi' : ''}" style="font-size:17px">${percent(scores[i])}</text>`
      : `<line x1="${x(scores[i])}" x2="${x(scores[i])}" y1="${y - 40}" y2="${y + 4}" stroke="var(${won ? '--acc' : '--mut'})" stroke-width="3"/>`;
    return `<path d="${curve}L${x(max)} ${y}L${x(0)} ${y}Z" fill="var(${won ? '--mark' : '--well'})" fill-opacity="${won ? 0.55 : 1}"/>`
      + `<path d="${curve}" fill="none" stroke="var(${line})" stroke-width="2"/>`
      + `<line x1="${x(0)}" x2="${x(max)}" y1="${y}" y2="${y}" stroke="var(--line)"/>${mark}`
      + `<text x="0" y="${y - 18}" class="${won ? 'hi' : ''}">${p.name}</text>`
      + (won ? `<text x="0" y="${y - 1}" style="fill:var(--acc)">chosen</text>` : '');
  });
  const axis = `<text x="${left}" y="${height - 6}">0</text><text x="${(left + width - right) / 2}" y="${height - 6}" text-anchor="middle">predicted cost</text>`
    + (risky ? `<text x="${width}" y="12" text-anchor="end">risk</text>` : '');
  return { svg: rows.join('') + axis, height };
}

/** One row per alternative: the distribution of the cost difference and the chance of being worse. */
export function drawPairs(plans: Plan[], examined: number): string {
  const w = 220, half = 90;
  const x = (v: number) => ((v + half) / (2 * half)) * w;
  const me = plans[examined];
  const rows = plans.map((p, j) => {
    if (j === examined) return '';
    const diff = { mean: me.mean - p.mean, sd: Math.hypot(me.sd, p.sd) };
    let curve = '', worse = '';
    for (let v = -half; v <= half; v += 2) {
      const at = `${x(v).toFixed(1)} ${(36 - 32 * bell(v, diff)).toFixed(1)}`;
      curve += (curve ? 'L' : 'M') + at;
      if (v >= 0) worse += (worse ? 'L' : 'M') + at;
    }
    return `<div class="pr"><span>costs more than ${p.name}</span><svg viewBox="0 0 ${w} 40" preserveAspectRatio="none" aria-hidden="true">`
      + `<path d="${worse}L${w} 36L${x(0)} 36Z" fill="var(--warm)" fill-opacity=".75"/>`
      + `<path d="${curve}" fill="none" stroke="var(--ctl)" stroke-width="2" vector-effect="non-scaling-stroke"/>`
      + `<line x1="${x(0)}" x2="${x(0)}" y1="2" y2="38" stroke="var(--ink)" vector-effect="non-scaling-stroke"/></svg><b>${percent(risk(me, p))}</b></div>`;
  });
  return `${rows.join('')}<div class="pr av"><span>Average: the risk of choosing ${me.name}</span><b>${percent(suboptimality(examined, plans))}</b></div>`;
}

export function explain(plans: Plan[], view: View, k: number): string {
  const best = choose(plans, view, k);
  const name = plans[best].name;
  if (view === 'risk') {
    return best === 0
      ? 'Plan A wins. Its prediction is now certain enough that it is the least likely to turn out worse than the others.'
      : `${name} wins. Plan A has the lowest predicted cost, but it is more likely to turn out worse than the alternatives.`;
  }
  return best === 0
    ? 'Plan A wins because it has the lowest cost at this weight, even though its prediction is the least certain.'
    : `${name} wins. It looks slightly more expensive than Plan A, but its cost is far more certain.`;
}

export const CAPTION: Record<View, string> = {
  risk: 'The risk of a plan is the average chance that it costs more than each alternative. In the small curves, the line marks equal cost and the amber area is where the examined plan costs more. Illustrative numbers.',
  cons: "Each curve is one plan's predicted cost: the wider the curve, the less certain the prediction. The vertical mark is the cost used to choose, which is the prediction plus the weight times its standard deviation. Illustrative numbers.",
};
