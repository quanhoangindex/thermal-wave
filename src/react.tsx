import { useEffect, useRef, type CSSProperties } from 'react';
import { thermalWave, type ThermalWave as Instance, type ThermalWaveOptions } from './core/thermal-wave';
import { paletteCss } from './core/palette';
import { presets } from './core/presets';

export interface ThermalWaveProps extends ThermalWaveOptions {
  className?: string;
  style?: CSSProperties;
  /** Gets the running effect, for replay() or reading options. */
  onReady?: (fx: Instance) => void;
}

/**
 * The effect as a React component. It fills its box: size it with className or style.
 * Server rendering sends the palette gradient as a poster; WebGL starts in the browser.
 *
 * ```jsx
 * <ThermalWave text="HEAT" preset="stage" fontFamily="Unbounded" style={{ height: '100vh' }} />
 * ```
 */
export function ThermalWave({ className, style, onReady, ...options }: ThermalWaveProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Instance | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    if (!ref.current) return;
    fx.current = thermalWave(ref.current, latest.current);
    onReady?.(fx.current);
    return () => { fx.current?.destroy(); fx.current = null; };
    // created once per mount; later prop changes go through set()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pass changed props through without recreating the WebGL context
  useEffect(() => { fx.current?.set(options); });

  const stops = Array.isArray(options.palette) ? options.palette : presets[(typeof options.palette === 'string' ? options.palette : options.preset) ?? 'stage'].palette;
  return (
    <canvas
      ref={ref}
      className={className}
      role="img"
      aria-label={options.text ? `Heat effect showing the words ${options.text}` : 'Heat effect'}
      style={{ display: 'block', width: '100%', height: '100%', background: paletteCss(stops), ...style }}
    />
  );
}

export default ThermalWave;
export type { ThermalWaveOptions } from './core/thermal-wave';
export { presets } from './core/presets';
