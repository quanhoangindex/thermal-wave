import { thermalWave, presets, paletteCss, type PresetName, type Variant } from '../src';

const $ = (id: string) => document.getElementById(id)!;

const FONTS = [
  { name: 'Unbounded', family: 'Unbounded', weight: 900, upper: true, track: -0.02 },
  { name: 'Syne', family: 'Syne', weight: 800, upper: true, track: -0.03 },
  { name: 'Anton', family: 'Anton', weight: 400, upper: true, track: 0.01 },
  { name: 'Climate Crisis', family: '"Climate Crisis"', weight: 400, upper: true, track: 0 },
  { name: 'Rubik Mono One', family: '"Rubik Mono One"', weight: 400, upper: true, track: -0.02 },
  { name: 'Your casing', family: 'Syne', weight: 800, upper: false, track: -0.03 },
];
const PRESETS = Object.keys(presets) as PresetName[];
const label = (p: string) => p[0].toUpperCase() + p.slice(1);

type Key = 'softness' | 'melt' | 'textHeat' | 'halo' | 'warp' | 'scale' | 'speed' | 'backgroundHeat' | 'grain' | 'cursorHeat';
const SLIDERS: Record<string, [Key, string, number, number, number][]> = {
  slText: [['softness', 'Softness', 0.1, 1.6, 0.01], ['melt', 'Melt', 0, 2, 0.01], ['textHeat', 'Text heat', 0, 1, 0.01], ['halo', 'Cold halo', 0, 1.5, 0.01]],
  slField: [['warp', 'Warp', 0, 3, 0.01], ['scale', 'Scale', 0.4, 4, 0.01], ['speed', 'Speed', 0, 1.5, 0.01], ['backgroundHeat', 'Background heat', 0, 1, 0.01]],
  slFinish: [['grain', 'Grain', 0, 0.3, 0.005], ['cursorHeat', 'Cursor heat', 0, 1, 0.01]],
};

const canvas = $('c') as HTMLCanvasElement;
let font = 0;

// fit the title into the part of the screen the panel leaves free
const fit = () => {
  const panel = innerWidth > 760 && !document.body.classList.contains('bare') ? 372 : 0;
  const free = (innerWidth - panel) / innerWidth;
  return { x: free / 2, width: free * (innerWidth > 760 ? 0.84 : 0.9), height: 0.62 };
};
const fontOpts = () => { const f = FONTS[font]; return { fontFamily: f.family, fontWeight: f.weight, uppercase: f.upper, letterSpacing: f.track }; };

const fx = thermalWave(canvas, { text: 'HEAT', preset: 'stage', ...fontOpts(), fit: fit() });
const o = () => fx.options;

// ---------- controls
$('fonts').innerHTML = FONTS.map((f, i) =>
  `<button type="button" data-i="${i}" style="font:${f.weight} 17px ${f.family}${f.upper ? '' : ';text-transform:none'}">${f.upper ? f.name.toUpperCase() : f.name}</button>`).join('');
$('pals').innerHTML = PRESETS.map(p => `<button type="button" data-p="${p}"><i style="background:${paletteCss(presets[p].palette)}"></i>${label(p)}</button>`).join('');
for (const id in SLIDERS) $(id).innerHTML = SLIDERS[id].map(([k, l, min, max, step]) =>
  `<div class="sl"><label for="s-${k}">${l}</label><output id="o-${k}"></output><input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}"></div>`).join('');

const fmt = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
const writeCode = () => {
  const s = o(), f = FONTS[font];
  $('code').textContent =
`import { thermalWave } from 'thermal-wave';

thermalWave(canvas, {
  text: ${JSON.stringify(s.text)},
  fontFamily: '${f.family.replace(/"/g, '')}', fontWeight: ${f.weight},
  palette: [${s.palette.map(c => `'${c}'`).join(', ')}],
  variant: '${s.variant}',
  softness: ${fmt(s.softness)}, melt: ${fmt(s.melt)},
  textHeat: ${fmt(s.textHeat)}, halo: ${fmt(s.halo)},
  warp: ${fmt(s.warp)}, scale: ${fmt(s.scale)}, speed: ${fmt(s.speed)},
  backgroundHeat: ${fmt(s.backgroundHeat)}, grain: ${fmt(s.grain)},
});`;
};
const sync = () => {
  const s = o();
  document.querySelectorAll<HTMLButtonElement>('#fonts button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i! === font)));
  document.querySelectorAll<HTMLButtonElement>('#pals button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === s.preset && s.palette.join() === presets[s.preset].palette.join())));
  document.querySelectorAll<HTMLButtonElement>('#style button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === '1') === (s.variant === 'outline'))));
  for (const id in SLIDERS) for (const [k] of SLIDERS[id]) { ($('s-' + k) as HTMLInputElement).value = String(s[k]); $('o-' + k).textContent = fmt(s[k]); }
  $('stops').innerHTML = s.palette.map((c, i) => `<input type="color" value="${c}" data-i="${i}" aria-label="Palette stop ${i + 1}">`).join('');
  writeCode();
};

let tt = 0;
$('text').addEventListener('input', e => {
  const v = (e.target as HTMLTextAreaElement).value;
  clearTimeout(tt); tt = window.setTimeout(() => { fx.set({ text: v }); writeCode(); $('sr').textContent = v; }, 200);
});
$('fonts').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  font = +b.dataset.i!; fx.set(fontOpts()); fx.replay(); sync();
});
$('pals').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  fx.set({ preset: b.dataset.p as PresetName, palette: b.dataset.p as PresetName }); sync();
});
$('stops').addEventListener('input', e => {
  const t = e.target as HTMLInputElement; if (t.dataset.i == null) return;
  const p = o().palette.slice(); p[+t.dataset.i] = t.value; fx.set({ palette: p }); writeCode();
});
$('style').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  fx.set({ variant: (b.dataset.v === '1' ? 'outline' : 'filled') as Variant }); sync();
});
for (const id in SLIDERS) for (const [k] of SLIDERS[id]) $('s-' + k).addEventListener('input', e => {
  const v = +(e.target as HTMLInputElement).value; fx.set({ [k]: v }); $('o-' + k).textContent = fmt(v); writeCode();
});
$('replay').addEventListener('click', () => { fx.set({ seed: Math.random() * 100 }); fx.replay(); });

const bare = () => {
  document.body.classList.toggle('bare');
  $('bare').textContent = document.body.classList.contains('bare') ? 'Show UI' : 'Hide UI';
  fx.set({ fit: fit() }); fx.replay();
};
$('bare').addEventListener('click', bare);
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).closest('textarea,input')) return;
  if (e.key === 'h' || e.key === 'H') bare();
  if (e.key === 'Escape' && document.body.classList.contains('bare')) bare();
});
canvas.addEventListener('click', () => { if (document.body.classList.contains('bare')) bare(); else document.body.classList.remove('open-panel'); });
$('tog').addEventListener('click', () => document.body.classList.add('open-panel'));
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => fx.set({ fit: fit() }), 150); });

$('copy').addEventListener('click', async e => {
  const b = e.currentTarget as HTMLButtonElement;
  try { await navigator.clipboard.writeText($('code').textContent!); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked here'; }
  setTimeout(() => (b.textContent = 'Copy code'), 1800);
});
const fsb = $('fs');
fsb.addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { fsb.textContent = 'Blocked here'; setTimeout(() => (fsb.textContent = 'Full screen'), 2000); }
});
document.addEventListener('fullscreenchange', () => (fsb.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'));

sync();
