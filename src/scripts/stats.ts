import { all } from './dom';

/* The score cards wait at zero and count up once, when they have been on screen for a moment.
   This also runs for visitors with reduced motion, at Amin's request. */
const WAIT = 250, LENGTH = 1100;
const list = document.querySelector('.stats');
const numbers = all('.stats [data-count]').map((el) => ({ el, target: Number(el.dataset.count) }));
const show = (share: number) => { for (const { el, target } of numbers) el.textContent = String(Math.round(target * share)); };

if (list) {
  show(0);
  let timer = 0;
  const run = () => {
    seen.disconnect();
    const begin = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begin) / LENGTH));
      show(1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver((entries) => {
    clearTimeout(timer);
    // several positions can arrive together; the last one is current
    if (entries[entries.length - 1].isIntersecting) timer = window.setTimeout(run, WAIT);
  }, { threshold: 0.3 });
  seen.observe(list);
  addEventListener('beforeprint', () => show(1));
}
