import { SAY, drawModel } from '../lib/architecture';
import { START, drawGraph, drawMatrix, sqlFor, type Table } from '../lib/joingraph';
import { $, all, button } from './dom';

/* join graph; the cost model figure below it uses the same tables */
const graph = $<SVGSVGElement>('graph'), tree = $<SVGSVGElement>('tree'), move = $<HTMLButtonElement>('mv');
const on = new Set<Table>(START);
let step = 1, filterAt = 0;

function drawArchitecture() {
  const width = tree.clientWidth;
  if (!width) return;
  const m = drawModel(on, step, filterAt, width);
  $('emb').innerHTML = m.tables;
  $('qe').innerHTML = m.query;
  $('pe').innerHTML = m.plan;
  $('ce').innerHTML = m.both;
  $('out').innerHTML = m.output;
  tree.innerHTML = m.tree;
  tree.setAttribute('viewBox', `0 0 ${width} ${m.treeHeight || 1}`);
  tree.style.height = `${m.treeHeight}px`;
  tree.setAttribute('aria-label', m.treeLabel);
  move.hidden = !(step === 2 && m.joins > 1);
}

function toggle(e: Event) {
  const node = (e.target as Element).closest<SVGGElement>('[data-k]');
  if (!node) return;
  const k = node.dataset.k as Table;
  if (!on.delete(k)) on.add(k);
  graph.innerHTML = drawGraph(on);
  graph.querySelector<SVGGElement>(`[data-k="${k}"]`)!.focus();
  $('sq').textContent = sqlFor(on);
  $('mat').innerHTML = drawMatrix(on);
  $('mat').style.gridTemplateColumns = `repeat(${on.size + 1},27px)`;
  filterAt = 0;
  drawArchitecture();
}
graph.addEventListener('click', toggle);
graph.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  toggle(e);
});

$('st').addEventListener('click', (e) => {
  const b = button(e);
  if (!b) return;
  step = Number(b.dataset.s);
  for (const x of all('#st button')) x.setAttribute('aria-pressed', String(x === b));
  for (const x of all('.flow .box')) x.classList.toggle('on', x.dataset.b!.split(' ').includes(String(step)));
  $('as').textContent = SAY[step];
  drawArchitecture();
});
move.addEventListener('click', () => { filterAt++; drawArchitecture(); });
new ResizeObserver(drawArchitecture).observe(tree);
