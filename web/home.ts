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

// ---------- use cases: the effect inside real screens. Browsers, phones and a stage display, in a bento.
const status = `<div class="ph-status"><span>9:41</span><i class="island"></i><span class="ph-sig"><i></i><i></i><i></i><b></b></span></div>`;
const phone = (inner: string) => `<div class="phone"><div class="ph-screen">${status}${inner}</div></div>`;
const browser = (url: string, inner: string) => `<div class="browser"><div class="br-bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">${url}</span><span></span></div><div class="br-page">${inner}</div></div>`;
const PLAY = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
const SKIP = (d: string) => `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg>`;
const HEART = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

// stock photos from Unsplash (free licence), loaded from their CDN at the size each slot needs
const U = (id: string, w: number, h?: number) => `https://images.unsplash.com/${id}?w=${w}${h ? `&h=${h}` : ''}&q=70&auto=format&fit=crop`;
const PH = {
  puffer: 'photo-1769689388217-c3c8fec7099d', coat: 'photo-1684283377169-e3dcfec7790c', tan: 'photo-1608976198709-5e70a09b9ff0',
  green: 'photo-1578432156830-0ca0d7913b7f', red: 'photo-1664515226058-03952a19bd76', suit: 'photo-1629511565591-a1d494ad6c58',
  bw: 'photo-1532332248682-206cc786359f', crowdPink: 'photo-1540039155733-5bb30b53aa14', crowdGold: 'photo-1470229722913-7c0e2dbbafd3',
  crowdBlue: 'photo-1758550445758-165aeab5b26e', djDuo: 'photo-1775594143947-496a175f3f97', djSolo: 'photo-1516873240891-4bf014598ab4',
  girl: 'photo-1721637635502-b0abaaa75edb', pink: 'photo-1568182254775-430665a96589', curls: 'photo-1528893057273-35e9c353ee76',
  deck: 'photo-1785102999834-41d7ab0bb6f4', amber: 'photo-1601148071764-8c3f50e9ab20', gold: 'photo-1616714109948-c74fe5029a4d',
};
const img = (id: string, w: number, h: number, cls = '', alt = '') => `<img class="${cls}" src="${U(id, w, h)}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async">`;
const av = (id: string, cls = 'av') => img(id, 96, 96, cls);
const VERIFIED = '<svg class="vf" viewBox="0 0 24 24"><path fill="#3aa0ff" d="M12 2l2.4 2.2 3.2-.4.9 3.1 2.9 1.5-1 3.1 1 3.1-2.9 1.5-.9 3.1-3.2-.4L12 22l-2.4-2.2-3.2.4-.9-3.1-2.9-1.5 1-3.1-1-3.1 2.9-1.5.9-3.1 3.2.4z"/><path fill="#fff" d="M10.6 15.4 7.4 12.2l1.4-1.4 1.8 1.8 4.6-4.6 1.4 1.4z"/></svg>';
const BAG = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0"/></svg>';

