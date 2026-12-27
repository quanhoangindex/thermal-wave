import { thermalWave, type ThermalWave, type ThermalWaveOptions } from './core/thermal-wave';
import { PATTERNS, TEXTURES, type PresetName, type Variant, type Pattern, type Texture } from './core/presets';

const NUM = { softness: 'softness', melt: 'melt', 'text-heat': 'textHeat', halo: 'halo', warp: 'warp', scale: 'scale', speed: 'speed', 'background-heat': 'backgroundHeat', grain: 'grain', 'cursor-heat': 'cursorHeat', 'letter-spacing': 'letterSpacing', resolution: 'resolution', 'texture-size': 'textureSize', seed: 'seed' } as const;
const STR = { text: 'text', 'font-family': 'fontFamily', 'font-weight': 'fontWeight', variant: 'variant', pattern: 'pattern', texture: 'texture', preset: 'preset', image: 'image' } as const;
const BOOL = { uppercase: 'uppercase', reveal: 'reveal' } as const;

const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/**
 * `<thermal-wave text="HEAT" preset="stage" font-family="Unbounded"></thermal-wave>`
 *
 * Works in plain HTML and any framework. It fills its own box: give it a size in CSS.
 * Attributes use kebab-case (text-heat, background-heat, cursor-heat). `palette` takes a preset
 * name or comma-separated colors. For anything else, set `el.options = { ... }`.
 */
export class ThermalWaveElement extends Base {
  static observedAttributes = [...Object.keys(NUM), ...Object.keys(STR), ...Object.keys(BOOL), 'palette'];
  private fx: ThermalWave | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private extra: ThermalWaveOptions = {};

  private read(): ThermalWaveOptions {
    const o: Record<string, unknown> = {};
    for (const [a, k] of Object.entries(NUM)) { const v = this.getAttribute(a); if (v !== null && v !== '' && !isNaN(+v)) o[k] = +v; }
    for (const [a, k] of Object.entries(STR)) { const v = this.getAttribute(a); if (v !== null) o[k] = v.replace(/\\n/g, '\n'); }
    for (const [a, k] of Object.entries(BOOL)) { const v = this.getAttribute(a); if (v !== null) o[k] = v !== 'false'; }
    const pal = this.getAttribute('palette');
    if (pal) o.palette = pal.includes(',') ? pal.split(',').map(s => s.trim()) : (pal as PresetName);
    if (o.variant && o.variant !== 'outline') o.variant = 'filled' as Variant;
    if (o.pattern && !PATTERNS.includes(o.pattern as Pattern)) o.pattern = 'flow';
    if (o.texture && !TEXTURES.includes(o.texture as Texture)) o.texture = 'clean';
    return { ...o, ...this.extra } as ThermalWaveOptions;
  }

  /** Every option, for what attributes can't express (fit, respectReducedMotion). */
  set options(o: ThermalWaveOptions) { this.extra = { ...this.extra, ...o }; this.fx?.set(o); }
  get options(): ThermalWaveOptions { return this.fx?.options ?? this.read(); }

  replay() { this.fx?.replay(); }

  connectedCallback() {
    if (!this.shadowRoot) {
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>:host{display:block;position:relative;min-height:120px}canvas{position:absolute;inset:0;width:100%;height:100%;display:block}</style><canvas part="canvas" role="img"></canvas>';
      this.canvas = root.querySelector('canvas');
    }
    const text = this.getAttribute('text');
    this.canvas!.setAttribute('aria-label', text ? `Heat effect showing the words ${text}` : 'Heat effect');
    this.fx = thermalWave(this.canvas!, this.read());
  }

  disconnectedCallback() { this.fx?.destroy(); this.fx = null; }

  attributeChangedCallback(name: string) {
    if (!this.fx) return;
    if (name === 'text') this.canvas!.setAttribute('aria-label', `Heat effect showing the words ${this.getAttribute('text') ?? ''}`);
    this.fx.set(this.read());
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('thermal-wave')) customElements.define('thermal-wave', ThermalWaveElement);

declare global {
  interface HTMLElementTagNameMap { 'thermal-wave': ThermalWaveElement }
}
