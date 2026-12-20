import { thermalWave, presets, type PresetName, type ThermalWaveOptions } from '../src';
import { SITE } from './config';
import { reveals, scrollFill, arrowTiles, toast, copyText } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const mobile = () => innerWidth < 900;

// ---------- links from config
for (const id of ['ghNav', 'ghFoot', 'ghStar']) $<HTMLAnchorElement>(id).href = SITE.github;
for (const id of ['coffeeBtn', 'coffeeFoot']) $<HTMLAnchorElement>(id).href = SITE.coffee;
$<HTMLAnchorElement>('licFoot').href = `${SITE.github}/blob/main/LICENSE`;

// ---------- the heat field behind the page. Only heat sections let it show; it stops drawing behind solid ones.
const CUP = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M74 62c-9-11 9-19 0-31"/><path d="M100 58c-9-11 9-19 0-31"/><path d="M126 62c-9-11 9-19 0-31"/></g><path fill="#fff" d="M44 80h112l-10 64a24 24 0 0 1-24 20H78a24 24 0 0 1-24-20z"/><path fill="none" stroke="#fff" stroke-width="11" d="M152 94h9a16 16 0 0 1 0 32h-13"/><rect x="30" y="172" width="140" height="10" rx="5" fill="#fff"/></svg>`);
let heroText = 'THERMAL\nWAVE';
// the title sits in the content columns, right of the rail, like a display headline
const heroFit = () => (mobile() ? { x: 0.5, y: 0.25, width: 0.92, height: 0.3 } : { x: 0.665, y: 0.42, width: 0.6, height: 0.6 });
const cupFit = () => (mobile() ? { x: 0.5, y: 0.26, width: 0.6, height: 0.34 } : { x: 0.75, y: 0.5, width: 0.36, height: 0.56 });
const MIX = ['#0b0620', '#3a0f4f', '#a3123f', '#ff4a1c', '#ff9a4d', '#ffe0b8'];
const MODES: Record<string, () => ThermalWaveOptions> = {
  field: () => ({ text: '', image: null, palette: MIX, backgroundHeat: 0.47, warp: 1.5 }),
  title: () => ({ text: heroText, image: null, palette: 'stage', warp: 1.3, variant: 'outline', textHeat: 0.47, halo: 1, backgroundHeat: 0.74, fit: heroFit() }),
  cup: () => ({ image: CUP, palette: 'stage', warp: 1.3, variant: 'filled', textHeat: 0.95, halo: 0.7, backgroundHeat: 0.7, fit: cupFit() }),
};
const bg = thermalWave($<HTMLCanvasElement>('bg'), { preset: 'stage', fontFamily: 'Unbounded', fontWeight: 900, cursorHeat: 0.6, ...MODES.title() });
// Use cases slides over Presets, so for the moment both show it carries its own field. It only draws while in view.
const bg2 = thermalWave($<HTMLCanvasElement>('bg2'), { preset: 'stage', cursorHeat: 0.6, reveal: false, paused: true, ...MODES.field() });

// ---------- stacking: every section slides over the one before. A section taller than the screen
// scrolls through first, then holds; --stick is how far above the top it holds.
const sections = [...document.querySelectorAll<HTMLElement>('main > section')];
const stack = () => sections.forEach(sec => sec.style.setProperty('--stick', `${Math.min(0, innerHeight - sec.offsetHeight)}px`));
new ResizeObserver(stack).observe(document.querySelector('main')!);
stack();

// What is actually visible of a section: its box, minus whatever the sections after it already cover.
const visibleHeight = (sec: HTMLElement) => {
  const r = sec.getBoundingClientRect();
  let bottom = Math.min(r.bottom, innerHeight);
  for (let n = sec.nextElementSibling as HTMLElement | null; n; n = n.nextElementSibling as HTMLElement | null) {
    const t = n.getBoundingClientRect().top;
    if (t < bottom) bottom = Math.max(r.top, t);
  }
  return Math.max(0, bottom - Math.max(0, r.top));
};

// ---------- the heat field moves into whichever heat section is showing (that section clips it),
// and stops drawing when none is.
const bgCanvas = $<HTMLCanvasElement>('bg');
const usesSec = $('uses');
const heatSecs = sections.filter(sec => sec.dataset.show);
let mode = '', home: HTMLElement | null = null;
const nav = $('nav');
const onScroll = () => {
  let best: HTMLElement | null = null, bestH = 0;
  for (const sec of heatSecs) { const h = visibleHeight(sec); if (h > bestH) { bestH = h; best = sec; } }
  bg.set({ paused: !best });
  bg2.set({ paused: visibleHeight(usesSec) === 0 });
  if (best && best !== home) { home = best; best.prepend(bgCanvas); }
  if (best && best.dataset.show !== mode) { mode = best.dataset.show!; bg.set(MODES[mode]()); }
  // the nav takes the colours of the top-most section under it
  const under = [...sections, document.querySelector<HTMLElement>('footer')!].reverse()
    .find(el => { const r = el.getBoundingClientRect(); return r.top <= 32 && r.bottom > 32; });
  nav.dataset.on = under?.dataset.theme ?? 'heat';
  wideScroll();
};
let queued = false;
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; onScroll(); }); } }, { passive: true });
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { stack(); if (mode) bg.set(MODES[mode]()); onScroll(); }, 200); });

