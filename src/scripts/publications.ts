import { esc } from '../lib/text';
import { $, all, button } from './dom';

const box = $<HTMLInputElement>('q'), list = $('pubs'), order = $('ord');
const papers = all('.pub', list).map((el) => ({ el, type: el.dataset.type!, sort: Number(el.dataset.sort), text: el.textContent!.toLowerCase() }));
let type = 'all', newest = true;

function update() {
  const query = box.value.trim(), words = query.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  papers.sort((a, b) => (newest ? b.sort - a.sort : a.sort - b.sort));
  for (const p of papers) {
    const match = (type === 'all' || p.type === type) && words.every((w) => p.text.includes(w));
    p.el.hidden = !match;
    shown += +match;
  }
  list.append(...papers.map((p) => p.el));
  for (const b of all('#fil button')) b.setAttribute('aria-pressed', String(b.dataset.t === type));
  order.textContent = newest ? 'Newest first' : 'Oldest first';
  const where = [type !== 'all' && `type = '${type}'`, query && `text ILIKE '%${esc(query.replace(/'/g, "''"))}%'`].filter(Boolean);
  $('qsql').innerHTML = `<b>SELECT</b> * <b>FROM</b> publications${where.length ? ` <b>WHERE</b> ${where.join(' <b>AND</b> ')}` : ''} <b>ORDER BY</b> year <b>${newest ? 'DESC' : 'ASC'}</b>;`;
  $('cnt').textContent = shown ? `Showing ${shown} of ${papers.length}` : 'No publications match. Try another word or type.';
}

box.addEventListener('input', update);
$('fil').addEventListener('click', (e) => {
  const b = button(e);
  if (b) { type = b.dataset.t!; update(); }
});
order.addEventListener('click', () => { newest = !newest; update(); });
addEventListener('site:show-all-papers', () => { type = 'all'; box.value = ''; update(); });

/* abstracts, BibTeX and copying, for papers and patents */
async function act(e: Event) {
  const b = button(e);
  if (!b) return;
  if ('copy' in b.dataset) {
    try {
      await navigator.clipboard.writeText(b.previousElementSibling!.textContent!);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Select the text to copy it';
    }
    setTimeout(() => { b.textContent = 'Copy BibTeX'; }, 2000);
    return;
  }
  const panel = $(b.getAttribute('aria-controls')!);
  panel.hidden = !panel.hidden;
  b.setAttribute('aria-expanded', String(!panel.hidden));
}
list.addEventListener('click', act);
$('pats').addEventListener('click', act);
