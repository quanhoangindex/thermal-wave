import { thermalWave, presets, PATTERNS, type PresetName, type Pattern, type ThermalWaveOptions } from '../src';
import { SITE } from './config';
import { reveals, scrollFill, arrowTiles, toast, copyText } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const mobile = () => innerWidth < 900;

// ---------- links from config
for (const id of ['ghNav', 'ghFoot', 'ghStar']) $<HTMLAnchorElement>(id).href = SITE.github;
for (const id of ['coffeeBtn', 'coffeeFoot']) $<HTMLAnchorElement>(id).href = SITE.coffee;
$<HTMLAnchorElement>('licFoot').href = `${SITE.github}/blob/main/LICENSE`;

// ---------- the heat field behind the page. Only heat sections let it show; it stops drawing behind solid ones.
let heroText = 'THERMAL\nWAVE';
// the title sits in the content columns, right of the rail, like a display headline
const heroFit = () => (mobile() ? { x: 0.5, y: 0.25, width: 0.92, height: 0.3 } : { x: 0.665, y: 0.42, width: 0.6, height: 0.6 });
const MIX = ['#0b0620', '#3a0f4f', '#a3123f', '#ff4a1c', '#ff9a4d', '#ffe0b8'];
// the hero's look; clicking the heat swaps it for another preset and, sometimes, another pattern
let heroPreset: PresetName = 'stage', heroPattern: Pattern = 'flow';
const heroLook = (): ThermalWaveOptions => ({ ...presets[heroPreset], palette: presets[heroPreset].palette, pattern: heroPattern });
const MODES: Record<string, () => ThermalWaveOptions> = {
  field: () => ({ text: '', image: null, palette: MIX, backgroundHeat: 0.47, warp: 1.5, pattern: 'flow', speed: 0.35 }),
  title: () => ({ text: heroText, image: null, warp: 1.3, fit: heroFit(), speed: 0.35, ...heroLook() }),
  // closing: real fire, licking up from the bottom of the section with sparks rising
  fire: () => ({ text: '', image: null, palette: ['#0a0605', '#3b0d07', '#a8160d', '#ff4a1c', '#ffb347', '#fff4cf'], warp: 1.2, backgroundHeat: 0.72, pattern: 'flames', speed: 1 }),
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
let mode = '', home: HTMLElement | null = null;
const nav = $('nav');
const onScroll = () => {
  let best: HTMLElement | null = null, bestH = 0;
  for (const sec of heatSecs) { const h = visibleHeight(sec); if (h > bestH) { bestH = h; best = sec; } }
  bg.set({ paused: !best });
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

// hero: click the heat (anywhere that isn't a control or the copy) to reheat it in another look.
// Half the time it keeps the haze and only changes palette; otherwise it also picks a wave pattern.
const HERO_PATTERNS: Pattern[] = ['ripple', 'rings', 'swirl', 'contour', 'bands', 'interference'];
const pickOther = <T,>(list: T[], not: T) => { const pool = list.filter(v => v !== not); return pool[Math.floor(Math.random() * pool.length)]; };
const reheat = () => {
  heroPreset = pickOther(Object.keys(presets) as PresetName[], heroPreset);
  heroPattern = Math.random() < 0.5 ? 'flow' : pickOther(HERO_PATTERNS, heroPattern);
  $('lookName').textContent = `${heroPreset[0].toUpperCase() + heroPreset.slice(1)} · ${heroPattern}`;
  if (mode === 'title') bg.set({ ...heroLook(), seed: Math.random() * 100 });
};
$('hero').addEventListener('click', e => { if (!(e.target as HTMLElement).closest('a, button, input, label, .lead')) reheat(); });
$('reheat').addEventListener('click', reheat);

// ---------- cards. Every heatable surface is an .art: a blurred still of its palette and a soft ghost of its
// words at rest; on hover the one live canvas moves in and heats it.
const posterOf = (c: string[]) => `radial-gradient(55% 60% at 32% 40%,${c[4]},transparent 70%),radial-gradient(50% 55% at 70% 65%,${c[3]},transparent 70%),radial-gradient(70% 70% at 50% 50%,${c[2]},transparent 80%),${c[1]}`;
const art = (live: ThermalWaveOptions, g = 14, extra = '', cls = '') => {
  const c = presets[(live.preset ?? 'stage') as PresetName].palette;
  const ghost = (live.text ?? '').replace(/\n/g, '<br>');
  return `<div class="art ${cls}" style="--g:${g}" data-live='${JSON.stringify(live).replace(/'/g, '&#39;')}'><div class="poster" style="background:${posterOf(c)}"></div><span class="ghost" style="color:${c[5]};font-family:${String(live.fontFamily).replace(/"/g, "&quot;")};font-weight:${live.fontWeight};transform:translateY(${(((live.fit?.y ?? 0.5) - 0.5) * 100).toFixed(1)}%)">${ghost}</span>${extra}</div>`;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// one pass, so a highlight never lands inside another one
const paint = (src: string) => esc(src).replace(
  /(\/\/.*$)|('[^'\n]*'|"[^"\n]*")|\b(import|from|const|export|function|return)\b/gm,
  (m, c, s) => `<span class="${c ? 'c' : s ? 's' : 'k'}">${m}</span>`);

// ---------- presets: a "pack" panel. One big live stage with an inspector, six tiles to pick from,
// the palette ramps, and the code for the current pick.
const NAMES = Object.keys(presets) as PresetName[];
// tiny line drawings of each pattern for its chip
const PAT_ICON: Record<Pattern, string> = {
  flow: '<path d="M2 14c6-8 10 4 16-2s10-8 20 0"/><path d="M2 20c7-5 12 2 18-1s11-5 18 0" opacity=".5"/>',
  ripple: '<path d="M14 22a6 6 0 0 1 12 0"/><path d="M9 22a11 11 0 0 1 22 0" opacity=".7"/><path d="M4 22a16 16 0 0 1 32 0" opacity=".45"/>',
  rings: '<circle cx="20" cy="12" r="3"/><circle cx="20" cy="12" r="7" opacity=".7"/><circle cx="20" cy="12" r="11" opacity=".45"/>',
  bands: '<path d="M2 6c6-3 12 3 18 0s12-3 18 0"/><path d="M2 12c6-3 12 3 18 0s12-3 18 0" opacity=".7"/><path d="M2 18c6-3 12 3 18 0s12-3 18 0" opacity=".45"/>',
  swirl: '<path d="M20 12c2-1 3 2 1 3-3 2-6-1-5-4 1-4 7-5 9-1 3 5-1 10-7 10-6 0-10-6-7-12"/>',
  interference: '<circle cx="13" cy="12" r="5"/><circle cx="27" cy="12" r="5"/><circle cx="13" cy="12" r="9" opacity=".5"/><circle cx="27" cy="12" r="9" opacity=".5"/>',
  contour: '<path d="M8 12c0-6 9-8 14-5s10 6 6 11-14 4-17 1-3-4-3-7z"/><path d="M14 12c0-3 5-4 7-2s4 4 1 5-8 1-8-3z" opacity=".6"/>',
  flames: '<path d="M20 22c-6 0-9-4-8-9 1-3 4-5 4-9 3 2 4 5 3 8 2-1 3-3 3-5 3 3 5 6 4 10-1 3-3 5-6 5z"/><circle cx="31" cy="5" r="1"/><circle cx="9" cy="8" r=".8"/>',
};
const BLURB: Record<PresetName, string> = {
  stage: 'Cold outlines, warm field', infrared: 'White hot on violet', iron: 'The classic thermal ramp',
  ice: 'Glacier blue', acid: 'Toxic green outlines', ash: 'Smoke, cold title', sonar: 'Contour arcs from below',
};
const num = (i: number) => String(i + 1).padStart(2, '0');
$('cards').innerHTML = `
<div class="pk">
  <div class="pk-main">
    <div class="pk-stage">
      <div class="pk-frame"><div class="pk-live" id="pkLive"></div>
        <span class="pk-chip"><i></i><em id="pkChip">Live · stage</em></span><span class="pk-id label" id="pkId">TW/01</span>
        <span class="pk-cap label" id="pkCap"></span></div>
    </div>
    <aside class="pk-panel" aria-label="Preset controls">
      <div class="pp-sec">
        <div class="pp-h"><span class="label">Palette</span><span class="label">07</span></div>
        <div class="pk-logos" role="listbox" aria-label="Presets">
          ${NAMES.map((n, i) => `<button class="pk-logo" type="button" role="option" data-p="${n}" style="--hot:${presets[n].palette[4]}" aria-label="${n}, ${BLURB[n]}"><sup>${num(i)}</sup><span class="wm wm-${n}">${n}</span><i class="pk-ramp-mini" style="background:linear-gradient(90deg,${presets[n].palette.join(',')})"></i></button>`).join('')}
        </div>
      </div>
      <div class="pp-sec">
        <div class="pp-h"><span class="label">Pattern</span><span class="label" id="ppPat">flow</span></div>
        <div class="pk-pats" role="listbox" aria-label="Patterns">${PATTERNS.map(p => `<button type="button" role="option" class="pk-pat" data-pat="${p}" title="${p}" aria-label="${p}"><svg viewBox="0 0 40 24" aria-hidden="true">${PAT_ICON[p]}</svg><span>${p}</span></button>`).join('')}</div>
      </div>
      <div class="pp-sec">
        <div class="pp-h"><span class="label">Look</span><b id="piName">stage</b></div>
        <div class="pp-vals"><span><em>Text heat</em><i id="piText">.47</i></span><span><em>Halo</em><i id="piHalo">1.0</i></span><span><em>Field</em><i id="piBg">.74</i></span></div>
        <div class="pp-row"><span class="pi-seg"><i data-v="filled">Filled</i><i data-v="outline">Outline</i></span><span class="pi-sw" id="piSw"></span></div>
      </div>
      <div class="pp-actions">
        <a class="btn" data-arrow id="piOpen" href="./playground.html#preset=stage"><span class="txt">Tune it in the playground</span></a>
      </div>
    </aside>
  </div>
  <div class="pk-bottom">
    <div class="pk-card">
      <div class="pk-card-head"><b>Palette ramps</b><span>Every preset maps one temperature to six stops</span></div>
      <div class="pk-ramps">${NAMES.map(n => `<button type="button" class="pk-ramp" data-p="${n}"><span class="label">${n}</span><i style="background:linear-gradient(90deg,${presets[n].palette.join(',')})"></i><span class="label">${presets[n].palette[5]}</span></button>`).join('')}
        <div class="pk-axis label"><span>18°C</span><span>Cold</span><span>Hot</span><span>44°C</span></div></div>
    </div>
    <div class="pk-card">
      <div class="pk-card-head"><b>Copy as code</b><span>The pick, ready for plain JS, React or a web component</span></div>
      <div class="pk-win"><div class="pk-win-bar"><span class="dots"><i></i><i></i><i></i></span><span class="label">hero.ts</span><button class="btn sm ghost" type="button" id="pkCopy"><span class="txt">Copy</span></button></div>
        <pre id="pkCode"></pre></div>
    </div>
  </div>
</div>`;

// the stage has its own live canvas; it only draws while it is on screen
const pkCanvas = document.createElement('canvas');
pkCanvas.setAttribute('aria-hidden', 'true');
$('pkLive').append(pkCanvas);
let patPick: Pattern | null = null;
const stageLook = (n: PresetName): ThermalWaveOptions => ({ ...presets[n], palette: presets[n].palette, pattern: patPick ?? presets[n].pattern, preset: n, text: n.toUpperCase(), fontFamily: 'Unbounded', fontWeight: 900, fit: innerWidth < 700 ? { y: 0.5, width: 0.8, height: 0.34 } : { y: 0.44, width: 0.6, height: 0.36 } });
const pk = thermalWave(pkCanvas, { resolution: 0.7, cursorHeat: 0.8, speed: 0.35, warp: 1.3, ...stageLook('stage') });
let picked: PresetName = 'stage', shownPk: PresetName | null = null;
const patOf = (n: PresetName) => patPick ?? presets[n].pattern;
const codeFor = (n: PresetName) => `import { thermalWave } from 'thermal-wave';\n\nthermalWave(canvas, {\n  text: 'HEAT',\n  preset: '${n}',${patOf(n) !== presets[n].pattern ? `\n  pattern: '${patOf(n)}',` : ''}\n  fontFamily: 'Unbounded',\n});`;
const f2 = (v: number) => (v >= 1 ? v.toFixed(1) : v.toFixed(2).replace(/^0/, ''));
const showPreset = (n: PresetName, force = false) => {
  if (n === shownPk && !force) return;
  shownPk = n;
  const P = presets[n], i = NAMES.indexOf(n);
  pk.set({ ...stageLook(n), seed: Math.random() * 100 }); pk.replay();
  $('pkChip').textContent = `Live · ${n}`; $('pkId').textContent = `TW/${num(i)}`;
  $('piName').textContent = n; $('piText').textContent = f2(P.textHeat); $('piHalo').textContent = f2(P.halo); $('piBg').textContent = f2(P.backgroundHeat);
  document.querySelectorAll<HTMLElement>('.pi-seg i').forEach(el => el.classList.toggle('on', el.dataset.v === P.variant));
  $('piSw').innerHTML = P.palette.map(c => `<i style="background:${c}"></i>`).join('');
  $<HTMLAnchorElement>('piOpen').href = `./playground.html#preset=${n}&pattern=${patOf(n)}`;
  document.querySelectorAll<HTMLElement>('.pk-pat').forEach(el => el.classList.toggle('on', el.dataset.pat === patOf(n)));
  $('ppPat').textContent = patOf(n); $('pkCap').textContent = `${BLURB[n]} · ${patOf(n)}`;
  $('pkCode').innerHTML = paint(codeFor(n));
  document.querySelectorAll<HTMLElement>('.pk-logo, .pk-ramp').forEach(el => el.classList.toggle('on', el.dataset.p === n));
};
const pickers = [...document.querySelectorAll<HTMLElement>('.pk-logo, .pk-ramp')];
for (const el of pickers) {
  const n = el.dataset.p as PresetName;
  el.addEventListener('pointerenter', () => showPreset(n));
  el.addEventListener('focus', () => showPreset(n));
  el.addEventListener('click', () => { picked = n; showPreset(n); });
}
document.querySelector('.pk-logos')!.addEventListener('pointerleave', () => showPreset(picked));
document.querySelector('.pk-ramps')!.addEventListener('pointerleave', () => showPreset(picked));
$('pkCopy').addEventListener('click', e => copyText(codeFor(shownPk ?? picked), e.currentTarget as HTMLElement));
document.querySelector('.pk-frame')!.addEventListener('click', () => { const n = shownPk ?? picked; location.href = `./playground.html#preset=${n}&pattern=${patOf(n)}`; });
// patterns: pick one to see it in the current palette; pick the preset's own again to go back to it
document.querySelectorAll<HTMLElement>('.pk-pat').forEach(el => el.addEventListener('click', () => {
  const p = el.dataset.pat as Pattern, n = shownPk ?? picked;
  patPick = p === presets[n].pattern ? null : p;
  showPreset(n, true);
}));

// ---------- use cases: dark cards, each with a title, a line, a small tag and a little scene of product UI
// fragments (panels, chips, rows) around a heatable surface. Layout after the Figma reference: 3 + 1 + a wide card.
// stock photos from Unsplash (free licence), loaded from their CDN at the size each slot needs
const U = (id: string, w: number, h?: number) => `https://images.unsplash.com/${id}?w=${w}${h ? `&h=${h}` : ''}&q=70&auto=format&fit=crop`;
const PH = {
  crowdGold: 'photo-1470229722913-7c0e2dbbafd3', djDuo: 'photo-1775594143947-496a175f3f97',
  girl: 'photo-1721637635502-b0abaaa75edb', pink: 'photo-1568182254775-430665a96589', curls: 'photo-1528893057273-35e9c353ee76',
};
const img = (id: string, w: number, h: number, cls = 'cover', alt = '') => `<img class="${cls}" src="${U(id, w, h)}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async">`;
const av = (id: string) => img(id, 96, 96, 'av');
const panel = (head: string, meta: string, body: string, cls = '') => `<div class="fp ${cls}"><div class="fp-h"><span>${head}</span><span>${meta}</span></div><div class="fp-b">${body}</div></div>`;

// the reels: one look each, so the loop doubles as a tour of what the effect can do
const ARROW_L = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
const REELS: { live: ThermalWaveOptions; who: string; av: string; cap: string; likes: string; com: string; audio: string }[] = [
  { live: { text: 'RAVE\n03.07', preset: 'infrared', pattern: 'flow', fontFamily: 'Anton', fontWeight: 400 }, who: 'warehouse.nine', av: PH.djDuo, cap: 'Doors at 23:00. Bring your loudest friend.', likes: '18.2K', com: '412', audio: 'warehouse.nine · Original audio' },
  { live: { text: 'SONAR', preset: 'sonar', pattern: 'ripple', fontFamily: 'Unbounded', fontWeight: 900 }, who: 'low.orbit', av: PH.curls, cap: 'New single, out Friday. Listen with headphones.', likes: '9,804', com: '231', audio: 'Low Orbit · Sonar' },
  { live: { text: 'HEAT\nWAVE', preset: 'stage', pattern: 'flames', fontFamily: 'Anton', fontWeight: 400 }, who: 'kiln.fest', av: PH.pink, cap: 'Three days, two stages, one very hot weekend.', likes: '42.7K', com: '1,108', audio: 'kiln.fest · Lineup drop' },
  { live: { text: 'drift', preset: 'ice', pattern: 'swirl', fontFamily: 'Syne', fontWeight: 800 }, who: 'studio.mira', av: PH.girl, cap: 'Winter campaign, shot in one take.', likes: '6,311', com: '98', audio: 'studio.mira · Original audio' },
  { live: { text: 'LOUD', preset: 'acid', pattern: 'rings', fontFamily: '"Rubik Mono One"', fontWeight: 400 }, who: 'club.acid', av: PH.djDuo, cap: 'Fridays are loud again.', likes: '21.5K', com: '640', audio: 'club.acid · Loud (edit)' },
  { live: { text: 'after\nhours', preset: 'iron', pattern: 'contour', fontFamily: 'Syne', fontWeight: 800 }, who: 'northwind', av: PH.curls, cap: 'The after-hours capsule lands at midnight.', likes: '12.9K', com: '305', audio: 'northwind · Night Bus' },
  { live: { text: 'NOISE', preset: 'ash', pattern: 'interference', fontFamily: 'Unbounded', fontWeight: 900 }, who: 'grain.zine', av: PH.pink, cap: 'Issue 12 is about noise. Read it in print.', likes: '3,472', com: '57', audio: 'grain.zine · Static' },
  { live: { text: 'SUMMER\n26', preset: 'infrared', pattern: 'bands', fontFamily: 'Anton', fontWeight: 400 }, who: 'kiln.fest', av: PH.girl, cap: 'Early tickets are gone. Second wave opens soon.', likes: '30.1K', com: '922', audio: 'kiln.fest · Summer 26' },
  { live: { text: 'glow', preset: 'sonar', pattern: 'contour', fontFamily: 'Unbounded', fontWeight: 700 }, who: 'halcyon', av: PH.curls, cap: 'Live at Warehouse 9, the full set.', likes: '15.6K', com: '388', audio: 'Halcyon · Glow (live)' },
  { live: { text: 'OUT\nNOW', preset: 'acid', pattern: 'flames', fontFamily: 'Anton', fontWeight: 400 }, who: 'low.orbit', av: PH.djDuo, cap: 'The record is out. Turn it up.', likes: '24.3K', com: '701', audio: 'Low Orbit · Out Now' },
];
const I = {
  heart: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>',
  more: '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g></svg>',
  cam: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 18a3 3 0 1 1-2-2.8V5l11-2v12a3 3 0 1 1-2-2.8V6.4L9 7.7z"/></svg>',
};
// an iPhone 16 Pro (402 × 874 screen) playing a reel: status bar, the heated video, and the usual overlay
const reel = (r: typeof REELS[number]) => `<figure class="reel">
  <div class="iph"><div class="iph-screen">
    ${art({ ...r.live, fit: { y: 0.44, width: 0.78, height: 0.3 } }, 30, '', 'fill')}
    <div class="rl-ui">
      <div class="rl-status"><b>9:41</b><svg class="rl-sys" viewBox="0 0 68 12"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="4.5" y="5.5" width="3" height="6.5" rx="1"/><rect x="9" y="3" width="3" height="9" rx="1"/><rect x="13.5" y="0" width="3" height="12" rx="1"/><path d="M30 12l-2.2-2.6a3.4 3.4 0 0 1 4.4 0zM25.6 6.8a6.8 6.8 0 0 1 8.8 0l-1.3 1.5a4.8 4.8 0 0 0-6.2 0zM23.4 4.2a10.2 10.2 0 0 1 13.2 0l-1.3 1.5a8.2 8.2 0 0 0-10.6 0z"/><rect x="43" y=".5" width="22" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".45"/><rect x="45" y="2.5" width="16" height="7" rx="1.6"/><path d="M66.5 4v4a2 2 0 0 0 0-4z" opacity=".45"/></g></svg></div>
      <div class="rl-top"><b>Reels</b>${I.cam}</div>
      <div class="rl-side"><span>${I.heart}${r.likes}</span><span>${I.chat}${r.com}</span><span>${I.send}</span><span>${I.more}</span><span class="rl-disc">${av(r.av)}</span></div>
      <div class="rl-foot"><p class="rl-who">${av(r.av)}<b>${r.who}</b><span class="rl-follow">Follow</span></p><p class="rl-cap">${r.cap}</p><p class="rl-audio">${I.note}<span>${r.audio}</span></p></div>
      <span class="rl-home"></span>
    </div>
  </div></div>
  <figcaption>${String(r.live.preset).toUpperCase()} · ${String(r.live.pattern).toUpperCase()}</figcaption>
</figure>`;

// the stage: a full-bleed venue photo, the effect on the screen above the crowd, and the set list in a corner
const STAGE = `<article class="arc-item stage-slide" data-name="Stages">
  <div class="venue">${img(PH.crowdGold, 1400, 800, 'cover', 'Festival crowd in front of a stage')}
    <div class="stagescreen">${art({ text: 'LIVE', preset: 'stage', fontFamily: '"Rubik Mono One"', fontWeight: 400, fit: { y: 0.46, width: 0.56, height: 0.42 } }, 12, '', 'fill')}</div>
    ${img(PH.crowdGold, 1400, 800, 'cover crowd-front')}</div>
  <header class="ss-head"><span class="uc-tag"><i class="rec"></i>STAGE · LIVE</span><h3>Stages</h3><p>Screens behind the DJ. Any word, any palette, played live from a laptop.</p></header>
  ${panel('Set list', '<i class="ok"></i>Warehouse 9', [
    ['22:30', 'Low Orbit', 'stage · flames', 'live', 'on'],
    ['00:00', 'Halcyon', 'sonar · ripple', 'next', ''],
    ['01:30', 'Closing', 'infrared · swirl', 'next', ''],
  ].map(([t, a, look, st, c]) => `<p class="row ${c}"><span>${t}</span><b>${a}</b><span>${look}</span><em>${st}</em></p>`).join(''), 'sg-list')}
</article>`;
// five on the curve: two reels, the stage in the middle, two reels
const PICK = [3, 1, -1, 4, 0];
$('uses-cards').innerHTML = `<div class="arc-track">${PICK.map(i => i < 0 ? STAGE : reel(REELS[i]).replace('<figure class="reel">', `<figure class="arc-item reel" data-name="${REELS[i].who}">`)).join('')}</div>
  <div class="arc-nav"><button class="arc-btn" type="button" data-step="-1" aria-label="Previous">${ARROW_L}</button><span class="arc-dots">${PICK.map(() => '<i></i>').join('')}</span><button class="arc-btn" type="button" data-step="1" aria-label="Next">${ARROW_R}</button></div>`;

// the curve: every item sits on one long loop and is placed by its distance from the middle. Further out drops
// lower and leans away, like cards held in a fan. Drag, swipe, scroll sideways or use the arrows: it settles on the
// nearest item, and the one in the middle is the one that heats up.
const arcCenter: { el: HTMLElement | null } = { el: null };
(() => {
  const root = $('uses-cards'), track = root.querySelector<HTMLElement>('.arc-track')!;
  const items = [...track.querySelectorAll<HTMLElement>('.arc-item')], dots = [...root.querySelectorAll<HTMLElement>('.arc-dots i')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const GAP = () => (innerWidth < 700 ? 8 : 34);
  let c: number[] = [], L = 1, s = 0, target = 0, vel = 0, dragging = false, moved = 0, hover = false, seen = false, idleAt = 0;
  const wrapC = (d: number) => ((d % L) + L * 1.5) % L - L / 2;
  const measure = () => {
    const w = items.map(el => el.offsetWidth), g = GAP();
    let x = 0; c = w.map(wi => { const m = x + wi / 2; x += wi + g; return m; }); L = x;
    const mid = items.findIndex(el => el.classList.contains('stage-slide'));
    if (!arcCenter.el) s = target = c[mid];
    track.style.height = `${Math.max(...items.map(el => el.offsetHeight)) + (innerWidth < 700 || innerHeight < 500 ? 48 : 120)}px`;
  };
  const nearest = (at: number) => c.reduce((bi, ci, i) => Math.abs(wrapC(ci - at)) < Math.abs(wrapC(c[bi] - at)) ? i : bi, 0);
  const go = (i: number) => { target = s + wrapC(c[(i + c.length) % c.length] - s); idleAt = performance.now(); };
  const place = () => {
    const R = innerWidth < 700 ? 560 : 1100, half = innerWidth / 2;
    for (let i = 0; i < items.length; i++) {
      const dx = wrapC(c[i] - s), a = dx / R;
      const y = R * (1 - Math.cos(a)) * 0.55, rot = a * 0.42 * 57.3, k = 1 - Math.min(0.16, Math.abs(dx) / R * 0.22);
      const fade = Math.max(0, Math.min(1, 1 - (Math.abs(dx) - half - 40) / 220));
      const el = items[i];
      el.style.transform = `translate(-50%, 0) translate3d(${dx.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${k.toFixed(3)})`;
      el.style.opacity = String(fade);
      el.style.zIndex = String(100 - Math.round(Math.abs(dx) / 10));
    }
    const ci = nearest(s);
    dots.forEach((d, i) => d.classList.toggle('on', i === ci));
    items.forEach((el, i) => el.classList.toggle('center', i === ci));
    if (arcCenter.el !== items[ci]) { arcCenter.el = items[ci]; root.dispatchEvent(new Event('arc:center')); }
  };
  // drag with a finger or the mouse; a short flick carries on to the next item
  let x0 = 0, s0 = 0, lastX = 0, lastT = 0, downOn: HTMLElement | null = null;
  track.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    downOn = (e.target as HTMLElement).closest<HTMLElement>('.arc-item');
    dragging = true; moved = 0; x0 = lastX = e.clientX; s0 = s; lastT = e.timeStamp; vel = 0;
    track.setPointerCapture(e.pointerId); track.classList.add('drag');
  });
  track.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dt = Math.max(1, e.timeStamp - lastT);
    vel = 0.8 * vel + 0.2 * ((lastX - e.clientX) / dt); lastX = e.clientX; lastT = e.timeStamp;
    moved = Math.max(moved, Math.abs(e.clientX - x0));
    s = target = s0 - (e.clientX - x0);
  });
  // a tap (no real movement) on a side item brings it to the middle; pointer capture means the click itself lands
  // on the track, so the item is remembered from the moment the finger went down
  const tapAt = (x: number, y: number) => {
    const under = document.elementsFromPoint(x, y).map(el => el.closest<HTMLElement>('.arc-item')).find(Boolean) ?? downOn;
    if (under && !under.classList.contains('center')) return go(items.indexOf(under));
    const mid = items.find(el => el.classList.contains('center'))!.getBoundingClientRect();
    if (x < mid.left) go(nearest(target) - 1); else if (x > mid.right) go(nearest(target) + 1);
  };
  const release = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false; track.classList.remove('drag');
    if (moved <= 6 && e.type === 'pointerup') tapAt(e.clientX, e.clientY);
    else go(nearest(s + vel * 260));
    downOn = null; idleAt = performance.now();
  };
  track.addEventListener('pointerup', release); track.addEventListener('pointercancel', release);
  // after a drag, swallow the click so nothing inside reacts
  track.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  // a trackpad's sideways scroll moves it too, then it settles
  let wt = 0;
  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); s = target = s + e.deltaX; clearTimeout(wt); wt = window.setTimeout(() => go(nearest(s)), 140);
  }, { passive: false });
  root.querySelectorAll<HTMLElement>('.arc-btn').forEach(b => b.addEventListener('click', () => go(nearest(target) + Number(b.dataset.step))));
  root.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(nearest(target) + (e.key === 'ArrowRight' ? 1 : -1)); } });
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
  root.addEventListener('pointerleave', () => { hover = false; idleAt = performance.now(); });
  new IntersectionObserver(es => { seen = es.some(e => e.isIntersecting); idleAt = performance.now(); }).observe(root);
  new ResizeObserver(() => { measure(); place(); }).observe(track);
  // left alone, it moves on to the next one every few seconds
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (seen && !dragging && !hover && !still.matches && !document.hidden && now - idleAt > 4200) go(nearest(target) + 1);
    if (!dragging) { const d = target - s; s += Math.abs(d) < 0.3 ? d : d * (1 - Math.exp(-dt * (still.matches ? 30 : 7.5))); }
    if (seen || dragging) place();
    requestAnimationFrame(tick);
  };
  measure(); place(); requestAnimationFrame(tick);
})();

