import { esc } from '../lib/text';
import { $, all, reveal } from './dom';
import { glide } from './glide';

type Entry = { title: string; kind: string; id: string; text: string };
const dialog = $<HTMLDialogElement>('dlg'), box = $<HTMLInputElement>('find'), results = $('res');
let index: Entry[] | null = null, hits: Entry[] = [], current = 0;

/** Built from the page itself on first use, so there is nothing to keep in step. */
function build(): Entry[] {
  const from = (selector: string, kind: (el: HTMLElement) => string, id: (el: HTMLElement) => string) =>
    all(selector).map((el) => ({ title: el.querySelector('h2, h3')!.textContent!, kind: kind(el), id: id(el), text: el.textContent! }));
  return [
    ...from('main > section', () => 'Section', (el) => el.id).map((s) => ({ ...s, text: '' })),
    ...from('#pubs .pub', (el) => `${el.dataset.type}, ${el.querySelector('.yr')!.firstChild!.textContent}`, (el) => el.id),
    ...from('#pats .pub', () => 'Patent', (el) => el.id),
    ...from('#projects .card', () => 'Project', () => 'projects'),
    ...from('.role', (el) => el.querySelector('.co')!.textContent!, (el) => el.id),
    ...from('.deg', () => 'Education', () => 'education'),
    ...from('.post', () => 'Blog post', () => 'blog'),
  ];
}

function draw() {
  index ??= build();
  const words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
  const inTitle = (e: Entry) => +words.every((w) => e.title.toLowerCase().includes(w));
  hits = index.filter((e) => words.every((w) => `${e.title} ${e.kind} ${e.text}`.toLowerCase().includes(w)));
  if (words.length) hits.sort((a, b) => inTitle(b) - inTitle(a));
  current = Math.max(0, Math.min(current, hits.length - 1));
  results.innerHTML = hits.map((e, i) => `<li role="option" id="hit-${i}" data-i="${i}" aria-selected="${i === current}">${esc(e.title)}<small>${esc(e.kind)}</small></li>`).join('')
    || '<li role="option" aria-disabled="true" aria-selected="false">No results</li>';
  if (hits.length) box.setAttribute('aria-activedescendant', `hit-${current}`);
  else box.removeAttribute('aria-activedescendant');
  results.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
}

function show() {
  if (dialog.open) return;
  if (!document.querySelector('main > section')) { location.href = '/'; return; }
  box.value = '';
  current = 0;
  dialog.showModal();
  draw();
}

function go(i: number) {
  if (!hits[i]) return;
  dialog.close();
  const target = reveal(hits[i].id);
  if (target) glide(target);
}

$('open').addEventListener('click', show);
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); }
});
box.addEventListener('input', () => { current = 0; draw(); });
box.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault(); // closing gives focus back to the Search button, which this same key press would click
    return go(current);
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const n = hits.length || 1;
  current = (current + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
  draw();
});
results.addEventListener('click', (e) => {
  const li = (e.target as Element).closest<HTMLElement>('[data-i]');
  if (li) go(Number(li.dataset.i));
});
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
