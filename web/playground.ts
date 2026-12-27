import '@fontsource/climate-crisis/latin-400.css';
import { thermalWave, presets, paletteCss, PATTERNS, TEXTURES, type PresetName, type Variant, type Pattern, type Texture } from '../src';
import { SITE } from './config';
import { canExportVideo, exportVideo, videoSize, type VideoSettings } from './video';
import { heatButtons, arrowTiles, toast, copyText, setLabel } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const qa = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const PRESETS = Object.keys(presets) as PresetName[];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// ---------- fonts
interface Font { name: string; family: string; weight: number; upper: boolean; track: number }
const FONTS: Font[] = [
  { name: 'Unbounded', family: 'Unbounded', weight: 900, upper: true, track: -0.02 },
  { name: 'Syne', family: 'Syne', weight: 800, upper: true, track: -0.03 },
  { name: 'Anton', family: 'Anton', weight: 400, upper: true, track: 0.01 },
  { name: 'Climate Crisis', family: '"Climate Crisis"', weight: 400, upper: true, track: 0 },
  { name: 'Rubik Mono One', family: '"Rubik Mono One"', weight: 400, upper: true, track: -0.02 },
  { name: 'Syne, your casing', family: 'Syne', weight: 800, upper: false, track: -0.03 },
];

// ---------- state: everything a look is made of. Share links carry it; undo walks it.
type Num = 'softness' | 'melt' | 'textHeat' | 'halo' | 'warp' | 'scale' | 'speed' | 'backgroundHeat' | 'grain' | 'cursorHeat' | 'textureSize';
interface State extends Record<Num, number> {
  text: string; font: number; variant: Variant; preset: PresetName; palette: string[]; pattern: Pattern; texture: Texture;
  format: 'full' | '16:9' | '9:16' | '1:1'; source: 'text' | 'logo'; seed: number;
}
const BASE = { softness: 0.6, melt: 0.9, warp: 1.3, scale: 1.5, speed: 0.35, grain: 0.045, cursorHeat: 0.5, textureSize: 1 };
// smooth textures have no dots or lines to size
const SIZED: Texture[] = ['grain', 'dither', 'halftone', 'pixel', 'lines', 'ascii', 'ribbed'];
const fromPreset = (p: PresetName) => {
  const v = presets[p];
  return { preset: p, palette: v.palette.slice(), variant: v.variant, textHeat: v.textHeat, halo: v.halo, backgroundHeat: v.backgroundHeat, pattern: v.pattern };
};
let S: State = { text: 'HEAT', font: 0, format: 'full', source: 'text', seed: Math.random() * 100, texture: 'clean', ...BASE, ...fromPreset('stage') };
const defaultOf = (k: Num): number => (k in BASE ? BASE[k as keyof typeof BASE] : presets[S.preset][k as 'textHeat' | 'halo' | 'backgroundHeat']);

const SLIDERS: Record<string, [Num, string, number, number, number][]> = {
  slType: [['softness', 'Softness', 0.1, 1.6, 0.01], ['melt', 'Melt', 0, 2, 0.01], ['textHeat', 'Text heat', 0, 1, 0.01], ['halo', 'Cold halo', 0, 1.5, 0.01]],
  slTexture: [['textureSize', 'Texture size', 0.5, 3, 0.05]],
  slField: [['warp', 'Warp', 0, 3, 0.01], ['scale', 'Scale', 0.4, 4, 0.01], ['speed', 'Speed', 0, 1.5, 0.01], ['backgroundHeat', 'Background heat', 0, 1, 0.01], ['grain', 'Grain', 0, 0.3, 0.005], ['cursorHeat', 'Cursor heat', 0, 1, 0.01]],
};

