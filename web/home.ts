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
const MODES: Record<string, () => ThermalWaveOptions> = {
  title: () => ({ text: heroText, image: null, variant: 'outline', textHeat: 0.47, halo: 1, backgroundHeat: 0.74, fit: heroFit() }),
  cup: () => ({ image: CUP, variant: 'filled', textHeat: 0.95, halo: 0.7, backgroundHeat: 0.7, fit: cupFit() }),
};
const bg = thermalWave($<HTMLCanvasElement>('bg'), { preset: 'stage', fontFamily: 'Unbounded', fontWeight: 900, cursorHeat: 0.6, ...MODES.title() });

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
const heatSecs = sections.filter(sec => sec.dataset.show);
let mode = '';
const nav = $('nav');
const onScroll = () => {
  let best: HTMLElement | null = null, bestH = 0;
  for (const sec of heatSecs) { const h = visibleHeight(sec); if (h > bestH) { bestH = h; best = sec; } }
  bg.set({ paused: !best });
  if (best && best.dataset.show !== mode) {
    mode = best.dataset.show!;
    best.prepend(bgCanvas);
    bg.set(MODES[mode]());
  }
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

// ---------- MAKE IT [tile] HOT: scroll parts the words and grows the tile until it nearly fills the screen
const wide = $('wide'), wl = wide.querySelector<HTMLElement>('.wl')!, wr = wide.querySelector<HTMLElement>('.wr')!;
const tileEl = wide.querySelector<HTMLElement>('.tile-host')!;
function wideScroll() {
  const r = wide.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;             // ease in-out
  const w = tileEl.offsetWidth, h = tileEl.offsetHeight;
  const maxS = Math.min((innerHeight * 0.78) / h, (innerWidth * 0.9) / w);
  const sc = 1 + (maxS - 1) * Math.min(1, e * 1.15);
  const push = ((sc - 1) * w) / 2 + e * innerWidth * 0.06;
  tileEl.style.setProperty('--s', sc.toFixed(3));
  wl.style.transform = `translateX(${-push}px)`;
  wr.style.transform = `translateX(${push}px)`;
  wide.style.setProperty('--o', String(Math.max(0, 1 - p * 3)));
}

// hero: type your own word into the field
let tt = 0;
$('try').addEventListener('input', e => {
  const v = (e.target as HTMLInputElement).value.trim();
  clearTimeout(tt);
  tt = window.setTimeout(() => { heroText = v || 'THERMAL\nWAVE'; if (mode === 'title') bg.set({ text: heroText }); }, 180);
});

// ---------- cards: presets heat an icon each, use cases heat real-world layouts. All share one size and a thermal HUD.
const ICONS: Record<string, string> = {
  flame: '<path d="M50 6c7 19 28 29 28 54a28 28 0 0 1-56 0c0-15 9-24 15-32 2 11 6 15 13 17-5-15 0-29 0-39z"/>',
  headphones: '<path d="M14 62a36 36 0 0 1 72 0v22a9 9 0 0 1-9 9h-9V63h11v-1a29 29 0 0 0-58 0v1h11v30h-9a9 9 0 0 1-9-9z"/>',
  sun: '<circle cx="50" cy="50" r="19"/><g stroke="#fff" stroke-width="8" stroke-linecap="round"><path d="M50 8v12M50 80v12M8 50h12M80 50h12M20 20l8 8M72 72l8 8M80 20l-8 8M28 72l-8 8"/></g>',
  snow: '<g stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"><path d="M50 8v84M14 29l72 42M86 29 14 71M40 14l10 10 10-10M40 86l10-10 10 10"/></g>',
  bolt: '<path d="M58 4 20 56h24l-8 40 40-56H52z"/>',
  cloud: '<path d="M28 80a19 19 0 0 1-3-38 26 26 0 0 1 50-6 20 20 0 0 1 2 44z"/>',
  mark: '<circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-width="9"/><path d="M24 54c9-10 17-10 26 0s17 10 26 0" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M30 38c7-7 13-7 20 0s13 7 20 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
};
const svgUrl = (k: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff">${ICONS[k]}</svg>`);
const posterOf = (c: string[]) => `radial-gradient(55% 60% at 32% 40%,${c[4]},transparent 70%),radial-gradient(50% 55% at 70% 65%,${c[3]},transparent 70%),radial-gradient(70% 70% at 50% 50%,${c[2]},transparent 80%),${c[1]}`;
const temp = () => (31 + Math.random() * 12).toFixed(1);
const hud = (c: string[], tag: string, scale = true) => `<div class="hud" aria-hidden="true"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><b class="x"></b>
  <span class="r1">Max ${temp()}°C</span><span class="r2">${tag}</span>
  ${scale ? `<span class="scale"><i style="background:linear-gradient(90deg,${c.join(',')})"></i><span><em>18°</em><em>44°</em></span></span>` : ''}</div>`;
interface CardSpec { live: ThermalWaveOptions; icon?: string; ghost?: string; dress?: string }
const art = (s: CardSpec, tag: string, scaleBar = true) => {
  const c = presets[(s.live.preset ?? 'stage') as PresetName].palette;
  const ghost = s.icon ? `<span class="ghost-img" style="--m:url('${svgUrl(s.icon)}');color:${c[5]}"></span>`
    : `<span class="ghost" style="color:${c[5]};font-family:${s.live.fontFamily};font-weight:${s.live.fontWeight}">${(s.ghost ?? '').replace(/\n/g, '<br>')}</span>`;
  return `<div class="art" data-live='${JSON.stringify(s.live).replace(/'/g, '&#39;')}'><div class="poster" style="background:${posterOf(c)}"></div>${ghost}${s.dress ?? ''}${hud(c, tag, scaleBar)}</div>`;
};

const PRESET_CARDS: Record<PresetName, [string, string]> = {
  stage: ['flame', 'Cold outlines, warm field'], infrared: ['headphones', 'White hot on violet'], iron: ['sun', 'The classic thermal ramp'],
  ice: ['snow', 'Glacier blue'], acid: ['bolt', 'Toxic green outlines'], ash: ['cloud', 'Smoke, cold subject'],
};
$('cards').innerHTML = (Object.keys(PRESET_CARDS) as PresetName[]).map((p, i) => {
  const [icon, blurb] = PRESET_CARDS[p];
  return `<button class="card" type="button" data-p="${p}" aria-label="${p} preset, ${blurb}. Opens in the playground.">
    ${art({ icon, live: { preset: p, image: svgUrl(icon), fit: { y: 0.5, width: 0.56, height: 0.56 } } }, p)}
    <span class="cap"><span class="label">TW/0${i + 1}</span><span class="label">${blurb}</span></span>
    <span class="name">${p[0].toUpperCase() + p.slice(1)}</span></button>`;
}).join('');
$('cards').addEventListener('click', e => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('.card');
  if (card) location.href = `./playground.html#preset=${card.dataset.p}`;
});

const USES: [string, string, CardSpec][] = [
  ['Posters', 'Event posters and stories', { ghost: 'RAVE\n03.07', live: { text: 'RAVE\n03.07', preset: 'infrared', fontFamily: 'Anton', fontWeight: 400, fit: { y: 0.44, width: 0.74, height: 0.46 } }, dress: '<div class="ov"><span>Warehouse 9</span><span>Doors 23:00</span></div>' }],
  ['Heroes', 'Landing page heroes', { ghost: 'LAUNCH\nDAY', live: { text: 'LAUNCH\nDAY', preset: 'iron', fontFamily: 'Syne', fontWeight: 800, fit: { y: 0.54, width: 0.74, height: 0.34 } }, dress: '<div class="chrome"><i></i><i></i><i></i></div><div class="fake-nav"><b>northwind</b><em>Get started</em></div>' }],
  ['Stages', 'Stage screens and VJ loops', { ghost: 'LIVE', live: { text: 'LIVE', preset: 'stage', fontFamily: '"Rubik Mono One"', fontWeight: 400, fit: { y: 0.5, width: 0.7, height: 0.4 } } }],
  ['Loaders', 'Loading and empty states', { ghost: 'WARMING\nUP', live: { text: 'WARMING\nUP', preset: 'ice', fontFamily: 'Syne', fontWeight: 800, speed: 0.9, fit: { y: 0.46, width: 0.74, height: 0.36 } }, dress: '<div class="loadbar"><i></i></div>' }],
  ['Covers', 'Album and single covers', { ghost: 'SIDE A', live: { text: 'SIDE A', preset: 'acid', fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.76, height: 0.3 } }, dress: '<div class="ov"><span>LP 2026</span><span>12 tracks</span></div>' }],
  ['Logos', 'Logo reveals and stings', { icon: 'mark', live: { image: svgUrl('mark'), preset: 'ash', variant: 'filled', textHeat: 0.04, fit: { y: 0.5, width: 0.56, height: 0.56 } } }],
];
$('uses-cards').innerHTML = USES.map(([name, blurb, spec], i) => `<figure class="card">${art(spec, `Cam 0${i + 1}`, false)}
  <figcaption class="cap"><span class="label">(0${i + 1})</span><span class="label">${blurb}</span></figcaption><span class="name">${name}</span></figure>`).join('');
