import { VERTEX, FRAGMENT } from './shader';
import { presets, PATTERNS, TEXTURES, type PresetName, type Variant, type Pattern, type Texture } from './presets';
import { paletteRamp, paletteCss } from './palette';
import { renderTitle, loadFont, type TitleSpec } from './text';

export interface ThermalWaveOptions {
  /** The title. Use \n for more lines. Empty for a bare heat field. */
  text?: string;
  /** Any CSS font family. Load the font yourself (for example from Google Fonts); the effect waits for it. */
  fontFamily?: string;
  fontWeight?: string | number;
  uppercase?: boolean;
  /** In em, like CSS letter-spacing. */
  letterSpacing?: number;
  /** A preset name sets palette, variant, textHeat, halo, backgroundHeat and pattern. Explicit options win. */
  preset?: PresetName;
  /** A preset name or your own stops, cold to hot, in any CSS color format. */
  palette?: PresetName | string[];
  /** 'outline' draws glowing letter edges with cold centres; 'filled' heats whole letters. */
  variant?: Variant;
  /** How far the letter edges soften. 0.1 to 1.6. */
  softness?: number;
  /** How much the title wobbles with the heat flow. 0 to 2. */
  melt?: number;
  /** Where the title sits on the palette: 0 is the cold end, 1 the hot end. */
  textHeat?: number;
  /** The cold shadow around (outline: inside) the letters. 0 to 1.5. */
  halo?: number;
  /** The shape of the heat: 'flow', 'ripple', 'rings', 'bands', 'swirl', 'interference', 'contour' or 'flames'. */
  pattern?: Pattern;
  /** What the heat is drawn with: 'clean', 'grain', 'dither', 'halftone', 'pixel', 'lines', 'ascii', 'ribbed', 'smoke', 'silk' or 'liquid'. */
  texture?: Texture;
  /** Size of the dots, blocks, characters or ribs. 1 is the default; 0.5 to 3. */
  textureSize?: number;
  /** Where waves start, as fractions of the canvas (x from the left, y from the top); past 0..1 is off canvas.
   *  Null uses the pattern's own: at or just below the bottom edge for ripple and interference, the centre for the rest. */
  origin?: { x?: number; y?: number } | null;
  /** How much the field folds into itself. 0 is soft clouds, 3 tight marbling. */
  warp?: number;
  /** Size of the heat blobs. Higher is smaller. 0.4 to 4. */
  scale?: number;
  /** Animation speed. 0 stops it. */
  speed?: number;
  /** The field's average temperature on the palette, 0 to 1. */
  backgroundHeat?: number;
  /** Film grain, 0 to 0.3. */
  grain?: number;
  /** How much the pointer warms the field, 0 to 1. */
  cursorHeat?: number;
  /** A logo or picture to heat instead of text: an image URL (same origin or CORS-enabled) or an <img>. Null to go back to text. */
  image?: string | HTMLImageElement | null;
  /** Where the title sits, as fractions of the canvas: centre x and y, max width and height. */
  fit?: { x?: number; y?: number; width?: number; height?: number };
  /** Render scale of the field. The effect is soft by design, so 0.6 looks the same as 1 for a fraction of the work. */
  resolution?: number;
  /** Changes the shape of the field. */
  seed?: number;
  /** Play the melt-in when the title changes. */
  reveal?: boolean;
  /** Honour prefers-reduced-motion: a still frame, no reveal. On by default. */
  respectReducedMotion?: boolean;
  /** Stop drawing, for example while the canvas is covered. The last frame stays. */
  paused?: boolean;
}

export interface ThermalWave {
  /** Change any options live. Only what changed is recomputed. */
  set(options: ThermalWaveOptions): void;
  /** Play the title's melt-in again. */
  replay(): void;
  /** Stop, remove listeners and free the GPU. */
  destroy(): void;
  /** A PNG of the current frame, as a data URL. Pass a width for a sharper export. */
  snapshot(width?: number): string;
  /**
   * Draw one exact moment, for rendering video frame by frame: `seconds` of effect time (scaled by speed),
   * `reveal` from 0 to 1, and optionally the size in pixels. The cursor plays no part. Read the canvas
   * (drawImage, VideoFrame) in the same task. Returns the canvas.
   */
  frameAt(seconds: number, reveal?: number, width?: number, height?: number): HTMLCanvasElement;
  /** The options currently in effect. */
  readonly options: Readonly<Resolved>;
}

type Resolved = Required<Omit<ThermalWaveOptions, 'preset' | 'palette' | 'fit' | 'image' | 'origin'>> & {
  preset: PresetName; palette: string[]; fit: { x: number; y: number; width: number; height: number }; origin: { x: number; y: number } | null;
  image: string | HTMLImageElement | null;
};

const DEFAULTS: Omit<Resolved, 'palette' | 'variant' | 'textHeat' | 'halo' | 'backgroundHeat' | 'pattern'> = {
  text: '', fontFamily: 'system-ui, sans-serif', fontWeight: 900, uppercase: true, letterSpacing: -0.02,
  preset: 'stage', softness: 0.6, melt: 0.9, warp: 1.3, scale: 1.5, speed: 0.35, grain: 0.045, cursorHeat: 0.5,
  image: null, fit: { x: 0.5, y: 0.5, width: 0.84, height: 0.62 }, origin: null, texture: 'clean', textureSize: 1, resolution: 0.62, seed: 0, reveal: true, respectReducedMotion: true, paused: false,
};

