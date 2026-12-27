# thermal-wave

<a href="https://quanhoangindex.github.io/thermal-wave/"><img src="https://raw.githubusercontent.com/quanhoangindex/thermal-wave/main/web/public/readme/hero.webp" width="800" alt="The words THERMAL WAVE melting into an orange and black heat map"></a>

Thermal type and heat fields for the web. Type a title or drop in a logo, and it melts into a soft, warped heat map, like a thermal camera or a stage visual.

**[Website and playground](https://quanhoangindex.github.io/thermal-wave/)**

- **Tiny:** about 8 KB gzipped, with no dependencies. Plain WebGL, no three.js.
- **Works anywhere:** plain JS, React (server rendering included) and a `<thermal-wave>` web component for everything else.
- **Cheap to run:** it renders the field at about 60% resolution (it is soft by design, so you can't tell), and pauses when off screen or in a hidden tab.
- **Polite:** respects reduced motion with a still frame, and shows a palette gradient as a poster before WebGL starts or where it can't.

## Install

```sh
npm i thermal-wave
```

No build step? Load it straight from a CDN:

```html
<canvas id="heat" style="width:100%;height:60vh"></canvas>
<script type="module">
  import { thermalWave } from 'https://esm.sh/thermal-wave@1';
  thermalWave(document.getElementById('heat'), { text: 'HEAT', preset: 'stage' });
</script>
```

## Use it

### Plain JS

```js
import { thermalWave } from 'thermal-wave';

const fx = thermalWave(document.querySelector('canvas'), {
  text: 'HEAT',
  preset: 'stage',
  fontFamily: 'Unbounded',
  fontWeight: 900,
});

fx.set({ text: 'FEVER' }); // change anything live
fx.replay();               // play the melt-in again
fx.snapshot(1920);         // a PNG of the current frame, as a data URL
fx.frameAt(2.5, 1, 1920, 1080); // draw one exact moment (seconds, reveal 0 to 1, size) for frame-by-frame video
fx.destroy();              // stop and free the GPU
```

The canvas keeps its own CSS size and the effect follows it.

### React

```jsx
import { ThermalWave } from 'thermal-wave/react';

<ThermalWave text="HEAT" preset="stage" fontFamily="Unbounded" style={{ height: '100vh' }} />
```

Prop changes update the running effect; they never recreate the WebGL context. It is a client component (`"use client"`), so it works in the Next.js App Router. On the server it renders the palette gradient as a poster.

### Web component (any stack)

```html
<script type="module">import 'thermal-wave/element';</script>

<thermal-wave text="HEAT" preset="infrared" font-family="Unbounded" style="height:60vh"></thermal-wave>
```

Attributes use kebab-case (`text-heat`, `background-heat`, `texture-size`). `palette` takes a preset name or comma-separated colors. For anything else, set `el.options = { ... }`.

## Backgrounds and textures

Leave out `text` and you have a moving background. Pick a `texture` to change what it is made of:

```html
<thermal-wave preset="sonar" texture="halftone" style="height:60vh"></thermal-wave>
<thermal-wave preset="infrared" texture="liquid" style="height:60vh"></thermal-wave>
```

## Fonts

Use any font. Load it the usual way (for example from Google Fonts) and pass its family; the effect waits for it before drawing the title. Heavy display faces hold up best under the blur: Unbounded, Syne, Anton, Climate Crisis, Rubik Mono One.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `text` | `''` | The title. `\n` for more lines. Empty for a bare heat field. |
| `image` | `null` | A logo or picture instead of text: an image URL (same origin or CORS-enabled) or an `<img>`. Transparent images use their alpha, opaque ones their brightness. |
| `fontFamily`, `fontWeight` | `system-ui`, `900` | Any CSS font. |
| `uppercase` | `true` | Set the title in capitals. |
| `letterSpacing` | `-0.02` | In em. |
| `preset` | `'stage'` | Sets palette, variant, textHeat, halo, backgroundHeat and pattern. Eight: `pollen`, `stage`, `infrared`, `iron`, `ice`, `acid`, `ash`, `sonar`. |
| `palette` | preset's | A preset name or your own stops, cold to hot, any CSS colors. |
| `variant` | preset's | `'outline'`: glowing edges, cold centres. `'filled'`: whole letters heat up. |
| `softness` | `0.6` | How far the letter edges soften (0.1 to 1.6). |
| `melt` | `0.9` | How much the title wobbles with the flow (0 to 2). |
| `textHeat` | preset's | Where the title sits on the palette: 0 cold, 1 hot. |
| `halo` | preset's | The cold shadow around (outline: inside) the letters. |
| `pattern` | preset's | The shape of the heat. `'flow'` drifting haze, `'ripple'` arcs fanning out from a source, `'rings'` full circles, `'bands'` layers rolling up, `'swirl'` a spiral, `'interference'` two sources crossing, `'contour'` the flow as topographic bands, `'flames'` fire rising from the bottom edge with sparks. Waves still wobble with the flow. |
| `texture` | `'clean'` | What the heat is drawn with. `'clean'` is the smooth gradient. Printed: `'grain'`, `'dither'`, `'halftone'`, `'pixel'`, `'lines'`, `'ascii'`. Materials: `'ribbed'` glass, `'smoke'`, `'silk'`, `'liquid'` metal. Works with every pattern and palette. |
| `textureSize` | `1` | Size of the dots, blocks, characters, lines or ribs, 0.5 to 3. No effect on clean, smoke, silk and liquid. |
| `origin` | per pattern | Where waves start, `{ x, y }` as fractions of the canvas from the top left; past 0..1 is off canvas. `null` uses the pattern's own. |
| `warp` | `1.3` | 0 soft clouds, 3 tight marbling. |
| `scale` | `1.5` | Size of the heat blobs; higher is smaller. |
| `speed` | `0.35` | 0 stops the motion. |
| `backgroundHeat` | preset's | The field's average temperature, 0 to 1. |
| `grain` | `0.045` | Film grain. |
| `cursorHeat` | `0.5` | How much the pointer warms the field. |
| `fit` | `{ x: .5, y: .5, width: .84, height: .62 }` | Where the title sits: centre x and y, max width and height, as fractions of the canvas. |
| `resolution` | `0.62` | Render scale of the field. Printed textures and ribbed glass have hard edges, so they draw at full scale, up to about 2560 × 1440 pixels. The heat under them is computed small, so sharpness stays cheap. |
| `adaptive` | `true` | Lower the render scale by itself on a device that can't keep up. |
| `seed` | random | Changes the shape of the field. |
| `reveal` | `true` | Play the melt-in when the title changes. |
| `respectReducedMotion` | `true` | A still frame for people who turn motion off. |

## Presets

`stage` (orange stage visual, outlined), `infrared`, `iron`, `ice`, `acid`, `ash`. They are exported as `presets` if you want to build on one.

## How it works

A fragment shader: one pass for the clean look, two for the textures. Noise is displaced by noise, displaced by noise ([domain warping](https://iquilezles.org/articles/warp/)), which gives the slow, folding heat field. The title is drawn once to a small canvas and blurred twice: a tight core for the letter edges and a wide glow for the cold halo. The title melts along the same flow as the field, then every pixel becomes one temperature that is looked up in a 256-step palette ramp, with dithering so the soft gradients never band.

## Develop

```sh
npm install
npm run dev          # the website: homepage and playground, on the real source
npm run check        # types, build, and the size budget
npm run build:site   # the website into site/, as GitHub Pages serves it
```

The site deploys to GitHub Pages on every push to `main` (`.github/workflows/pages.yml`). Settings live in `web/config.ts`, including the Buy Me a Coffee link.

### Releasing

Releases publish to npm from GitHub with [trusted publishing](https://docs.npmjs.com/trusted-publishers), so there is no npm token to keep.

1. **First version only:** `npm login`, then `npm publish` from your own machine. Then on npmjs.com open the package's **Settings → Trusted publisher → GitHub Actions** and enter `quanhoangindex`, `thermal-wave` and `publish.yml`.
2. **Every later version:** bump it with `npm version minor` (or `patch`), push with `git push --follow-tags`, then publish a GitHub release for that tag. The **Publish to npm** workflow checks that the tag matches `package.json`, runs the checks and publishes.

## Support

thermal-wave is free and MIT licensed. If it saved you an afternoon, [buy me a coffee](https://buymeacoffee.com/quanhoang).

## License

MIT
