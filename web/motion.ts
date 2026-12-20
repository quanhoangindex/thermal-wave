// The site's motion system: melt-in reveals, heat buttons, toasts.

/** Splits [data-melt] headings into words and melts each in when it scrolls into view. */
export function meltReveals(root: ParentNode = document) {
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.25 });
  root.querySelectorAll<HTMLElement>('[data-melt]').forEach(el => {
    if (!el.dataset.split) {
      el.dataset.split = '1';
      const words = (el.textContent ?? '').trim().split(/\s+/);
      el.setAttribute('aria-label', words.join(' '));
      el.textContent = '';
      words.forEach((w, i) => {
        const s = document.createElement('span');
        s.className = 'w'; s.style.setProperty('--i', String(i)); s.textContent = w; s.setAttribute('aria-hidden', 'true');
        el.append(s, i < words.length - 1 ? ' ' : '');
      });
    }
    io.observe(el);
  });
  root.querySelectorAll('[data-rise]').forEach(el => io.observe(el));
}

/** Heat buttons: the bloom inside follows the pointer. */
export function heatButtons(root: ParentNode = document) {
  root.addEventListener('pointermove', e => {
    const b = (e.target as HTMLElement).closest?.('.btn') as HTMLElement | null;
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${(e as PointerEvent).clientX - r.left}px`);
    b.style.setProperty('--y', `${(e as PointerEvent).clientY - r.top}px`);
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
  const label = btn?.textContent ?? '';
  try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = done; }
  catch { if (btn) btn.textContent = 'Copy blocked'; }
  if (btn) setTimeout(() => (btn.textContent = label), 1600);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
