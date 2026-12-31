import { CAPTION, PLANS, drawPairs, drawPlans, explain, type View } from '../lib/roq';
import { $, all, button } from './dom';

const svg = $<SVGSVGElement>('roq'), weight = $<HTMLInputElement>('k'), spread = $<HTMLInputElement>('sd');
let view: View = 'cons', examined = 1;

function draw() {
  const width = svg.clientWidth;
  if (!width) return;
  const k = Number(weight.value), sd = Number(spread.value);
  const plans = view === 'risk' ? PLANS.map((p, i) => (i ? p : { ...p, sd })) : PLANS;
  const { svg: inner, height } = drawPlans(plans, view, k, width);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.style.height = `${height}px`;
  svg.innerHTML = inner;
  $('kv').textContent = k.toFixed(1);
  $('sdv').textContent = String(sd);
  $('ps').textContent = explain(plans, view, k);
  $('pc').textContent = CAPTION[view];
  if (view === 'risk') $('pairs').innerHTML = drawPairs(plans, examined);
}

document.querySelector('[data-figure="roq"] .seg')!.addEventListener('click', (e) => {
  const b = button(e);
  if (!b) return;
  view = b.dataset.v as View;
  for (const x of all('[data-figure="roq"] .seg button')) x.setAttribute('aria-pressed', String(x === b));
  $('vc').hidden = view !== 'cons';
  $('vr').hidden = view !== 'risk';
  draw();
});
$('pk').addEventListener('click', (e) => {
  const b = button(e);
  if (!b) return;
  examined = Number(b.dataset.p);
  for (const x of all('#pk button')) x.setAttribute('aria-pressed', String(x === b));
  draw();
});
weight.addEventListener('input', draw);
spread.addEventListener('input', draw);
new ResizeObserver(draw).observe(svg);
