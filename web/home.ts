import { thermalWave, presets, type PresetName, type ThermalWaveOptions } from '../src';
import { SITE } from './config';
import { meltReveals, heatButtons, toast, copyText, reducedMotion } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const mobile = () => innerWidth < 820;

// ---------- links from config
for (const id of ['ghNav', 'ghFoot', 'ghStar']) ($(id) as HTMLAnchorElement).href = SITE.github;
for (const id of ['coffeeBtn', 'coffeeFoot']) ($(id) as HTMLAnchorElement).href = SITE.coffee;

// ---------- the heat field behind the whole page
// A steaming cup, drawn by the field itself in the coffee section.
const CUP = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M74 62c-9-11 9-19 0-31"/><path d="M100 58c-9-11 9-19 0-31"/><path d="M126 62c-9-11 9-19 0-31"/></g><path fill="#fff" d="M44 80h112l-10 64a24 24 0 0 1-24 20H78a24 24 0 0 1-24-20z"/><path fill="none" stroke="#fff" stroke-width="11" d="M152 94h9a16 16 0 0 1 0 32h-13"/><rect x="30" y="172" width="140" height="10" rx="5" fill="#fff"/></svg>`);
let heroText = 'THERMAL\nWAVE';
const heroFit = () => (mobile() ? { x: 0.5, y: 0.3, width: 0.92, height: 0.34 } : { x: 0.5, y: 0.38, width: 0.84, height: 0.5 });
const cupFit = () => (mobile() ? { x: 0.5, y: 0.3, width: 0.6, height: 0.36 } : { x: 0.72, y: 0.5, width: 0.36, height: 0.56 });
const MODES: Record<string, () => ThermalWaveOptions> = {
  title: () => ({ text: heroText, image: null, variant: 'outline', textHeat: 0.47, halo: 1, fit: heroFit() }),
  cup: () => ({ image: CUP, variant: 'filled', textHeat: 0.95, halo: 0.7, fit: cupFit() }),
  none: () => ({ text: '', image: null }),
};
const bg = thermalWave($('bg') as HTMLCanvasElement, {
  preset: 'stage', fontFamily: 'Unbounded', fontWeight: 900, cursorHeat: 0.6, ...MODES.title(),
});

// The page cools as you read and warms again at the end: each section carries a temperature,
// and the field drifts toward the one under the middle of the screen.
const sections = [...document.querySelectorAll<HTMLElement>('[data-temp]')];
let mode = 'title', heat = 0.74, current: HTMLElement = sections[0];
const pickSection = () => {
  const mid = innerHeight / 2;
  current = sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) ?? current;
  const next = current.dataset.show ?? 'none';
  if (next !== mode) { mode = next; bg.set(MODES[mode]()); }
};
addEventListener('scroll', pickSection, { passive: true });
const tick = () => {
  const target = +(current.dataset.temp ?? 0.4);
  heat += (target - heat) * (reducedMotion() ? 1 : 0.04);
  if (Math.abs(target - heat) > 0.001) bg.set({ backgroundHeat: heat });
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => bg.set(MODES[mode]()), 200); });

// nav turns to glass once you leave the top
const nav = $('nav');
const onScroll = () => nav.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// hero: type your own word into the field
let tt = 0;
$('try').addEventListener('input', e => {
  const v = (e.target as HTMLInputElement).value.trim();
  clearTimeout(tt);
  tt = window.setTimeout(() => { heroText = v || 'THERMAL\nWAVE'; if (mode === 'title') bg.set({ text: heroText }); }, 180);
});

// ---------- presets gallery
const BLURBS: Record<PresetName, string> = {
  stage: 'Cold outlines in a warm field', infrared: 'White hot on violet', iron: 'The classic thermal ramp',
  ice: 'Glacier blue', acid: 'Toxic green outlines', ash: 'Smoke with a cold title',
};
$('cards').innerHTML = (Object.keys(presets) as PresetName[]).map(p => {
  const c = presets[p].palette;
  const poster = `radial-gradient(55% 60% at 32% 40%,${c[4]},transparent 70%),radial-gradient(50% 55% at 70% 65%,${c[3]},transparent 70%),radial-gradient(70% 70% at 50% 50%,${c[2]},transparent 80%),${c[1]}`;
  return `<button class="card" type="button" data-p="${p}" aria-label="${p} preset: ${BLURBS[p]}">
    <div class="art" data-live='${JSON.stringify({ preset: p, text: p.toUpperCase(), fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.78, height: 0.4 } })}'><div class="poster" style="background:${poster}"></div><span class="ghost" style="color:${c[p === 'ash' ? 1 : 5]}">${p.toUpperCase()}</span></div>
    <span class="meta"><b>${p[0].toUpperCase() + p.slice(1)}</b><span>${BLURBS[p]}</span></span></button>`;
}).join('');
document.querySelectorAll<HTMLElement>('#uses .art').forEach(a => {
  const o = JSON.parse(a.dataset.live!), c = presets[o.preset as PresetName].palette;
  const t = String(o.text).replace(/\n/g, '<br>');
  a.insertAdjacentHTML('afterbegin', `<div class="poster" style="background:radial-gradient(50% 55% at 35% 40%,${c[4]},transparent 70%),radial-gradient(55% 60% at 70% 62%,${c[3]},transparent 72%),${c[1]}"></div><span class="ghost" style="color:${c[5]};font-family:${o.fontFamily};font-weight:${o.fontWeight}">${t}</span>`);
});
$('cards').addEventListener('click', e => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('.card');
  if (card) location.href = `./playground.html#preset=${card.dataset.p}`;
});

// One live canvas for every card: it moves to whichever card you hover (or, on touch, the one in view).
// Browsers allow only a few WebGL canvases at once; this keeps the page at two.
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
  else { live.set({ ...o, seed: Math.random() * 100 }); live.replay(); }
  requestAnimationFrame(() => host.classList.add('live'));
};
const hosts = [...document.querySelectorAll<HTMLElement>('[data-live]')];
const canHover = matchMedia('(hover: hover)').matches;
if (canHover) {
  for (const h of hosts) {
    h.addEventListener('pointerenter', () => attach(h));
    h.closest('.card, .use')?.addEventListener('focusin', () => attach(h));
  }
} else {
  const seen = new Map<Element, number>();
  const io = new IntersectionObserver(es => {
    for (const e of es) seen.set(e.target, e.intersectionRatio);
    const best = [...seen].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] > 0.6) attach(best[0] as HTMLElement);
  }, { threshold: [0, 0.6, 0.9, 1] });
  hosts.forEach(h => io.observe(h));
}

// ---------- code tabs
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
$('install').addEventListener('click', () => copyText(SITE.install).then(() => toast('Install command copied')));

meltReveals();
heatButtons();
pickSection();
