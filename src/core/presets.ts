export type Variant = 'filled' | 'outline';
/**
 * The shape of the heat. 'flow' is the drifting haze. The others are waves, still wobbled by the flow:
 * 'ripple' arcs fanning out from a source (sonar), 'rings' full circles, 'bands' stacked layers rolling up,
 * 'swirl' a spiral vortex, 'interference' two sources crossing, 'contour' the flow drawn as topographic bands, 'flames' fire rising from the bottom edge with sparks.
 */
export type Pattern = 'flow' | 'ripple' | 'rings' | 'bands' | 'swirl' | 'interference' | 'contour' | 'flames';
export const PATTERNS: Pattern[] = ['flow', 'ripple', 'rings', 'bands', 'swirl', 'interference', 'contour', 'flames'];

/**
 * What the heat is drawn with. 'clean' is the smooth gradient. 'grain', 'dither', 'halftone', 'pixel', 'lines' and 'ascii'
 * print it; 'ribbed', 'smoke', 'silk' and 'liquid' give it a material. Works with every pattern and palette.
 */
export type Texture = 'clean' | 'grain' | 'dither' | 'halftone' | 'pixel' | 'lines' | 'ascii' | 'ribbed' | 'smoke' | 'silk' | 'liquid';
export const TEXTURES: Texture[] = ['clean', 'grain', 'dither', 'halftone', 'pixel', 'lines', 'ascii', 'ribbed', 'smoke', 'silk', 'liquid'];

export interface Preset {
  palette: string[];
  variant: Variant;
  textHeat: number;
  halo: number;
  backgroundHeat: number;
  pattern: Pattern;
}

/** Ready-made looks. Each sets the palette and how the title reads against the field. */
export const presets = {
  /** Pollen: a lime field with mint, peach and lavender streaks, indigo drips and a dark navy title. */
  pollen: { palette: ['#d6dd4f', '#bde0b0', '#f0b8a4', '#c4c0f0', '#5b4fc4', '#16192e'], variant: 'filled', textHeat: 0.97, halo: 0.18, backgroundHeat: 0.15, pattern: 'flow' },
  /** Orange stage visual: cold outlined letters in a warm field. */
  stage: { palette: ['#1c1b20', '#3b3337', '#e3341b', '#ff6a1f', '#ff9450', '#ffc8a2'], variant: 'outline', textHeat: 0.47, halo: 1, backgroundHeat: 0.74, pattern: 'flow' },
  /** Thermal camera: white-hot letters in a violet night. */
  infrared: { palette: ['#020104', '#2b0a5c', '#8a1c7c', '#e8452c', '#ffb21f', '#fff6d8'], variant: 'filled', textHeat: 0.98, halo: 0.35, backgroundHeat: 0.3, pattern: 'flow' },
  /** The classic ironbow ramp. */
  iron: { palette: ['#06061c', '#3c1361', '#b3135e', '#f2541b', '#fdbf2d', '#ffffe8'], variant: 'filled', textHeat: 0.96, halo: 0.25, backgroundHeat: 0.36, pattern: 'flow' },
  ice: { palette: ['#02040f', '#0b2456', '#1f6fb2', '#4fb6e3', '#a6ecfa', '#f2fdff'], variant: 'filled', textHeat: 0.97, halo: 0.5, backgroundHeat: 0.38, pattern: 'flow' },
  acid: { palette: ['#040704', '#10301a', '#2e8f35', '#8fdc3c', '#e1f74a', '#fbffe4'], variant: 'outline', textHeat: 0.95, halo: 0.4, backgroundHeat: 0.42, pattern: 'flow' },
  /** Grey smoke with a cold, dark title. */
  ash: { palette: ['#0b0b0c', '#2a2a2d', '#5c5b60', '#a3a1a6', '#dcdadf', '#fafafa'], variant: 'filled', textHeat: 0.05, halo: 0, backgroundHeat: 0.62, pattern: 'flow' },
  /** Sonar: arcs rolling out from below, contour-banded violet, blue, green and a hot amber core. */
  sonar: { palette: ['#141320', '#4a2fae', '#7db8f2', '#5c8c12', '#d6f4e4', '#ffc15e'], variant: 'filled', textHeat: 0.92, halo: 0.45, backgroundHeat: 0.62, pattern: 'ripple' },
} satisfies Record<string, Preset>;

export type PresetName = keyof typeof presets;
