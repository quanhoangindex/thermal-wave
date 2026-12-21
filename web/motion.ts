// The site's motion system: melt-in headings, rising blocks, scroll-filled statements,
// heat-tile buttons and toasts.

const ARROW = '<svg class="head" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 11 11 3M5 3h6v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>';

const SMILE = '<svg class="smile" viewBox="0 0 24 24" aria-hidden="true"><g class="eyes"><ellipse class="eye" cx="8.5" cy="9.5" rx="1.6" ry="2" fill="currentColor"/><ellipse class="eye" cx="15.5" cy="9.5" rx="1.6" ry="2" fill="currentColor"/></g><path class="mouth" d="M7 14.5c2.8 3.2 7.2 3.2 10 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const SPARKS = '<span class="sparks" aria-hidden="true"><i></i><i></i><i></i></span>';

/** Puts a label into a button's rolling strip: a hidden copy above, the real label below. */
export function setLabel(btn: HTMLElement, text: string) {
  const roll = btn.querySelector('.roll');
  if (!roll) { (btn.querySelector('.txt') ?? btn).textContent = text; return; }
  roll.innerHTML = '';
  const copy = Object.assign(document.createElement('span'), { textContent: text });
  copy.setAttribute('aria-hidden', 'true');
  roll.append(copy, Object.assign(document.createElement('span'), { textContent: text }));
}
const labelOf = (btn: HTMLElement) => (btn.querySelector('.roll > span:last-child') ?? btn.querySelector('.txt') ?? btn).textContent ?? '';

/** Sets up every `.btn`: the rolling label, and for `[data-arrow]` the ember tile with its arrow, sparks and,
 *  on primary (paper) buttons, the face. */
export function arrowTiles(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('.btn').forEach(b => {
    if (b.dataset.ready) return;
    b.dataset.ready = '1';
    let txt = b.querySelector<HTMLElement>('.txt');
    if (!txt) {                                   // plain buttons: wrap their text
      txt = Object.assign(document.createElement('span'), { className: 'txt' });
      txt.textContent = b.textContent?.trim() ?? '';
      b.textContent = '';
      b.append(txt);
    }
    const label = txt.textContent?.trim() ?? '';
    txt.innerHTML = '<span class="roll"></span>';
    setLabel(b, label);
    if (b.hasAttribute('data-arrow') && !b.querySelector('.tile')) {
      // primary: paper buttons, and every link into the playground, smile; the rest keep their arrow
      const paper = !b.matches('.ghost, .dark, .hot') && (b.matches('.light') || !!b.closest('[data-theme=ink], [data-theme=heat]'));
      const primary = paper || /playground/.test(b.getAttribute('href') ?? '');
      b.classList.toggle('face', primary);
      b.insertAdjacentHTML('afterbegin', SPARKS);
      b.insertAdjacentHTML('beforeend', `<span class="tile" aria-hidden="true">${ARROW}${primary ? SMILE : ''}</span>`);
    }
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

/** Kept for compatibility: buttons no longer track the pointer. */
export function heatButtons(_root: ParentNode = document) {}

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
  const was = btn ? labelOf(btn) : '';
  try { await navigator.clipboard.writeText(text); if (btn) setLabel(btn, done); }
  catch { if (btn) setLabel(btn, 'Copy blocked'); }
  if (btn) setTimeout(() => setLabel(btn, was), 1600);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
