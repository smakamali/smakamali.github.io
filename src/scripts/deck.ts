import { $, all } from './dom';

/* Research carousel. The browser does the sideways scrolling; this adds the arrows, the dots and a height that fits the card. */
function start(deck: HTMLElement) {
  const previous = $('dp'), next = $('dx'), slides = all('.slide', deck), dots = all('#dd button');
  let current = -1, goal = -1, run = 0; // goal: the card an arrow is still moving to

  const fit = () => { deck.style.height = `${slides[current].offsetHeight}px`; };
  const place = (i: number) => slides[i].offsetLeft - slides[0].offsetLeft;
  const nearest = () => {
    const off = slides.map((_, i) => Math.abs(place(i) - deck.scrollLeft));
    return off.indexOf(Math.min(...off));
  };

  function show(i: number) {
    if (i === current) return;
    current = i;
    // aria-disabled instead of disabled, so that the arrow just pressed keeps the focus
    previous.setAttribute('aria-disabled', String(i === 0));
    next.setAttribute('aria-disabled', String(i === slides.length - 1));
    dots.forEach((d, j) => { if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    // the Tab key skips the cards that are out of sight
    slides.forEach((s, j) => { s.inert = j !== i; });
    $('dn').textContent = `${i + 1} of ${slides.length}`;
    fit();
  }

  /** Moves by hand, because browsers drop their own smooth scrolling when the computer has animations off (see glide.ts). */
  function go(i: number) {
    if (i < 0 || i >= slides.length) return;
    goal = i;
    const mine = ++run, from = deck.scrollLeft, began = performance.now();
    deck.style.scrollSnapType = 'none';
    const step = (now: number) => {
      if (mine !== run) return;
      const t = Math.min(1, Math.max(0, now - began) / 420);
      deck.scrollLeft = from + (place(i) - from) * (1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step);
      else {
        deck.style.scrollSnapType = '';
        goal = -1;
      }
    };
    requestAnimationFrame(step);
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown']) deck.addEventListener(type, () => { run++; goal = -1; deck.style.scrollSnapType = ''; }, { passive: true });

  // right away, before site.ts scrolls to a linked section; the browser may also have put an earlier position back
  show(nearest());

  deck.addEventListener('scroll', () => {
    const before = current;
    show(nearest());
    if (current === before) return;
    // coming from far down a tall card, a short one would end above the screen: start at its top instead
    const { top } = deck.getBoundingClientRect();
    if (top < 0 && top + slides[current].offsetHeight < innerHeight / 2) scrollBy({ top: top - 130, behavior: 'instant' });
  }, { passive: true });
  previous.addEventListener('click', () => go((goal < 0 ? current : goal) - 1));
  next.addEventListener('click', () => go((goal < 0 ? current : goal) + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));

  const size = new ResizeObserver(fit);
  slides.forEach((s) => size.observe(s));
  // after a change of width, stay on the same card
  let width = deck.clientWidth;
  new ResizeObserver(() => {
    if (deck.clientWidth === width) return;
    width = deck.clientWidth;
    deck.scrollLeft = place(current);
  }).observe(deck);
}

// the page for unknown addresses has no carousel
const found = document.getElementById('deck');
if (found) start(found);
