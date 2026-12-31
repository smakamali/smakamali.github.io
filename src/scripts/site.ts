import { $, all, reveal } from './dom';
import { glide } from './glide';
import './deck';
import './stats';

const root = document.documentElement;

/* header: slimmer and translucent once the page is scrolled */
const top = document.querySelector('.top')!;
const slim = () => top.classList.toggle('slim', scrollY > 24);
addEventListener('scroll', slim, { passive: true });
slim();

/* menu on narrow screens */
const menu = $('menu'), menuButton = $('mb');
const setMenu = (open: boolean) => {
  menu.classList.toggle('show', open);
  menuButton.setAttribute('aria-expanded', String(open));
};
menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('show')));
menu.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !menu.classList.contains('show')) return;
  setMenu(false);
  menuButton.focus();
});

/* light and dark; the saved choice is applied by the inline script in <head> */
const mode = $('mode');
const label = () => {
  const other = root.dataset.mode === 'dark' ? 'light' : 'dark';
  mode.textContent = other === 'light' ? 'Light' : 'Dark';
  mode.setAttribute('aria-label', `Switch to ${other} mode`);
};
mode.addEventListener('click', () => {
  root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
  try { localStorage.mode = root.dataset.mode; } catch { /* private browsing */ }
  label();
});
label();

/* the mail link gets its address on first hover, focus, touch or click, so crawlers never see it in the source */
const address = () => [...atob('bW9jLmlsYW1ha25pbWFAdGNhdG5vYzpvdGxpYW0=')].reverse().join('');
for (const link of all<HTMLAnchorElement>('[data-mail]')) {
  for (const type of ['pointerenter', 'focus', 'touchstart', 'click']) {
    link.addEventListener(type, () => { link.href = address(); }, { passive: true });
  }
}

/* links within the page glide there; a paper or role that is filtered out or closed is brought back first */
addEventListener('click', (e) => {
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]:not(.skip)');
  if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const target = reveal(link.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  // the address changes before the page moves, so that Back returns to where the visitor was
  if (location.hash !== link.hash) {
    try { history.pushState(null, '', link.hash); } catch { /* not allowed inside some preview frames */ }
  }
  glide(target);
});
if (location.hash) reveal(location.hash.slice(1))?.scrollIntoView();

/* mark the section being read in the menu */
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const link = document.querySelector(`.top nav a[href="#${e.target.id}"]`);
    if (e.isIntersecting) link?.setAttribute('aria-current', 'true');
    else link?.removeAttribute('aria-current');
  }
}, { rootMargin: '-40% 0px -60%' });
all('main > section').forEach((s) => seen.observe(s));

/* open all roles */
const roles = all<HTMLDetailsElement>('.role'), openAll = $('allr');
if (openAll) {
  const allOpen = () => roles.every((r) => r.open);
  const update = () => {
    openAll.textContent = allOpen() ? 'Close all roles' : 'Open all roles';
    openAll.setAttribute('aria-expanded', String(allOpen()));
  };
  openAll.addEventListener('click', () => {
    const open = !allOpen();
    for (const r of roles) r.open = open;
    update();
  });
  for (const r of roles) r.addEventListener('toggle', update);
}

/* interactive figures and the publication list load when they come near the screen */
const loaders: Record<string, () => Promise<unknown>> = {
  timeline: () => import('./timeline'),
  roq: () => import('./roq'),
  joingraph: () => import('./joingraph'),
  rag: () => import('./rag'),
};
const near = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    near.unobserve(e.target);
    const box = e.target as HTMLElement;
    for (const figure of box.dataset.figure ? [box] : all('[data-figure]', box)) {
      void loaders[figure.dataset.figure!]().then(() => { figure.dataset.ready = ''; });
    }
  }
}, { rootMargin: '800px 0px' });
// cards that wait beside the visible one never count as near, so the whole carousel is watched instead
all('[data-figure]').forEach((f) => near.observe(f.closest('.deck') ?? f));
if ($('pubs')) void import('./publications');