const originOf = (p: Pattern) => (p === 'ripple' ? { x: 0.5, y: 1.04 } : p === 'interference' ? { x: 0.5, y: 1.02 } : { x: 0.5, y: 0.5 });

function resolve(prev: Resolved | null, o: ThermalWaveOptions): Resolved {
  const presetName = o.preset ?? prev?.preset ?? 'stage';
  const presetChanged = !prev || (o.preset !== undefined && o.preset !== prev.preset);
  const p = presets[presetName] ?? presets.stage;
  const base: Resolved = prev ?? { ...DEFAULTS, ...p, palette: p.palette, seed: Math.random() * 100 } as Resolved;
  const next: Resolved = { ...base, ...(presetChanged ? { ...p, palette: p.palette } : {}) };
  for (const k of Object.keys(o) as (keyof ThermalWaveOptions)[]) {
    if (o[k] === undefined || k === 'preset' || k === 'palette' || k === 'fit' || k === 'origin') continue;
    if (k === 'image') { next.image = o.image ?? null; continue; }
    (next as Record<string, unknown>)[k] = o[k];
  }
  next.preset = presetName;
  if (o.palette !== undefined) next.palette = typeof o.palette === 'string' ? (presets[o.palette] ?? presets.stage).palette : o.palette;
  if (o.fit) next.fit = { ...next.fit, ...o.fit };
  if (o.origin === null) next.origin = null;
  else if (o.origin) next.origin = { ...(next.origin ?? originOf(next.pattern)), ...o.origin };
  return next;
}

/**
 * Starts the effect on a canvas. The canvas keeps its own CSS size; the effect follows it.
 *
 * ```js
 * const fx = thermalWave(canvas, { text: 'HEAT', preset: 'stage', fontFamily: 'Unbounded' });
 * fx.set({ text: 'FEVER' });
 * fx.destroy();
 * ```
 */
