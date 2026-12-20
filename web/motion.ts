// The site's motion system: melt-in headings, rising blocks, scroll-filled statements,
// heat-tile buttons and toasts.

const ARROW = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 11 11 3M5 3h6v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>';

/** Gives every `.btn[data-arrow]` its arrow tile. */
export function arrowTiles(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('.btn[data-arrow]').forEach(b => {
    if (!b.querySelector('.tile')) b.insertAdjacentHTML('beforeend', `<span class="tile" aria-hidden="true">${ARROW}</span>`);
  });
}

const splitWords = (el: HTMLElement) => {
  if (el.dataset.split) return [...el.querySelectorAll<HTMLElement>('.w')];
  el.dataset.split = '1';
  const words = (el.textContent ?? '').trim().split(/\s+/);
  el.setAttribute('aria-label', words.join(' '));
  el.textContent = '';
  return words.map((w, i) => {
    const s = document.createElement('span');
    s.className = 'w'; s.style.setProperty('--i', String(i)); s.textContent = w; s.setAttribute('aria-hidden', 'true');
    el.append(s, i < words.length - 1 ? ' ' : '');
    return s;
  });
};

/** [data-melt] headings melt in word by word; [data-rise] blocks rise in. */
export function reveals(root: ParentNode = document) {
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.2 });
  root.querySelectorAll<HTMLElement>('[data-melt]').forEach(el => { splitWords(el); io.observe(el); });
  root.querySelectorAll('[data-rise]').forEach(el => io.observe(el));
}

/** [data-fill] statements: words fill in from faint to solid as the block scrolls through the screen. */
export function scrollFill(root: ParentNode = document) {
  const blocks = [...root.querySelectorAll<HTMLElement>('[data-fill]')].map(el => ({ el, words: splitWords(el) }));
  let queued = false;
  const update = () => {
    queued = false;
    for (const { el, words } of blocks) {
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/** Button tiles heat from where the pointer is. */
export function heatButtons(root: ParentNode = document) {
  root.addEventListener('pointermove', e => {
    const t = ((e.target as HTMLElement).closest?.('.btn') as HTMLElement | null)?.querySelector<HTMLElement>('.tile');
    if (!t) return;
    const r = t.getBoundingClientRect(), pe = e as PointerEvent;
    t.style.setProperty('--x', `${((pe.clientX - r.left) / r.width) * 100}%`);
    t.style.setProperty('--y', `${((pe.clientY - r.top) / r.height) * 100}%`);
  });
}

let toastT = 0;
export function toast(msg: string) {
  let t = document.getElementById('toast');
  if (!t) {
    t = Object.assign(document.createElement('div'), { id: 'toast', role: 'status' });
    document.body.append(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = window.setTimeout(() => t!.classList.remove('on'), 2600);
}

export async function copyText(text: string, btn?: HTMLElement, done = 'Copied') {
  const label = btn?.querySelector('.txt') ?? btn;
  const was = label?.textContent ?? '';
  try { await navigator.clipboard.writeText(text); if (label) label.textContent = done; }
  catch { if (label) label.textContent = 'Copy blocked'; }
  if (label) setTimeout(() => (label.textContent = was), 1600);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
