import type { TimelapseStats } from '../types/threeDAndFilterTypes';

export interface TimelapseFrame {
  timestamp: number;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
}

export interface TimelapseExportResult {
  blob: Blob;
  frameCount: number;
  mimeType: string;
}

const DEFAULT_FPS = 15;
const DEFAULT_MAX_FRAMES = 300;
const MAX_SNAPSHOT_DIM = 320;

function downsampleSnapshot(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): { width: number; height: number; pixels: Uint8ClampedArray } {
  const maxDim = Math.max(width, height);
  if (maxDim <= MAX_SNAPSHOT_DIM) {
    return { width, height, pixels: new Uint8ClampedArray(pixels) };
  }

  const scale = MAX_SNAPSHOT_DIM / maxDim;
  const tw = Math.max(1, Math.round(width * scale));
  const th = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(tw * th * 4);

  for (let y = 0; y < th; y++) {
    const sy = Math.min(height - 1, Math.floor((y * height) / th));
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(width - 1, Math.floor((x * width) / tw));
      const si = (sy * width + sx) * 4;
      const di = (y * tw + x) * 4;
      out[di] = pixels[si];
      out[di + 1] = pixels[si + 1];
      out[di + 2] = pixels[si + 2];
      out[di + 3] = pixels[si + 3];
    }
  }
  return { width: tw, height: th, pixels: out };
}

export class TimelapseRecorder {
  private frames: TimelapseFrame[] = [];
  private recording = false;

  start(): void {
    this.recording = true;
  }

  stop(): void {
    this.recording = false;
  }

  clear(): void {
    this.frames = [];
  }

  getStats(): TimelapseStats {
    const frameCount = this.frames.length;
    return {
      frameCount,
      estimatedDurationSec: Number((frameCount / DEFAULT_FPS).toFixed(2)),
      isRecording: this.recording,
    };
  }

  getFrames(): ReadonlyArray<TimelapseFrame> {
    return this.frames;
  }

  recordStrokeSnapshot(
    pixels: Uint8ClampedArray,
    width: number,
    height: number,
    maxFrames = DEFAULT_MAX_FRAMES
  ): boolean {
    if (!this.recording || width <= 0 || height <= 0) return false;
    const cap = Math.max(1, Math.floor(maxFrames));
    const snap = downsampleSnapshot(pixels, width, height);
    if (this.frames.length >= cap) {
      this.frames.shift();
    }
    this.frames.push({
      timestamp: Date.now(),
      width: snap.width,
      height: snap.height,
      pixels: snap.pixels,
    });
    return true;
  }

  async exportWebM(canvas?: HTMLCanvasElement): Promise<TimelapseExportResult> {
    const frameCount = this.frames.length;
    const canRecord =
      typeof MediaRecorder !== 'undefined' &&
      canvas &&
      typeof canvas.captureStream === 'function';

    if (canRecord && frameCount > 0) {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream(DEFAULT_FPS);
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      recorder.start();

      for (const frame of this.frames) {
        if (ctx && typeof ImageData !== 'undefined') {
          const img = new ImageData(new Uint8ClampedArray(frame.pixels), frame.width, frame.height);
          ctx.putImageData(img, 0, 0);
        }
        await new Promise((r) => setTimeout(r, Math.round(1000 / DEFAULT_FPS)));
      }
      recorder.stop();
      const blob = await done;
      return { blob, frameCount, mimeType };
    }

    // Deterministic binary fallback Blob for headless/Node environments
    const header = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, frameCount & 0xff, (frameCount >> 8) & 0xff]);
    const parts: BlobPart[] = [header];
    for (const f of this.frames) {
      const copy = new Uint8Array(f.pixels.length);
      copy.set(f.pixels);
      parts.push(copy);
    }
    const mimeType = 'video/webm';
    return { blob: new Blob(parts, { type: mimeType }), frameCount, mimeType };
  }
}
