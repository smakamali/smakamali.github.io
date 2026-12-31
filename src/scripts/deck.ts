import { $, all } from './dom';

/* Research carousel. The browser does the sideways scrolling; this adds the arrows, the dots and a height that fits the card. */
const deck = $('deck'), previous = $<HTMLButtonElement>('dp'), next = $<HTMLButtonElement>('dx');
const slides = all('.slide', deck), dots = all<HTMLButtonElement>('#dd button');
let current = 0, run = 0;

const fit = () => { deck.style.height = `${slides[current].offsetHeight}px`; };
const place = (i: number) => Math.min(slides[i].offsetLeft - slides[0].offsetLeft, deck.scrollWidth - deck.clientWidth);

function show(i: number) {
  if (i === current) return;
  current = i;
  previous.disabled = i === 0;
  next.disabled = i === slides.length - 1;
  dots.forEach((d, j) => { if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
  $('dn').textContent = `${i + 1} of ${slides.length}`;
  fit();
  // coming from far down a tall card, a short one would end above the screen: start at its top instead
  const top = deck.getBoundingClientRect().top;
  if (top + slides[i].offsetHeight < innerHeight / 2) scrollBy({ top: top - 130, behavior: 'instant' });
}

/** Moves by hand, because browsers drop their own smooth scrolling when the computer has animations off (see glide.ts). */
function go(i: number) {
  if (i < 0 || i >= slides.length) return;
  const mine = ++run, from = deck.scrollLeft, began = performance.now();
  deck.style.scrollSnapType = 'none';
  const step = (now: number) => {
    if (mine !== run) return;
    const t = Math.min(1, Math.max(0, now - began) / 420);
    deck.scrollLeft = from + (place(i) - from) * (1 - (1 - t) ** 3);
    if (t < 1) requestAnimationFrame(step);
    else deck.style.scrollSnapType = '';
  };
  requestAnimationFrame(step);
}
for (const type of ['wheel', 'touchstart', 'pointerdown']) deck.addEventListener(type, () => { run++; deck.style.scrollSnapType = ''; }, { passive: true });

deck.addEventListener('scroll', () => {
  const off = slides.map((_, i) => Math.abs(place(i) - deck.scrollLeft));
  show(off.indexOf(Math.min(...off)));
}, { passive: true });
previous.addEventListener('click', () => go(current - 1));
next.addEventListener('click', () => go(current + 1));
dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
// the visible edge of a neighbour works like an arrow
slides.forEach((s, i) => s.addEventListener('click', () => { if (i !== current) go(i); }));

const size = new ResizeObserver(fit);
slides.forEach((s) => size.observe(s));
// after a change of width, stay on the same card
let width = deck.clientWidth;
new ResizeObserver(() => {
  if (deck.clientWidth === width) return;
  width = deck.clientWidth;
  deck.scrollLeft = place(current);
}).observe(deck);