// each reel gets a real frame of its look: one hidden engine draws them all once, then goes away
(() => {
  const reelArts = [...document.querySelectorAll<HTMLElement>('#uses-cards .reel .art')];
  let done = false;
  const bake = async () => {
    if (done) return; done = true;
    const fams = [...new Set(REELS.map(r => `${r.live.fontWeight} 40px ${r.live.fontFamily}`))];
    await Promise.all(fams.map(f => document.fonts.load(f).catch(() => null)));
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;left:-2000px;top:0;width:324px;height:705px;pointer-events:none;visibility:hidden';
    document.body.append(cv);
    await new Promise(r => requestAnimationFrame(r));
    const eng = thermalWave(cv, { resolution: 1, reveal: false, paused: true, cursorHeat: 0, respectReducedMotion: false });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shots = new Map<string, string>();
    for (const el of reelArts) {
      const key = el.dataset.live!;
      if (!shots.has(key)) {
        const o = JSON.parse(key) as ThermalWaveOptions, look = presets[(o.preset ?? 'stage') as PresetName];
        eng.set({ text: '', image: null, speed: 0.35, warp: 1.3, ...look, palette: look.palette, ...o, reveal: false, paused: true, seed: shots.size * 7.3 });
        // the title texture uploads after a font check, so give it a moment before drawing the frame
        await new Promise(r => setTimeout(r, 60));
        await new Promise(r => requestAnimationFrame(r));
        shots.set(key, eng.snapshot());
      }
      const poster = el.querySelector<HTMLElement>('.poster')!;
      poster.style.background = `center / cover no-repeat url(${shots.get(key)})`;
      el.classList.add('still');
    }
    eng.destroy(); cv.remove();
  };
  new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); bake(); } }, { rootMargin: '600px' }).observe($('uses-cards'));
})();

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