// share links: #s=<base64 json>; the homepage cards link with #preset=<name>
const encode = (s: State) => btoa(unescape(encodeURIComponent(JSON.stringify({ ...s, source: 'text' })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (h: string): Partial<State> | null => {
  try { return JSON.parse(decodeURIComponent(escape(atob(h.replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; }
};
{
  const h = new URLSearchParams(location.hash.slice(1));
  const p = h.get('preset') as PresetName | null, s = h.get('s');
  if (p && presets[p]) S = { ...S, ...fromPreset(p) };
  const pt = h.get('pattern') as Pattern | null;
  if (pt && PATTERNS.includes(pt)) S.pattern = pt;
  const tx = h.get('texture') as Texture | null;
  if (tx && TEXTURES.includes(tx)) S.texture = tx;
  if (s) { const d = decode(s); if (d) S = { ...S, ...d, font: Math.min(FONTS.length - 1, Math.max(0, d.font ?? 0)) }; }
}

// ---------- the effect
const canvas = $<HTMLCanvasElement>('c');
let customFont: Font | null = null, logo: string | null = null;
const font = () => (S.font === -1 && customFont) ? customFont : FONTS[Math.max(0, S.font)];
const fit = () => {
  const panel = S.format === 'full' && innerWidth > 760 && !document.body.classList.contains('bare') ? 386 : 0;
  const free = (innerWidth - panel) / innerWidth;
  return S.format === 'full' ? { x: free / 2, y: 0.5, width: free * 0.84, height: 0.6 } : { x: 0.5, y: 0.5, width: 0.84, height: 0.6 };
};
const effectOptions = () => {
  const f = font();
  return {
    text: S.text, fontFamily: f.family, fontWeight: f.weight, uppercase: f.upper, letterSpacing: f.track,
    image: S.source === 'logo' ? logo : null, palette: S.palette, variant: S.variant, pattern: S.pattern, texture: S.texture, textureSize: S.textureSize, seed: S.seed, fit: fit(),
    softness: S.softness, melt: S.melt, textHeat: S.textHeat, halo: S.halo, warp: S.warp, scale: S.scale,
    speed: S.speed, backgroundHeat: S.backgroundHeat, grain: S.grain, cursorHeat: S.cursorHeat,
  };
};
const fx = thermalWave(canvas, effectOptions());

// ---------- history
let past: string[] = [], future: string[] = [], committed = JSON.stringify(S), ht = 0;
const commit = () => {
  const now = JSON.stringify(S);
  if (now === committed) return;
  past.push(committed); if (past.length > 80) past.shift();
  future = []; committed = now; syncHistory();
};
const commitSoon = () => { clearTimeout(ht); ht = window.setTimeout(commit, 350); };
const syncHistory = () => { $<HTMLButtonElement>('undo').disabled = !past.length; $<HTMLButtonElement>('redo').disabled = !future.length; };
const travel = (from: string[], to: string[]) => {
  clearTimeout(ht); commit();
  const s = from.pop(); if (!s) return;
  to.push(committed); committed = s; S = JSON.parse(s);
  apply(); syncHistory();
};

// ---------- build the controls
$('swatches').innerHTML = PRESETS.map(p => `<button type="button" data-p="${p}" title="${cap(p)}" aria-label="${cap(p)} preset" style="background:${paletteCss(presets[p].palette, 135)}"></button>`).join('');
$('pals').innerHTML = PRESETS.map(p => `<button type="button" data-p="${p}"><i style="background:${paletteCss(presets[p].palette)}"></i>${cap(p)}</button>`).join('');
const renderFonts = () => {
  const list = [...FONTS.map((f, i) => ({ f, i })), ...(customFont ? [{ f: customFont, i: -1 }] : [])];
  $('fonts').innerHTML = list.map(({ f, i }) =>
    `<button type="button" data-i="${i}" style="font:${f.weight} 16px ${f.family}${f.upper ? ';text-transform:uppercase' : ''}">${f.upper ? f.name : f.name}</button>`).join('');
};
renderFonts();
for (const id in SLIDERS) $(id).innerHTML = SLIDERS[id].map(([k, l, min, max, step]) =>
  `<div class="sl"><label for="s-${k}">${l}</label><output id="o-${k}"></output><input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}" title="Double-click to reset"></div>`).join('');

const fmt = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
const press = (sel: string, on: (b: HTMLElement) => boolean) => qa(sel).forEach(b => b.setAttribute('aria-pressed', String(on(b))));
const sync = () => {
  const ta = $<HTMLTextAreaElement>('text');
  if (document.activeElement !== ta) ta.value = S.text;
  ta.classList.toggle('cased', !font().upper);
  const presetLook = S.palette.join() === presets[S.preset].palette.join();
  press('#swatches button', b => presetLook && b.dataset.p === S.preset);
  press('#pals button', b => presetLook && b.dataset.p === S.preset);
  press('#fonts button', b => +b.dataset.i! === S.font);
  press('#variant button', b => b.dataset.v === S.variant);
  press('#format button', b => b.dataset.v === S.format);
  press('#pattern button', b => b.dataset.v === S.pattern);
  press('#texture button', b => b.dataset.v === S.texture);
  $('slTexture').hidden = !SIZED.includes(S.texture);
  press('#source button', b => b.dataset.v === S.source);
  $('textBox').hidden = S.source !== 'text'; $('logoBox').hidden = S.source !== 'logo';
  for (const id in SLIDERS) for (const [k] of SLIDERS[id]) {
    const el = $<HTMLInputElement>('s-' + k);
    el.value = String(S[k]); $('o-' + k).textContent = fmt(S[k]);
    el.style.setProperty('--p', String((+el.value - +el.min) / (+el.max - +el.min || 1)));
  }
  $('stops').innerHTML = S.palette.map((c, i) =>
    `<label><input type="color" value="${c}" data-i="${i}" aria-label="Stop ${i + 1}">${S.palette.length > 2 ? `<button type="button" class="x" data-x="${i}" aria-label="Remove stop ${i + 1}">×</button>` : ''}</label>`).join('');
  writeCode();
  $('sr').textContent = S.source === 'logo' ? 'Heat effect with a logo' : S.text;
};
const apply = () => { fx.set(effectOptions()); layoutStage(); sync(); };
const change = (patch: Partial<State>, opts: { replay?: boolean; now?: boolean } = {}) => {
  S = { ...S, ...patch };
  fx.set(effectOptions());
  if (opts.replay) fx.replay();
  sync();
  opts.now ? (clearTimeout(ht), commit()) : commitSoon();
};

// ---------- format: full screen or a framed 16:9, 9:16, 1:1
const layoutStage = () => {
  document.body.classList.toggle('framed', S.format !== 'full');
  const st = $('stage');
  if (S.format === 'full') { st.style.width = st.style.height = ''; return; }
  const [a, b] = S.format.split(':').map(Number), wrap = $('stageWrap'), cs = getComputedStyle(wrap);
  const aw = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const k = Math.min(aw / a, ah / b);
  st.style.width = `${Math.floor(a * k)}px`; st.style.height = `${Math.floor(b * k)}px`;
};

// ---------- code export
type Lang = 'Plain JS' | 'React' | 'Web component';
let lang: Lang = 'Plain JS';
const numbers = (sep: string, kebab = false) => (Object.keys(BASE).concat('textHeat', 'halo', 'backgroundHeat') as Num[])
  .filter(k => k !== 'textureSize' || SIZED.includes(S.texture))
  .filter(k => Math.abs(S[k] - defaultOf(k)) > 0.004 || ['textHeat', 'halo', 'backgroundHeat'].includes(k))
  .map(k => kebab ? `${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${fmt(S[k])}"` : `${k}${sep}${fmt(S[k])}`);
const writeCode = () => {
  const f = font(), fam = f.family.replace(/"/g, ''), pal = S.palette.map(c => `'${c}'`).join(', ');
  const isPreset = S.palette.join() === presets[S.preset].palette.join();
  const logoNote = S.source === 'logo' ? `  image: '/your-logo.svg',\n` : '';
  if (lang === 'Plain JS') {
    $('code').textContent = `import { thermalWave } from 'thermal-wave';

thermalWave(canvas, {
${logoNote}  text: ${JSON.stringify(S.text)},
  fontFamily: '${fam}', fontWeight: ${f.weight},${f.upper ? '' : ' uppercase: false,'}
  ${isPreset ? `preset: '${S.preset}'` : `palette: [${pal}]`},
  variant: '${S.variant}',${S.pattern !== 'flow' ? `\n  pattern: '${S.pattern}',` : ''}${S.texture !== 'clean' ? `\n  texture: '${S.texture}',` : ''}
  ${numbers(': ').join(',\n  ')},
});`;
  } else if (lang === 'React') {
    $('code').textContent = `import { ThermalWave } from 'thermal-wave/react';

<ThermalWave
${S.source === 'logo' ? `  image="/your-logo.svg"\n` : ''}  text=${JSON.stringify(S.text)}
  fontFamily="${fam}" fontWeight={${f.weight}}${f.upper ? '' : ' uppercase={false}'}
  ${isPreset ? `preset="${S.preset}"` : `palette={[${pal}]}`}
  variant="${S.variant}"${S.pattern !== 'flow' ? `\n  pattern="${S.pattern}"` : ''}${S.texture !== 'clean' ? `\n  texture="${S.texture}"` : ''}
  ${numbers('={').map(s => s + '}').join('\n  ')}
  style={{ height: '100vh' }}
/>`;
  } else {
    $('code').textContent = `<script type="module">import 'thermal-wave/element';</script>

<thermal-wave
${S.source === 'logo' ? `  image="/your-logo.svg"\n` : ''}  text="${S.text.replace(/\n/g, '\\n').replace(/"/g, '&quot;')}"
  font-family="${fam}" font-weight="${f.weight}"
  palette="${isPreset ? S.preset : S.palette.join(',')}"
  variant="${S.variant}"${S.pattern !== 'flow' ? `\n  pattern="${S.pattern}"` : ''}${S.texture !== 'clean' ? `\n  texture="${S.texture}"` : ''}
  ${numbers('', true).join('\n  ')}
  style="height: 100vh"></thermal-wave>`;
  }
};
$('ctabs').innerHTML = (['Plain JS', 'React', 'Web component'] as Lang[]).map(l => `<button type="button" role="tab">${l}</button>`).join('');
const showLang = (l: Lang) => { lang = l; qa('#ctabs button').forEach(b => b.setAttribute('aria-selected', String(b.textContent === l))); writeCode(); };
$('ctabs').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) showLang(b.textContent as Lang); });
showLang('Plain JS');

// ---------- tabs
const showTab = (t: string) => {
  qa('#ptabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  qa('[data-tab]').forEach(s => (s.hidden = s.dataset.tab !== t));
};
$('ptabs').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) showTab(b.dataset.t!); });
showTab('type');

// ---------- wiring
const setPreset = (p: PresetName) => change(fromPreset(p), { now: true });
for (const id of ['swatches', 'pals']) $(id).addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) setPreset(b.dataset.p as PresetName); });
let tt = 0;
$('text').addEventListener('input', e => { const v = (e.target as HTMLTextAreaElement).value; clearTimeout(tt); tt = window.setTimeout(() => change({ text: v }), 200); });
$('fonts').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) change({ font: +b.dataset.i! }, { replay: true, now: true }); });
$('variant').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) change({ variant: b.dataset.v as Variant }, { now: true }); });
$('pattern').innerHTML = PATTERNS.map(p => `<button type="button" data-v="${p}">${cap(p)}</button>`).join('');
$('pattern').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) change({ pattern: b.dataset.v as Pattern }, { now: true }); });
$('texture').innerHTML = TEXTURES.map(t => `<button type="button" data-v="${t}">${cap(t)}</button>`).join('');
$('texture').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) change({ texture: b.dataset.v as Texture }, { now: true }); });
$('format').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) { change({ format: b.dataset.v as State['format'] }, { now: true }); layoutStage(); fx.set({ fit: fit() }); } });
$('source').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  const v = b.dataset.v as State['source'];
  if (v === 'logo' && !logo) { S.source = 'logo'; sync(); return; }   // show the drop zone first
  change({ source: v }, { replay: true, now: true });
});
for (const id in SLIDERS) for (const [k] of SLIDERS[id]) {
  const el = $<HTMLInputElement>('s-' + k);
  el.addEventListener('input', () => change({ [k]: +el.value } as Partial<State>));
  el.addEventListener('dblclick', () => change({ [k]: defaultOf(k) } as Partial<State>, { now: true }));
}
$('reseed').addEventListener('click', () => change({ seed: Math.random() * 100 }, { replay: true, now: true }));
$('stops').addEventListener('input', e => {
  const t = e.target as HTMLInputElement; if (t.dataset.i == null) return;
  const p = S.palette.slice(); p[+t.dataset.i] = t.value; S.palette = p; fx.set({ palette: p }); commitSoon(); writeCode();
  press('#swatches button, #pals button', () => false);
});
$('stops').addEventListener('click', e => {
  const x = (e.target as HTMLElement).closest<HTMLElement>('[data-x]'); if (!x) return;
  e.preventDefault(); change({ palette: S.palette.filter((_, i) => i !== +x.dataset.x!) }, { now: true });
});
$('addStop').addEventListener('click', () => { if (S.palette.length < 8) change({ palette: [...S.palette, S.palette[S.palette.length - 1]] }, { now: true }); });
$('revStops').addEventListener('click', () => change({ palette: S.palette.slice().reverse() }, { now: true }));

