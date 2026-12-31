/**
 * Scrolls smoothly to a part of the page. Written by hand because browsers switch their own smooth
 * scrolling off when the computer has animations turned off, and Amin wants it in that case too.
 */
let run = 0;
const stop = () => { run++; };
for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, stop, { passive: true, capture: true });

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** On arrival the Tab key and screen readers continue from the target, as after a plain link; not when the visitor scrolls away on the way there. */
export function glide(target: HTMLElement): void {
  const mine = ++run;
  const from = scrollY, began = performance.now();
  const margin = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  // measured on every frame, because figures can still change height as they come into view
  const goal = () => Math.max(0, Math.min(scrollY + target.getBoundingClientRect().top - margin, document.documentElement.scrollHeight - innerHeight));
  const time = Math.min(1000, 450 + Math.abs(goal() - from) * 0.08);
  const step = (now: number) => {
    if (mine !== run) return;
    const t = Math.min(1, Math.max(0, now - began) / time);
    scrollTo({ top: from + (goal() - from) * ease(t), behavior: 'instant' });
    if (t < 1) requestAnimationFrame(step);
    else {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  };
  requestAnimationFrame(step);
}