const USES: { name: string; wide?: boolean; full?: boolean; device: string }[] = [
  { name: 'Heroes', wide: true, device: browser('northwind.studio', `
    <div class="pg-nav"><b>northwind</b><span>Shop</span><span>Lookbook</span><span>Journal</span><span class="pg-cart">${BAG}<i>2</i></span><em>Join the list</em></div>
    <div class="hr">
      ${art({ text: 'COLD\nSEASON', preset: 'iron', fontFamily: 'Syne', fontWeight: 800, fit: { x: 0.5, y: 0.42, width: 0.76, height: 0.5 } }, 13, `
        <div class="pg-hero"><span>FW26 · Drop 01 · Out Friday</span><div><em>Shop the drop</em><u>Watch the film</u></div></div>`, 'pg-art')}
      <figure class="hr-shot">${img(PH.puffer, 520, 700, 'cover', 'Model in a black puffer jacket')}<figcaption><b>Shell Puffer</b><span>€320</span></figcaption></figure>
    </div>
    <div class="pg-row">
      ${[[PH.green, 'Field Jacket', '€240'], [PH.tan, 'Canvas Chore Coat', '€210'], [PH.red, 'Signal Shell', '€260'], [PH.suit, 'Night Suit', '€390']].map(([id, n, pr]) => `<figure>${img(id, 300, 360, 'cover', n)}<figcaption><b>${n}</b><span>${pr}</span></figcaption></figure>`).join('')}
    </div>`) },
  { name: 'Stories', device: phone(art({ text: 'RAVE\n03.07', preset: 'infrared', fontFamily: 'Anton', fontWeight: 400, fit: { y: 0.31, width: 0.74, height: 0.3 } }, 21, `
      <div class="st-top"><span class="st-bars"><i class="on"></i><i></i><i></i></span><span class="st-who">${av(PH.djDuo)}<b>warehouse.nine</b>${VERIFIED}<em>2h</em></span></div>
      <figure class="st-stick">${img(PH.crowdPink, 300, 220, 'cover', 'Crowd at the last party')}<figcaption>last time ↓</figcaption></figure>
      <span class="st-tag">@lowtide.wav</span>
      <div class="st-foot"><span class="st-lineup">Doors 23:00 · Warehouse 9</span><div><span class="st-reply">Send message</span>${HEART}<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg></div></div>`, 'fill')) },
  { name: 'Covers', device: phone(`
      <div class="pl-bgimg">${img(PH.djSolo, 400, 860, 'cover')}</div>
      <div class="pl-top"><span>Playing from album</span><b>Side A</b></div>
      ${art({ text: 'SIDE A', preset: 'acid', fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.76, height: 0.3 } }, 15, '', 'pl-cover')}
      <div class="pl-meta"><div><b>Side A</b><span>Low Orbit</span></div>${HEART}</div>
      <div class="pl-bar"><i></i></div><div class="pl-time"><span>1:12</span><span>3:48</span></div>
      <div class="pl-ctl">${SKIP('M6 6h2v12H6zM9.5 12 18 18V6z')}<b>${PLAY}</b>${SKIP('M16 6h2v12h-2zM6 18l8.5-6L6 6z')}</div>
      <div class="pl-next"><span>Up next</span>${[[PH.amber, 'Night Bus', 'Low Orbit'], [PH.gold, 'Amber Room', 'Halcyon']].map(([id, t, a]) => `<div>${img(id, 96, 96, 'cover')}<p><b>${t}</b><span>${a}</span></p></div>`).join('')}</div>`) },
  { name: 'Drops', wide: true, device: browser('archive.store/drop-07', `
    <div class="pg-nav"><b>ARCHIVE</b><span>Shop</span><span>Drops</span><span>About</span><span class="pg-cart">${BAG}<i>0</i></span></div>
    <div class="dr">
      <div class="dr-gal">
        ${art({ text: 'NEW\nDROP', preset: 'ash', fontFamily: 'Unbounded', fontWeight: 900, fit: { y: 0.5, width: 0.74, height: 0.42 } }, 15, '', 'dr-art')}
        <div class="dr-thumbs">${[PH.coat, PH.bw, PH.puffer].map(id => img(id, 200, 240, 'cover')).join('')}<span>+4</span></div>
      </div>
      <div class="dr-info"><span class="lbl">Drop 07 · Limited to 300</span><b>Heat Shell Jacket</b><span class="dr-price">€240</span>
        <span class="dr-sizes"><i>S</i><i class="on">M</i><i>L</i><i>XL</i></span>
        <span class="lbl">Opens in</span><span class="cd">02:14:33</span><em>Notify me</em>
        <span class="dr-social"><span class="avs">${av(PH.girl)}${av(PH.curls)}${av(PH.pink)}</span>1,284 waiting</span></div>
    </div>`) },
  { name: 'Stages', full: true, device: `<div class="venue">${img(PH.crowdGold, 1200, 675, 'cover', 'Festival crowd in front of a stage')}
      <div class="stagescreen">${art({ text: 'LIVE', preset: 'stage', fontFamily: '"Rubik Mono One"', fontWeight: 400, fit: { y: 0.46, width: 0.56, height: 0.42 } }, 12, `
        <span class="on-air"><i></i>On air</span><div class="lineup"><span><b>21:00</b> Set one</span><span class="now"><b>22:30</b> Set two</span><span><b>00:00</b> Closing</span></div>`, 'fill')}</div>
      ${img(PH.crowdGold, 1200, 675, 'cover crowd-front')}</div>` },
];
$('uses-cards').innerHTML = USES.map((u, i) => `<figure class="uc${u.wide ? ' span2' : ''}${u.full ? ' span3' : ''}">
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

const hosts = [...document.querySelectorAll<HTMLElement>('#uses-cards .art')];
const canHover = matchMedia('(hover: hover)').matches;
const shown = (el: HTMLElement) => {           // its middle is in view and not covered by a later section
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false;
  const hit = document.elementFromPoint(x, y);
  return !!hit && (el.contains(hit) || el === hit);
};
if (canHover) for (const h of hosts) {
  const wrap = h.closest<HTMLElement>('.uc')!;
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
