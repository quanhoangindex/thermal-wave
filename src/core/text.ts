export interface TitleSpec {
  text: string;
  fontFamily: string;
  fontWeight: string | number;
  uppercase: boolean;
  /** In em. */
  letterSpacing: number;
  /** 0..~1.6: how far the letter edges soften. */
  softness: number;
  /** Where the title sits, as fractions of the canvas: centre x and y, max width and height. */
  fit: { x: number; y: number; width: number; height: number };
  /** A logo or picture to heat instead of text. Transparent images use their alpha, opaque ones their brightness. */
  image?: HTMLImageElement | null;
}

const fontCss = (s: TitleSpec, px: number) => `${s.fontWeight} ${px}px ${s.fontFamily}`;

/** Waits for the title's font, so it never draws in a fallback face. */
export async function loadFont(s: TitleSpec): Promise<void> {
  try { await document.fonts.load(fontCss(s, 120), s.text || 'A'); } catch { /* fall back silently */ }
}

// Three box-blur passes approximate a gaussian; each pass is O(n) whatever the radius.
function hpass(s: Float32Array, d: Float32Array, w: number, h: number, r: number) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += s[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      d[o + x] = acc * k;
      acc += s[o + Math.min(w - 1, x + r + 1)] - s[o + Math.max(0, x - r)];
    }
  }
}
function vpass(s: Float32Array, d: Float32Array, w: number, h: number, r: number) {
  const k = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += s[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      d[y * w + x] = acc * k;
      acc += s[Math.min(h - 1, y + r + 1) * w + x] - s[Math.max(0, y - r) * w + x];
    }
  }
}
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const a = src.slice(), b = new Float32Array(w * h);
  for (let i = 0; i < 3; i++) { hpass(a, b, w, h, r); vpass(b, a, w, h, r); }
  return a;
}

function drawImageMask(img: HTMLImageElement, w: number, h: number, fit: TitleSpec['fit']): Float32Array {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const bw = w * fit.width, bh = h * fit.height;
  const k = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
  ctx.drawImage(img, w * fit.x - dw / 2, h * fit.y - dh / 2, dw, dh);
  const d = ctx.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  let transparent = false;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { transparent = true; break; }
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255, lum = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
    out[i] = transparent ? a : lum;
  }
  return out;
}

/**
 * Draws the title once at low resolution, then blurs it twice: a tight core (the letter edges)
 * in R and a wide, normalised glow (the cold halo) in G. Rows are flipped for WebGL.
 */
export function renderTitle(s: TitleSpec, aspect: number, longSide = 720): { data: Uint8Array; width: number; height: number } {
  const w = aspect >= 1 ? longSide : Math.max(2, Math.round(longSide * aspect));
  const h = aspect >= 1 ? Math.max(2, Math.round(longSide / aspect)) : longSide;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);

  const lines = (s.text.trim() ? s.text : '').split('\n').map(l => (s.uppercase ? l.toUpperCase() : l));
  let mask: Float32Array | null = null;
  if (s.image && s.image.naturalWidth) {
    mask = drawImageMask(s.image, w, h, s.fit);
  } else if (lines.some(l => l.trim())) {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const setFont = (px: number) => {
      ctx.font = fontCss(s, px);
      if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${s.letterSpacing * px}px`;
    };
    let px = 200;
    setFont(px);
    const widest = Math.max(1, ...lines.map(l => ctx.measureText(l).width));
    const lh = 0.92;
    px = Math.min((px * w * s.fit.width) / widest, (h * s.fit.height) / lines.length / lh);
    setFont(px);
    const cx = w * s.fit.x, cy = h * s.fit.y;
    lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * px * lh));
  }

  let src = mask;
  if (!src) {
    const px = ctx.getImageData(0, 0, w, h).data;
    src = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = px[i * 4] / 255;
  }
  const r1 = Math.max(1, Math.round(s.softness * w * 0.009));
  const r2 = Math.round(r1 * 3 + w * 0.018);
  const core = blur(src, w, h, r1), glow = blur(src, w, h, r2);
  let gm = 0;
  for (let i = 0; i < glow.length; i++) if (glow[i] > gm) gm = glow[i];
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = y * w + x, di = ((h - 1 - y) * w + x) * 4;
      out[di] = core[si] * 255;
      out[di + 1] = Math.min(1, (glow[si] / (gm || 1)) * 1.15) * 255;
      out[di + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}