document.querySelectorAll<HTMLElement>('.tile-host').forEach(a => {
  a.insertAdjacentHTML('afterbegin', `<div class="poster" style="background:${posterOf(presets.stage.palette)}"></div>`);
});

// ---------- one live canvas for every card. It rests in the MAKE IT … HOT tile and moves to whichever card
// you hover (on touch: the card in view). The page never runs more than two WebGL canvases.
const liveCanvas = document.createElement('canvas');
liveCanvas.setAttribute('aria-hidden', 'true');
let live: ReturnType<typeof thermalWave> | null = null, liveHost: HTMLElement | null = null;
const attach = (host: HTMLElement) => {
  if (host === liveHost) return;
  liveHost?.classList.remove('live');
  liveHost = host;
  host.append(liveCanvas);
  const o = JSON.parse(host.dataset.live!) as ThermalWaveOptions;
  const base: ThermalWaveOptions = { text: '', image: null, speed: 0.35, variant: undefined, textHeat: undefined };
  if (!live) live = thermalWave(liveCanvas, { resolution: 0.7, cursorHeat: 0.8, ...o });
  else { live.set({ ...base, ...o, preset: o.preset ?? 'stage', seed: Math.random() * 100 }); live.replay(); }
  requestAnimationFrame(() => host.classList.add('live'));
};
// the live card's thermometer reads, like a camera
setInterval(() => { const r = liveHost?.querySelector('.r1'); if (r) r.textContent = `Max ${temp()}°C`; }, 700);

const tile = tileEl;
const hosts = [...document.querySelectorAll<HTMLElement>('.card .art')];
const canHover = matchMedia('(hover: hover)').matches;
let hovering = false;
const shown = (el: HTMLElement) => {           // in view and not covered by a later section
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false;
  const hit = document.elementFromPoint(x, y);
  return !!hit && (el.contains(hit) || el === hit);
};
const settle = () => {
  if (hovering) return;
  if (shown(tile)) return attach(tile);
  if (!canHover) { const c = hosts.find(shown); if (c) attach(c); }
};
addEventListener('scroll', () => requestAnimationFrame(settle), { passive: true });
if (canHover) for (const h of hosts) {
  const enter = () => { hovering = true; attach(h); };
  const leave = () => { hovering = false; settle(); };
  h.addEventListener('pointerenter', enter); h.addEventListener('pointerleave', leave);
  const wrap = h.closest('.card')!;
  wrap.addEventListener('focusin', enter); wrap.addEventListener('focusout', leave);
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
settle();
