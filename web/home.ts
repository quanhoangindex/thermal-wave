import { thermalWave, presets, type PresetName, type ThermalWaveOptions } from '../src';
import { SITE } from './config';
import { reveals, scrollFill, arrowTiles, heatButtons, toast, copyText } from './motion';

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

let mode = 'title';
const showing = new Set<HTMLElement>();
{
  const io = new IntersectionObserver(es => {
    for (const e of es) e.isIntersecting ? showing.add(e.target as HTMLElement) : showing.delete(e.target as HTMLElement);
    bg.set({ paused: showing.size === 0 });
    const vis = [...showing].sort((a, b) => Math.abs(a.getBoundingClientRect().top) - Math.abs(b.getBoundingClientRect().top))[0];
    const next = vis?.dataset.show;
    if (next && next !== mode) { mode = next; bg.set(MODES[mode]()); }
  });
  document.querySelectorAll<HTMLElement>('[data-show]').forEach(s => io.observe(s));
}
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => bg.set(MODES[mode]()), 200); });

// ---------- the nav takes the colours of the section beneath it
const nav = $('nav'), themed = [...document.querySelectorAll<HTMLElement>('main > section, footer')];
const navTheme = () => {
  const s = themed.find(el => { const r = el.getBoundingClientRect(); return r.top <= 32 && r.bottom > 32; });
  nav.dataset.on = s?.dataset.theme ?? 'heat';
};
addEventListener('scroll', navTheme, { passive: true });
navTheme();

// hero: type your own word into the field
let tt = 0;
$('try').addEventListener('input', e => {
  const v = (e.target as HTMLInputElement).value.trim();
  clearTimeout(tt);
  tt = window.setTimeout(() => { heroText = v || 'THERMAL\nWAVE'; if (mode === 'title') bg.set({ text: heroText }); }, 180);
});

// ---------- presets
const BLURBS: Record<PresetName, string> = {
  stage: 'Cold outlines, warm field', infrared: 'White hot on violet', iron: 'The classic thermal ramp',
  ice: 'Glacier blue', acid: 'Toxic green outlines', ash: 'Smoke, cold title',
};
const posterOf = (c: string[]) => `radial-gradient(55% 60% at 32% 40%,${c[4]},transparent 70%),radial-gradient(50% 55% at 70% 65%,${c[3]},transparent 70%),radial-gradient(70% 70% at 50% 50%,${c[2]},transparent 80%),${c[1]}`;
$('cards').innerHTML = (Object.keys(presets) as PresetName[]).map((p, i) => {
  const c = presets[p].palette;
  return `<button class="card" type="button" data-p="${p}" aria-label="${p} preset, ${BLURBS[p]}. Opens in the playground.">
    <div class="art" data-live='${JSON.stringify({ preset: p, text: p.toUpperCase(), fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.8, height: 0.3 } })}'><div class="poster" style="background:${posterOf(c)}"></div><span class="ghost" style="color:${c[p === 'ash' ? 1 : 5]}">${p.toUpperCase()}</span></div>
    <span class="cap"><span class="label">TW/0${i + 1}</span><span class="label">${BLURBS[p]}</span></span>
    <span class="name">${p[0].toUpperCase() + p.slice(1)}</span></button>`;
}).join('');
$('cards').addEventListener('click', e => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('.card');
  if (card) location.href = `./playground.html#preset=${card.dataset.p}`;
});
// posters for the other live surfaces, so they read before they come alive
document.querySelectorAll<HTMLElement>('.use .art, .tile-host').forEach(a => {
  const o = JSON.parse(a.dataset.live!), c = presets[o.preset as PresetName].palette;
  const ghost = o.text ? `<span class="ghost" style="color:${c[5]};font-family:${o.fontFamily};font-weight:${o.fontWeight}">${String(o.text).replace(/\n/g, '<br>')}</span>` : '';
  a.insertAdjacentHTML('afterbegin', `<div class="poster" style="background:${posterOf(c)}"></div>${ghost}`);
});

// ---------- one live canvas for every card. It sits in the wide headline's tile by default and
// moves to whichever card you hover (or, on touch, the card in view). The page never runs more than two WebGL canvases.
const liveCanvas = document.createElement('canvas');
liveCanvas.setAttribute('aria-hidden', 'true');
let live: ReturnType<typeof thermalWave> | null = null, liveHost: HTMLElement | null = null;
const attach = (host: HTMLElement) => {
  if (host === liveHost) return;
  liveHost?.classList.remove('live');
  liveHost = host;
  host.append(liveCanvas);
  const o = JSON.parse(host.dataset.live!) as ThermalWaveOptions;
  if (!live) live = thermalWave(liveCanvas, { resolution: 0.7, cursorHeat: 0.8, ...o });
  else { live.set({ text: '', image: null, speed: 0.35, ...o, seed: Math.random() * 100 }); live.replay(); }
  requestAnimationFrame(() => host.classList.add('live'));
};
const tile = document.querySelector<HTMLElement>('[data-default]')!;
const hosts = [...document.querySelectorAll<HTMLElement>('[data-live]')].filter(h => h !== tile);
const ratios = new Map<Element, number>();
let hovering = false;
const canHover = matchMedia('(hover: hover)').matches;
const settle = () => {
  if (hovering) return;
  if ((ratios.get(tile) ?? 0) > 0.3) return attach(tile);
  if (!canHover) {
    const [el, r] = [...ratios].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (r && r > 0.55) attach(el as HTMLElement);
  }
};
{
  const io = new IntersectionObserver(es => { for (const e of es) ratios.set(e.target, e.intersectionRatio); settle(); }, { threshold: [0, 0.3, 0.55, 0.8, 1] });
  [tile, ...hosts].forEach(h => io.observe(h));
}
if (canHover) for (const h of hosts) {
  const enter = () => { hovering = true; attach(h); };
  const leave = () => { hovering = false; settle(); };
  h.addEventListener('pointerenter', enter); h.addEventListener('pointerleave', leave);
  const wrap = h.closest('.card, .use');
  wrap?.addEventListener('focusin', enter); wrap?.addEventListener('focusout', leave);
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
heatButtons();
reveals();
scrollFill();