// ---------- MAKE IT [window] HOT. The window is the page's own heat field, clipped: it starts as a tile
// between the words, opens to the full screen and pushes the words out. Nothing is scaled, so it stays sharp,
// and once open it simply is the background Presets and Use cases scroll over.
const zone = $('zone'), wide = $('wide');
const wl = wide.querySelector<HTMLElement>('.wl')!, wr = wide.querySelector<HTMLElement>('.wr')!;
const slot = wide.querySelector<HTMLElement>('.win-slot')!;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
function wideScroll() {
  if (home !== zone) { bgCanvas.style.clipPath = ''; return; }
  const r = wide.getBoundingClientRect();
  const p = clamp01(-r.top / Math.max(1, r.height - innerHeight));
  const q = clamp01((p - 0.08) / 0.78);                                    // a short hold at both ends
  const e = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2;          // ease in-out cubic
  const s = slot.getBoundingClientRect(), k = 1 - e;
  const L = s.left * k, T = s.top * k, R = (innerWidth - s.right) * k, B = (innerHeight - s.bottom) * k;
  bgCanvas.style.clipPath = e >= 1 ? 'none' : `inset(${T.toFixed(1)}px ${R.toFixed(1)}px ${B.toFixed(1)}px ${L.toFixed(1)}px round ${(6 * k).toFixed(1)}px)`;
  // the words ride the window's edges, so the opening heat pushes them off screen
  wl.style.transform = `translateX(${(-s.left * e).toFixed(1)}px)`;
  wr.style.transform = `translateX(${((innerWidth - s.right) * e).toFixed(1)}px)`;
}

// hero: type your own word into the field
let tt = 0;
$('try').addEventListener('input', e => {
  const v = (e.target as HTMLInputElement).value.trim();
  clearTimeout(tt);
  tt = window.setTimeout(() => { heroText = v || 'THERMAL\nWAVE'; if (mode === 'title') bg.set({ text: heroText }); }, 180);
});

// ---------- cards. Every heatable surface is an .art: a blurred still of its palette and a soft ghost of its
// words at rest; on hover the one live canvas moves in and heats it.
const posterOf = (c: string[]) => `radial-gradient(55% 60% at 32% 40%,${c[4]},transparent 70%),radial-gradient(50% 55% at 70% 65%,${c[3]},transparent 70%),radial-gradient(70% 70% at 50% 50%,${c[2]},transparent 80%),${c[1]}`;
const art = (live: ThermalWaveOptions, g = 14, extra = '', cls = '') => {
  const c = presets[(live.preset ?? 'stage') as PresetName].palette;
  const ghost = (live.text ?? '').replace(/\n/g, '<br>');
  return `<div class="art ${cls}" style="--g:${g}" data-live='${JSON.stringify(live).replace(/'/g, '&#39;')}'><div class="poster" style="background:${posterOf(c)}"></div><span class="ghost" style="color:${c[5]};font-family:${live.fontFamily};font-weight:${live.fontWeight}">${ghost}</span>${extra}</div>`;
};

const PRESET_CARDS: Record<PresetName, string> = {
  stage: 'Cold outlines, warm field', infrared: 'White hot on violet', iron: 'The classic thermal ramp',
  ice: 'Glacier blue', acid: 'Toxic green outlines', ash: 'Smoke, cold title',
};
$('cards').innerHTML = (Object.keys(PRESET_CARDS) as PresetName[]).map(p => {
  const blurb = PRESET_CARDS[p];
  return `<button class="card" type="button" data-p="${p}" aria-label="${p} preset, ${blurb}. Opens in the playground.">
    ${art({ preset: p, text: p.toUpperCase(), fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.8, height: 0.3 } }, 13)}
    <span class="meta"><span class="name">${p[0].toUpperCase() + p.slice(1)}</span><span class="muted">${blurb}</span></span></button>`;
}).join('');
$('cards').addEventListener('click', e => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('.card');
  if (card) location.href = `./playground.html#preset=${card.dataset.p}`;
});

