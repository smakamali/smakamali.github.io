import { BEGIN, QUESTIONS, drawConcepts, drawVectors, explain, listContext, retrieve, type Mode } from '../lib/rag';
import { $, all, button } from './dom';

const passages = $<HTMLInputElement>('rk'), steps = $<HTMLInputElement>('rh');
const vectors = document.querySelector('#rv svg')!, concepts = document.querySelector('#rg svg')!;
let { question, mode } = BEGIN;

function draw() {
  const k = Number(passages.value), hops = Number(steps.value);
  const found = retrieve(question, mode, k, hops);
  $('rb').dataset.mode = mode;
  $('rv').hidden = mode === 'graph';
  $('rg').hidden = mode === 'vector';
  vectors.innerHTML = drawVectors(question, k);
  concepts.innerHTML = drawConcepts(question, hops);
  $('rkv').textContent = String(k);
  $('rhv').textContent = String(hops);
  $('rl').innerHTML = listContext(found);
  $('rs').textContent = explain(question, found);
}

/** One pressed button per group. */
const choose = (group: string, pick: (b: HTMLButtonElement) => void) => {
  const box = document.querySelector<HTMLElement>(`[data-figure="rag"] ${group}`)!;
  box.addEventListener('click', (e) => {
    const b = button(e);
    if (!b) return;
    for (const x of all('button', box)) x.setAttribute('aria-pressed', String(x === b));
    pick(b);
  });
};
choose('.qs', (b) => { question = QUESTIONS.find((q) => q.id === b.dataset.q)!; draw(); });
choose('#rm', (b) => { mode = b.dataset.m as Mode; draw(); });
choose('#rt', (b) => { for (const x of all('.bars')) x.hidden = x.id !== `r-${b.dataset.t}`; });
passages.addEventListener('input', draw);
steps.addEventListener('input', draw);