// shuffle: tasteful random looks, built on a preset so it never goes muddy
const shuffle = () => {
  const p = pick(PRESETS), base = fromPreset(p);
  change({
    ...base, font: Math.floor(Math.random() * 5), variant: Math.random() < 0.5 ? 'outline' : 'filled',
    pattern: Math.random() < 0.5 ? base.pattern : pick(PATTERNS), texture: Math.random() < 0.4 ? 'clean' : pick(TEXTURES), textureSize: 1,
    softness: rnd(0.35, 0.95), melt: rnd(0.4, 1.4), warp: rnd(0.8, 2.2), scale: rnd(1, 2.6), speed: rnd(0.2, 0.6),
    backgroundHeat: Math.min(0.85, Math.max(0.2, base.backgroundHeat + rnd(-0.08, 0.08))), halo: rnd(0.3, 1.1), seed: Math.random() * 100,
  }, { replay: true, now: true });
};
$('shuffle').addEventListener('click', shuffle);
$('undo').addEventListener('click', () => travel(past, future));
$('redo').addEventListener('click', () => travel(future, past));

// logo and font files: dropped or chosen
const readFile = (f: File, as: 'url' | 'buffer') => new Promise<string | ArrayBuffer>((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result!); r.onerror = rej;
  as === 'url' ? r.readAsDataURL(f) : r.readAsArrayBuffer(f);
});
const takeLogo = async (f?: File) => {
  if (!f || !/^image\//.test(f.type)) return toast('That file is not an image');
  logo = await readFile(f, 'url') as string;
  change({ source: 'logo' }, { replay: true, now: true });
  toast('Logo loaded. Transparent areas stay cold.');
};
const takeFont = async (f?: File) => {
  if (!f) return;
  try {
    const face = new FontFace('TWCustom', await readFile(f, 'buffer') as ArrayBuffer);
    await face.load(); document.fonts.add(face);
    customFont = { name: f.name.replace(/\.[^.]+$/, ''), family: 'TWCustom', weight: 400, upper: true, track: 0 };
    renderFonts(); change({ font: -1 }, { replay: true, now: true });
    toast('Font loaded. Share links use Unbounded instead.');
  } catch { toast('That font file could not be read'); }
};
const dropZone = (zone: string, input: string, take: (f?: File) => void) => {
  const z = $(zone);
  $<HTMLInputElement>(input).addEventListener('change', e => take((e.target as HTMLInputElement).files?.[0]));
  z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); take(e.dataTransfer?.files[0]); });
};
dropZone('logoDrop', 'logoFile', takeLogo);
dropZone('fontDrop', 'fontFile', takeFont);