// ---------- use cases: the effect inside real screens. Browsers, phones and a stage display, in a bento.
const status = `<div class="ph-status"><span>9:41</span><i class="island"></i><span class="ph-sig"><i></i><i></i><i></i><b></b></span></div>`;
const phone = (inner: string) => `<div class="phone"><div class="ph-screen">${status}${inner}</div></div>`;
const browser = (url: string, inner: string) => `<div class="browser"><div class="br-bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">${url}</span><span></span></div><div class="br-page">${inner}</div></div>`;
const PLAY = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
const SKIP = (d: string) => `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg>`;
const HEART = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

const USES: { name: string; blurb: string; wide?: boolean; device: string }[] = [
  { name: 'Heroes', blurb: 'Landing page heroes', wide: true, device: browser('northwind.studio', `
    <div class="pg-nav"><b>northwind</b><span>Work</span><span>Studio</span><span>Journal</span><em>Get started</em></div>
    ${art({ text: 'LAUNCH\nDAY', preset: 'iron', fontFamily: 'Syne', fontWeight: 800, fit: { y: 0.42, width: 0.62, height: 0.5 } }, 11, `
      <div class="pg-hero"><span>Spring 2026 · Out Friday</span><div><em>Join the waitlist</em><u>See the film</u></div></div>`, 'pg-art')}
    <div class="pg-row"><i></i><i></i><i></i></div>`) },
  { name: 'Stories', blurb: 'Event posters and stories', device: phone(art({ text: 'RAVE\n03.07', preset: 'infrared', fontFamily: 'Anton', fontWeight: 400, fit: { y: 0.46, width: 0.78, height: 0.4 } }, 24, `
      <div class="st-top"><span class="st-bars"><i class="on"></i><i></i><i></i></span><span class="st-who"><i></i>warehouse9 <em>2h</em></span></div>
      <div class="st-foot"><span>Doors 23:00 · Warehouse 9</span><div><span class="st-reply">Send message</span>${HEART}</div></div>`, 'fill')) },
  { name: 'Covers', blurb: 'Album art and players', device: phone(`
      <div class="pl-top"><span>Playing from album</span><b>Side A</b></div>
      ${art({ text: 'SIDE A', preset: 'acid', fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.76, height: 0.3 } }, 15, '', 'pl-cover')}
      <div class="pl-meta"><b>Side A</b><span>Low Orbit</span></div>
      <div class="pl-bar"><i></i></div><div class="pl-time"><span>1:12</span><span>3:48</span></div>
      <div class="pl-ctl">${SKIP('M6 6h2v12H6zM9.5 12 18 18V6z')}<b>${PLAY}</b>${SKIP('M16 6h2v12h-2zM6 18l8.5-6L6 6z')}</div>`) },
  { name: 'Drops', blurb: 'Product drops and countdowns', wide: true, device: browser('archive.store/drop-07', `
    <div class="pg-nav"><b>ARCHIVE</b><span>Shop</span><span>Drops</span><span>About</span><em>Bag (0)</em></div>
    <div class="dr">
      ${art({ text: 'NEW\nDROP', preset: 'ash', fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.74, height: 0.42 } }, 15, '', 'dr-art')}
      <div class="dr-info"><span class="lbl">Drop 07</span><b>Heat Shell Jacket</b><span class="dr-price">€240</span>
        <span class="dr-sizes"><i>S</i><i class="on">M</i><i>L</i><i>XL</i></span>
        <span class="lbl">Opens in</span><span class="cd">02:14:33</span><em>Notify me</em></div>
    </div>`) },
  { name: 'Loaders', blurb: 'Splash and loading states', device: phone(art({ text: 'WARMING\nUP', preset: 'ice', fontFamily: 'Syne', fontWeight: 800, speed: 0.9, fit: { y: 0.44, width: 0.8, height: 0.26 } }, 15, `
      <div class="ld-foot"><span class="ld-bar"><i></i></span><span>Loading your library</span></div>`, 'fill')) },
  { name: 'Stages', blurb: 'Stage screens and VJ loops', wide: true, device: `<div class="stagescreen">${art({ text: 'LIVE', preset: 'stage', fontFamily: '"Rubik Mono One"', fontWeight: 400, fit: { y: 0.46, width: 0.56, height: 0.42 } }, 12, `
      <span class="on-air"><i></i>On air</span><div class="lineup"><span><b>21:00</b> Set one</span><span class="now"><b>22:30</b> Set two</span><span><b>00:00</b> Closing</span></div>`, 'fill')}</div>` },
];
$('uses-cards').innerHTML = USES.map((u, i) => `<figure class="uc${u.wide ? ' span2' : ''}">
  <figcaption><span class="label">0${i + 1}</span><b>${u.name}</b></figcaption>
  <div class="dev">${u.device}</div></figure>`).join('');
