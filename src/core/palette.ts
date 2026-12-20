/**
 * Turns palette stops (any CSS colors) into a 256 x 1 ramp, drawn with a 2D canvas gradient
 * so every CSS color syntax works: hex, rgb(), hsl(), oklch(), names.
 */
export function paletteRamp(stops: string[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 1;
  const ctx = c.getContext('2d')!;
  const list = stops.length > 1 ? stops : [stops[0] ?? '#000', stops[0] ?? '#fff'];
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  list.forEach((col, i) => g.addColorStop(i / (list.length - 1), col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 1);
  return c;
}

/** The same stops as a CSS gradient: the poster shown before WebGL starts, or when it can't. */
export function paletteCss(stops: string[], angle = 90): string {
  const n = Math.max(1, stops.length - 1);
  return `linear-gradient(${angle}deg,${stops.map((c, i) => `${c} ${Math.round((i / n) * 100)}%`).join(',')})`;
}