// export
let nudged = false;
const exportPng = (w: number) => {
  const url = fx.snapshot(w);
  if (!url) return toast('Export needs WebGL');
  const a = Object.assign(document.createElement('a'), { href: url, download: `thermal-wave-${(S.text || 'logo').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 24)}.png` });
  document.body.append(a); a.click(); a.remove();
  toast('PNG saved');
  if (!nudged) { nudged = true; setTimeout(() => ($('nudge').hidden = false), 900); }
};
$('png1').addEventListener('click', () => exportPng(1920));
$('png2').addEventListener('click', () => exportPng(3840));
// video: settings live outside the undo history; the look is whatever is on screen
const V = { k: 1 as 1 | 2, seconds: 10, fps: 30, mode: 'loop' as VideoSettings['mode'] };
let rendering: AbortController | null = null;
const vSync = () => {
  press('#vSize button', b => +b.dataset.v! === V.k); press('#vLen button', b => +b.dataset.v! === V.seconds);
  press('#vFps button', b => +b.dataset.v! === V.fps); press('#vMode button', b => b.dataset.v === V.mode);
  const { width, height } = videoSize(S.format, V.k);
  $('vInfo').textContent = canExportVideo()
    ? `${width} × ${height}, H.264 MP4, from the Format in Field. Drawn frame by frame, so it is smooth on any machine; ${V.k === 2 || V.fps === 60 ? 'bigger settings take a while.' : 'it takes a few seconds.'}`
    : 'This browser cannot encode video. Try a recent Chrome, Edge or Safari.';
  $<HTMLButtonElement>('vGo').disabled = !canExportVideo() || !!rendering;
};
const vPick = (id: string, on: (v: string) => void) => $(id).addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b || rendering) return; on(b.dataset.v!); vSync();
});
vPick('vSize', v => (V.k = +v as 1 | 2)); vPick('vLen', v => (V.seconds = +v)); vPick('vFps', v => (V.fps = +v)); vPick('vMode', v => (V.mode = v as VideoSettings['mode']));
$('vGo').addEventListener('click', async () => {
  if (rendering) return;
  const size = videoSize(S.format, V.k), ac = new AbortController();
  rendering = ac; vSync();
  $('vProg').hidden = false; $('vBar').style.width = '0%';
  const label = `${size.width} × ${size.height}`;
  try {
    const blob = await exportVideo({ ...effectOptions(), textureSize: S.textureSize * (size.width / 4) / Math.max(1, canvas.clientWidth), fit: { x: 0.5, y: 0.5, width: 0.84, height: 0.6 } }, { ...size, seconds: V.seconds, fps: V.fps, mode: V.mode },
      p => { $('vBar').style.width = `${(p * 100).toFixed(1)}%`; $('vStat').textContent = `Rendering ${Math.round(p * 100)}% · ${label}`; }, ac.signal);
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `thermal-wave-${(S.text || 'logo').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 24)}-${V.k === 2 ? '4k' : '1080p'}.mp4` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast(`MP4 saved, ${(blob.size / 1e6).toFixed(1)} MB`);
    if (!nudged) { nudged = true; setTimeout(() => ($('nudge').hidden = false), 900); }
  } catch (err) {
    toast((err as Error).name === 'AbortError' ? 'Export cancelled' : (err as Error).message === 'unsupported' ? 'This browser cannot encode that size. Try 1080p.' : 'Video export failed');
    if ((err as Error).name !== 'AbortError') console.error(err);
  } finally {
    rendering = null; $('vProg').hidden = true; vSync();
  }
});
$('vCancel').addEventListener('click', () => rendering?.abort());
$('format').addEventListener('click', vSync);
vSync();