// the drop counts down
let left = 2 * 3600 + 14 * 60 + 33;
const cd = document.querySelector('.cd');
setInterval(() => { left = left > 0 ? left - 1 : 2 * 3600; if (cd) cd.textContent = [left / 3600, (left % 3600) / 60, left % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'); }, 1000);

// ---------- one live canvas for every card and screen. It moves into whatever you hover (on touch: the one in
// view) and pauses when nothing is heated, so the page never runs more than two WebGL canvases.
const liveCanvas = document.createElement('canvas');
liveCanvas.setAttribute('aria-hidden', 'true');
let live: ReturnType<typeof thermalWave> | null = null, liveHost: HTMLElement | null = null;
const attach = (host: HTMLElement) => {
  if (host === liveHost) return;
  liveHost?.classList.remove('live');
  liveHost = host;
  host.append(liveCanvas);
  const o = JSON.parse(host.dataset.live!) as ThermalWaveOptions;
  // every move resets the whole look, so nothing leaks from the previous card
  const pre = (o.preset ?? 'stage') as PresetName, look = presets[pre];
  const full: ThermalWaveOptions = { text: '', image: null, speed: 0.35, warp: 1.3, ...look, palette: look.palette, ...o, preset: pre, paused: false };
  if (!live) live = thermalWave(liveCanvas, { resolution: 0.7, cursorHeat: 0.8, ...full });
  else { live.set({ ...full, seed: Math.random() * 100 }); live.replay(); }
  requestAnimationFrame(() => host.classList.add('live'));
};
const rest = () => {
  if (!liveHost) return;
  liveHost.classList.remove('live');
  liveHost = null;
  setTimeout(() => { if (!liveHost) live?.set({ paused: true }); }, 650);
};

const hosts = [...document.querySelectorAll<HTMLElement>('#cards .art, #uses-cards .art')];
const canHover = matchMedia('(hover: hover)').matches;
const shown = (el: HTMLElement) => {           // its middle is in view and not covered by a later section
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false;
  const hit = document.elementFromPoint(x, y);
  return !!hit && (el.contains(hit) || el === hit);
};
if (canHover) for (const h of hosts) {
  const wrap = h.closest<HTMLElement>('.card, .uc')!;
  const enter = () => attach(h);
  const leave = () => { if (liveHost === h) rest(); };
  wrap.addEventListener('pointerenter', enter); wrap.addEventListener('pointerleave', leave);
  wrap.addEventListener('focusin', enter); wrap.addEventListener('focusout', leave);
} else {
  const pick = () => { const c = hosts.find(shown); if (c) attach(c); else rest(); };
  addEventListener('scroll', () => requestAnimationFrame(pick), { passive: true });
}

// ---------- install
const SNIPPETS: Record<string, string> = {
  'Plain JS': `import { thermalWave } from 'thermal-wave';

const fx = thermalWave(canvas, {
  text: 'HEAT',
  preset: 'stage',
  fontFamily: 'Unbounded',
});

fx.set({ text: 'FEVER' }); // change it live`,
  React: `import { ThermalWave } from 'thermal-wave/react';

export function Hero() {
  return <ThermalWave text="HEAT" preset="stage"
    fontFamily="Unbounded" style={{ height: '100vh' }} />;
}`,
  'Web component': `<script type="module">
  import 'thermal-wave/element';
</script>

<thermal-wave text="HEAT" preset="infrared"
  font-family="Unbounded" style="height: 60vh"></thermal-wave>`,
};
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// one pass, so a highlight never lands inside another one
const paint = (src: string) => esc(src).replace(
  /(\/\/.*$)|('[^'\n]*'|"[^"\n]*")|\b(import|from|const|export|function|return)\b/gm,
  (m, c, s) => `<span class="${c ? 'c' : s ? 's' : 'k'}">${m}</span>`);
let tab = 'Plain JS';
const tabs = $('tabs');
const showTab = (name: string) => {
  tab = name;
  tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.textContent === name)));
  $('snippet').innerHTML = paint(SNIPPETS[name]);
};
tabs.innerHTML = Object.keys(SNIPPETS).map(n => `<button type="button" role="tab">${n}</button>`).join('');
tabs.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) showTab(b.textContent!); });
showTab(tab);
$('copySnippet').addEventListener('click', e => copyText(SNIPPETS[tab], e.currentTarget as HTMLElement));
$('install2').textContent = SITE.install;
$('install2').addEventListener('click', () => copyText(SITE.install).then(() => toast('Install command copied')));
$('install').addEventListener('click', e => copyText(SITE.install, e.currentTarget as HTMLElement));

arrowTiles();
reveals();
scrollFill();
onScroll();
