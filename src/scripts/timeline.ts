import { drawDetail, drawTimeline, type Timeline } from '../lib/timeline';
import { $ } from './dom';

const host = $('tl'), detail = $('ts');
const data: Timeline = JSON.parse($('timeline-data').textContent!);
let selected = host.closest<HTMLElement>('figure')!.dataset.first!, width = 0;

const draw = () => { host.innerHTML = drawTimeline(data, selected, host.querySelector('.trk')!.clientWidth); };
host.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-e]');
  if (!b) return;
  selected = b.dataset.e!;
  draw();
  detail.innerHTML = drawDetail(data.items[selected]);
  host.querySelector<HTMLElement>(`[data-e="${selected}"]`)!.focus({ preventScroll: true });
});
new ResizeObserver(() => {
  if (host.clientWidth === width) return;
  width = host.clientWidth;
  draw();
}).observe(host);