$('share').addEventListener('click', e => {
  const url = `${location.origin}${location.pathname}#s=${encode(S)}`;
  history.replaceState(null, '', url);
  copyText(url, e.currentTarget as HTMLElement, 'Link copied');
  if (S.source === 'logo' || S.font === -1) toast('Links carry the look, not your logo or font file');
});
$('copyCode').addEventListener('click', e => copyText($('code').textContent!, e.currentTarget as HTMLElement));
($('coffee') as HTMLAnchorElement).href = SITE.coffee;
$('nudgeX').addEventListener('click', () => ($('nudge').hidden = true));

// chrome: hide UI, full screen, mobile sheet, keys
const bare = () => {
  document.body.classList.toggle('bare');
  setLabel($('bare'), document.body.classList.contains('bare') ? 'Show UI' : 'Hide UI');
  layoutStage(); fx.set({ fit: fit() }); fx.replay();
};
$('bare').addEventListener('click', bare);
canvas.addEventListener('click', () => { if (document.body.classList.contains('bare')) bare(); else if (document.body.classList.contains('open-panel')) sheet(false); });
// mobile sheet: open it, close it from the handle or by tapping the stage; the stage refits around it
const sheet = (open: boolean) => {
  document.body.classList.toggle('open-panel', open);
  layoutStage(); fx.set({ fit: fit() });
};
$('tog').addEventListener('click', () => sheet(true));
$('grab').addEventListener('click', () => sheet(false));
new ResizeObserver(() => document.body.style.setProperty('--sheet', `${$('panel').offsetHeight + 16}px`)).observe($('panel'));
const fsb = $('fs');
fsb.addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { toast('Full screen is blocked here'); }
});
document.addEventListener('fullscreenchange', () => setLabel(fsb, document.fullscreenElement ? 'Exit full screen' : 'Full screen'));
addEventListener('keydown', e => {
  const typing = (e.target as HTMLElement).closest('textarea, input');
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? travel(future, past) : travel(past, future); return; }
  if (typing || mod || e.altKey) return;
  if (e.key === 'h' || e.key === 'H') bare();
  if (e.key === 's' || e.key === 'S') shuffle();
  if (e.key === 'Escape' && document.body.classList.contains('bare')) bare();
});
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { layoutStage(); fx.set({ fit: fit() }); }, 120); });

arrowTiles();
heatButtons();
syncHistory();
apply();