export function thermalWave(canvas: HTMLCanvasElement, options: ThermalWaveOptions = {}): ThermalWave {
  let opts = resolve(null, options);
  const reduced = () => opts.respectReducedMotion && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const poster = () => { canvas.style.background = paletteCss(opts.palette); };
  poster();

  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });
  if (!gl) {
    // No WebGL: the palette gradient stays as a still poster, and the API still works.
    return { set(o) { opts = resolve(opts, o); poster(); }, replay() {}, destroy() {}, snapshot() { return ''; }, frameAt() { return canvas; }, get options() { return opts; } };
  }

  // ---- GPU resources (rebuilt after a lost context)
  let program: WebGLProgram, texText: WebGLTexture, texPal: WebGLTexture;
  const U: Record<string, WebGLUniformLocation | null> = {};
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('thermal-wave: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const makeTex = (unit: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const setup = () => {
    program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['uText', 'uPal', 'uRes', 'uMouse', 'uTime', 'uWarp', 'uScale', 'uMelt', 'uTextHeat', 'uHalo', 'uGrain', 'uReveal', 'uBg', 'uSeed', 'uOutline', 'uMouseAmt', 'uPattern', 'uOrigin', 'uTexture', 'uCell', 'uStops'])
      U[k] = gl.getUniformLocation(program, k);
    texText = makeTex(0); texPal = makeTex(1);
    gl.uniform1i(U.uText, 0); gl.uniform1i(U.uPal, 1);
    uploadPalette(); uploadTitle();
  };

  const uploadPalette = () => {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texPal);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paletteRamp(opts.palette));
    poster();
  };
  let imgSrc: string | HTMLImageElement | null = null, img: HTMLImageElement | null = null;
  const loadImage = async () => {
    if (opts.image === imgSrc) return;
    imgSrc = opts.image;
    if (!imgSrc) { img = null; return; }
    const el = typeof imgSrc === 'string' ? Object.assign(new Image(), { crossOrigin: 'anonymous', src: imgSrc }) : imgSrc;
    try { await el.decode(); img = el; } catch { img = null; }
  };
  const spec = (): TitleSpec => ({
    text: opts.text, fontFamily: opts.fontFamily, fontWeight: opts.fontWeight, uppercase: opts.uppercase,
    letterSpacing: opts.letterSpacing, softness: opts.softness, fit: opts.fit, image: opts.image ? img : null,
  });
  let titleJob = 0;
  const uploadTitle = async (replayAfter = false) => {
    const job = ++titleJob;
    await loadImage();
    const s = spec();
    if (!s.image) await loadFont(s);
    if (job !== titleJob || destroyed) return;
    const t = renderTitle(s, canvas.width / Math.max(1, canvas.height));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texText);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.width, t.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.data);
    if (replayAfter) revealStart = performance.now();
  };

  // ---- size follows the canvas's own box
  // printed textures have hard edges, so they are drawn at full sharpness
  const sharp = () => { const i = TEXTURES.indexOf(opts.texture); return i > 0 && i < 8; };
  let lastAspect = 0, cssWidth = 0, scale = 0;
  const scaleNow = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cap = Math.sqrt(3.7e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight * dpr * dpr));
    return dpr * (sharp() ? Math.max(opts.resolution, Math.min(1, cap)) : opts.resolution);   // full size, up to about 2560 x 1440
  };
  const resize = () => {
    scale = scaleNow();
    cssWidth = canvas.clientWidth;
    const w = Math.max(2, Math.round(canvas.clientWidth * scale)), h = Math.max(2, Math.round(canvas.clientHeight * scale));
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    const aspect = w / h;
    if (Math.abs(aspect - lastAspect) > 0.01) { lastAspect = aspect; uploadTitle(); }
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // ---- pointer warmth, pausing when unseen
  let mouse = [0.5, 0.5], target = [0.5, 0.5], warm = 0, lastMove = 0, visible = true;
  const onMove = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    target = [(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height];
    lastMove = performance.now();
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; });   // entries can arrive in batches: the last is now
  io.observe(canvas);

  const onLost = (e: Event) => { e.preventDefault(); };
  const onRestored = () => { setup(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  let revealStart = performance.now(), raf = 0, destroyed = false, clock = 0, last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || opts.paused || document.hidden || gl.isContextLost()) return;
    clock += dt * (reduced() ? 0 : opts.speed);
    draw(now);
  };
  const draw = (now: number, at?: number) => {
    const still = reduced(), fixed = at !== undefined;
    mouse = [mouse[0] + (target[0] - mouse[0]) * 0.08, mouse[1] + (target[1] - mouse[1]) * 0.08];
    warm += ((now - lastMove < 1800 ? 1 : 0) - warm) * 0.04;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uMouse, mouse[0], mouse[1]);
    gl.uniform1f(U.uTime, clock + 3);
    gl.uniform1f(U.uWarp, opts.warp); gl.uniform1f(U.uScale, opts.scale); gl.uniform1f(U.uMelt, opts.melt);
    gl.uniform1f(U.uTextHeat, opts.textHeat); gl.uniform1f(U.uHalo, opts.halo); gl.uniform1f(U.uGrain, opts.grain);
    gl.uniform1f(U.uReveal, fixed ? at : still || !opts.reveal ? 1 : Math.min(1, (now - revealStart) / 2200));
    gl.uniform1f(U.uBg, opts.backgroundHeat); gl.uniform1f(U.uSeed, opts.seed);
    gl.uniform1f(U.uOutline, opts.variant === 'outline' ? 1 : 0);
    gl.uniform1f(U.uMouseAmt, still || fixed ? 0 : warm * opts.cursorHeat);
    const og = opts.origin ?? originOf(opts.pattern);
    gl.uniform1f(U.uPattern, Math.max(0, PATTERNS.indexOf(opts.pattern)));
    gl.uniform2f(U.uOrigin, og.x, 1 - og.y);
    gl.uniform1f(U.uTexture, Math.max(0, TEXTURES.indexOf(opts.texture)));
    gl.uniform1f(U.uCell, (cssWidth ? canvas.width / cssWidth : 1) * opts.textureSize);
    gl.uniform1f(U.uStops, Math.max(2, opts.palette.length));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  setup();
  resize();
  raf = requestAnimationFrame(frame);

  const TITLE_KEYS = ['text', 'fontFamily', 'fontWeight', 'uppercase', 'letterSpacing', 'softness'] as const;
  return {
    get options() { return opts; },
    set(o) {
      const prev = opts;
      opts = resolve(prev, o);
      if (prev.palette.join() !== opts.palette.join()) uploadPalette();
      if (scaleNow() !== scale) resize();   // not on every texture change: resizing a canvas is the slow part
      const textChanged = prev.text !== opts.text;
      if (TITLE_KEYS.some(k => prev[k] !== opts[k]) || prev.image !== opts.image || JSON.stringify(prev.fit) !== JSON.stringify(opts.fit)) uploadTitle(textChanged || prev.image !== opts.image);
    },
    snapshot(width) {
      const pw = canvas.width, ph = canvas.height;
      if (width && width !== pw) { canvas.width = width; canvas.height = Math.round((width * ph) / pw); gl.viewport(0, 0, canvas.width, canvas.height); }
      draw(performance.now());
      const url = canvas.toDataURL('image/png');   // read in the same task as the draw, so the buffer is still there
      if (canvas.width !== pw) { canvas.width = pw; canvas.height = ph; gl.viewport(0, 0, pw, ph); }
      return url;
    },
    frameAt(seconds, reveal = 1, width, height) {
      if (width && height && (canvas.width !== width || canvas.height !== height)) { canvas.width = width; canvas.height = height; gl.viewport(0, 0, width, height); }
      const keep = clock;
      clock = seconds * opts.speed;
      draw(performance.now(), Math.min(1, Math.max(0, reveal)));
      clock = keep;
      return canvas;
    },
    replay() { revealStart = performance.now(); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
