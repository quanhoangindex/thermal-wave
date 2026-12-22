// MP4 export: render the effect frame by frame on a hidden canvas, encode with the browser's own H.264 encoder
// (WebCodecs) and package the result as an .mp4. Rendering is offline, so the video is perfectly smooth however
// slow the device is; it only takes longer. The muxer is loaded the first time someone exports.
import { thermalWave, type ThermalWaveOptions } from '../src/index';

export interface VideoSettings {
  width: number;
  height: number;
  seconds: number;
  fps: number;
  /** 'loop': the reveal is done and the end crossfades into the start. 'intro': starts with the title's reveal. */
  mode: 'loop' | 'intro';
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
/** Output size for a format and a target: 1080p keeps the short side at 1080, 4K at 2160. */
export const videoSize = (format: string, k: 1 | 2, viewport = { w: innerWidth, h: innerHeight }) => {
  const short = 1080 * k;
  let [a, b] = format === 'full' ? [viewport.w, viewport.h] : format.split(':').map(Number);
  if (!a || !b) [a, b] = [16, 9];
  return a >= b ? { width: even((short * a) / b), height: short } : { width: short, height: even((short * b) / a) };
};

// H.264 High profile; level from the size and rate. Picks the first one the browser can encode
const codecFor = async (w: number, h: number, fps: number, bitrate: number) => {
  const mbps = (Math.ceil(w / 16) * Math.ceil(h / 16)) * fps;
  const levels = mbps <= 245760 ? ['640028', '64002a', '640033'] : mbps <= 589824 ? ['640033', '640034'] : ['640034', '64003c', '640033'];
  for (const lv of [...levels, '4d0033', '42e033']) {
    const config: VideoEncoderConfig = { codec: `avc1.${lv}`, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* try the next */ }
  }
  return null;
};

export const canExportVideo = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';

export async function exportVideo(look: ThermalWaveOptions, set: VideoSettings, onProgress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  if (!canExportVideo()) throw new Error('unsupported');
  const { width: W, height: H, fps, seconds } = set;
  const total = Math.round(seconds * fps);
  // generous for a soft, grainy picture: grain is detail the encoder has to keep, or it turns to mush
  // 60 fps frames are closer together and compress better, so the rate grows with the square root of the frame rate
  const bitrate = Math.round(Math.min(80e6, W * H * 30 * 0.4 * Math.sqrt(fps / 30)));
  const config = await codecFor(W, H, fps, bitrate);
  if (!config) throw new Error('unsupported');
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');

  // a hidden engine with the same look, at the export's shape. Its CSS box sets the aspect the title is laid out for
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${W / 4}px;height:${H / 4}px;pointer-events:none;opacity:0`;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'width:100%;height:100%;display:block';
  host.append(cv); document.body.append(host);
  const fx = thermalWave(cv, { ...look, paused: true, reveal: false, respectReducedMotion: false, cursorHeat: 0, resolution: 1 });
  // the title texture is drawn after a font check; give it a moment before the first frame
  await new Promise(r => setTimeout(r, 120));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  // frames are composed on a 2D canvas, which is also where the loop's crossfade happens
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d', { alpha: false })!;

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory' });
  let failed: unknown = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failed = e; } });
  enc.configure(config);

  // loop: show effect time [F, F + L). The last F seconds blend toward effect time [F - F .. F), so the final frame
  // runs straight into the first. Intro: plain time from zero with the reveal over its first 2.2 s
  const L = seconds, F = set.mode === 'loop' ? Math.min(1.5, L * 0.3) : 0;
  const ease = (x: number) => x * x * (3 - 2 * x);
  try {
    for (let i = 0; i < total; i++) {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      if (failed) throw failed;
      const u = i / fps;
      if (set.mode === 'intro') {
        ctx.drawImage(fx.frameAt(u, Math.min(1, u / 2.2), W, H), 0, 0);
      } else {
        ctx.globalAlpha = 1;
        ctx.drawImage(fx.frameAt(u + F, 1, W, H), 0, 0);
        if (u >= L - F && F > 0) {
          ctx.globalAlpha = ease((u - (L - F)) / F);
          ctx.drawImage(fx.frameAt(u + F - L, 1, W, H), 0, 0);
          ctx.globalAlpha = 1;
        }
      }
      const frame = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      // one keyframe at the start: these are short clips, and every extra keyframe shows as a faint pulse in a soft field
      enc.encode(frame, { keyFrame: i === 0 });
      frame.close();
      // keep memory flat: let the encoder catch up, and give the page a breath now and then
      while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
      if (i % 4 === 3) { onProgress((i + 1) / total); await new Promise(r => setTimeout(r, 0)); }
    }
    await enc.flush();
    if (failed) throw failed;
    muxer.finalize();
    onProgress(1);
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    if (enc.state !== 'closed') enc.close();
    fx.destroy(); host.remove();
  }
}