// the item in the middle of the curve is the heated one; on a desktop, pointing at another one heats that instead
let hoverArt: HTMLElement | null = null, zoneSeen = false;
const want = () => hoverArt ?? (zoneSeen ? arcCenter.el?.querySelector<HTMLElement>('.art') ?? null : null);
const sync = () => { const h = want(); if (h) attach(h); else rest(); };
$('uses-cards').addEventListener('arc:center', sync);
new IntersectionObserver(es => { zoneSeen = es.some(e => e.isIntersecting); sync(); }, { threshold: 0.35 }).observe($('uses-cards'));
if (matchMedia('(hover: hover)').matches) for (const it of document.querySelectorAll<HTMLElement>('#uses-cards .arc-item')) {
  const h = it.querySelector<HTMLElement>('.art')!;
  it.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !document.querySelector('.arc-track.drag')) { hoverArt = h; sync(); } });
  it.addEventListener('pointerleave', () => { if (hoverArt === h) { hoverArt = null; sync(); } });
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

showPreset('stage');

// ---------- the coffee nudge: one small, polite card in the bottom right.
// It waits until someone has really looked around (past the presets, or 40 seconds in), never shows while the
// coffee section is on screen, and once closed or clicked it stays away for two weeks.
(() => {
  const KEY = 'tw-nudge', WAIT = 14 * 864e5;
  try { if (Date.now() - Number(localStorage.getItem(KEY) ?? 0) < WAIT) return; } catch { /* storage blocked: still fine to show once */ }
  const card = document.createElement('aside');
  card.className = 'nudge-card'; card.setAttribute('aria-label', 'Support thermal-wave');
  card.innerHTML = `<span class="nc-ember" aria-hidden="true"><svg viewBox="0 0 24 24"><g><ellipse cx="8.5" cy="9.5" rx="1.6" ry="2" fill="currentColor"/><ellipse cx="15.5" cy="9.5" rx="1.6" ry="2" fill="currentColor"/></g><path d="M7 14.5c2.8 3.2 7.2 3.2 10 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span>
    <p><b>Enjoying the heat?</b><span>A coffee keeps thermal-wave free and warm.</span></p>
    <a class="btn sm light" data-arrow target="_blank" rel="noopener" href="${SITE.coffee}"><span class="txt">Buy me a coffee</span></a>
    <button class="nc-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;
  document.body.append(card);
  arrowTiles(card);
  let done = false, ready = false;
  const coffee = $('coffee'), presetsSec = $('presets');
  const remember = () => { done = true; card.classList.remove('on'); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
  card.querySelector('.nc-x')!.addEventListener('click', remember);
  card.querySelector('a')!.addEventListener('click', remember);
  const check = () => {
    if (done) return;
    if (!ready && presetsSec.getBoundingClientRect().bottom < innerHeight * 0.6) ready = true;
    const r = coffee.getBoundingClientRect();
    card.classList.toggle('on', ready && !(r.top < innerHeight && r.bottom > 0));
  };
  setTimeout(() => { ready = true; check(); }, 40000);
  addEventListener('scroll', () => requestAnimationFrame(check), { passive: true });
})();
