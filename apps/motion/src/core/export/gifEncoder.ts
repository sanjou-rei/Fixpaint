import { GifEncoderOptions } from './types';
import { quantizeRgba } from './quantize';
import { lzwEncode } from './lzw';

/**
 * Pure TypeScript GIF89a multi-frame animated GIF encoder.
 *
 * Implements CompuServe GIF89a specification with Netscape 2.0 loop extension,
 * Graphic Control Extensions, Local Color Tables, and LZW sub-block compression.
 */
export class GifEncoder {
  private width: number;
  private height: number;
  private fps: number;
  private repeat: number;
  private quality: number;
  private chunks: Uint8Array[] = [];
  private isFinished = false;
  private frameCount = 0;

  constructor(options: GifEncoderOptions) {
    if (!options || options.width <= 0 || options.height <= 0) {
      throw new Error('GifEncoder requires valid positive width and height');
    }
    this.width = Math.floor(options.width);
    this.height = Math.floor(options.height);
    this.fps = options.fps > 0 ? options.fps : 30;
    this.repeat = options.repeat !== undefined ? options.repeat : 0;
    this.quality = options.quality ?? 10;

    this.writeHeader();
  }

  private writeHeader(): void {
    // 1. Header (6 bytes): "GIF89a"
    const header = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    this.chunks.push(header);

    // 2. Logical Screen Descriptor (7 bytes)
    const lsd = new Uint8Array(7);
    lsd[0] = this.width & 0xff;
    lsd[1] = (this.width >> 8) & 0xff;
    lsd[2] = this.height & 0xff;
    lsd[3] = (this.height >> 8) & 0xff;
    lsd[4] = 0x70; // No Global Color Table, 8 bits color resolution
    lsd[5] = 0x00; // Background color index
    lsd[6] = 0x00; // Pixel aspect ratio
    this.chunks.push(lsd);

    // 3. Netscape 2.0 Loop Extension (19 bytes)
    if (this.repeat !== -1) {
      const loop = new Uint8Array([
        0x21, 0xff, 0x0b, 0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45,
        0x32, 0x2e, 0x30, 0x03, 0x01,
        this.repeat & 0xff,
        (this.repeat >> 8) & 0xff,
        0x00,
      ]);
      this.chunks.push(loop);
    }
  }

  /**
   * Adds an animated frame from either a CanvasRenderingContext2D or raw ImageData.
   *
   * @param frame Canvas 2D context or ImageData containing the frame pixels.
   * @param delayMs Optional frame delay in milliseconds (defaults to 1000 / fps).
   */
  public addFrame(
    frame: CanvasRenderingContext2D | ImageData | HTMLCanvasElement,
    delayMs?: number
  ): void {
    if (this.isFinished) {
      throw new Error('GifEncoder has already finished');
    }

    let rgba: Uint8ClampedArray | Uint8Array;
    if ('data' in frame && (frame as any).data) {
      rgba = (frame as any).data;
    } else if ('getImageData' in frame && typeof (frame as any).getImageData === 'function') {
      const img = (frame as any).getImageData(0, 0, this.width, this.height);
      rgba = img.data || img;
    } else if ('getContext' in frame && typeof (frame as any).getContext === 'function') {
      const ctx = (frame as any).getContext('2d');
      if (ctx && typeof ctx.getImageData === 'function') {
        const img = ctx.getImageData(0, 0, this.width, this.height);
        rgba = img.data || img;
      } else {
        throw new Error('Failed to get 2D rendering context from canvas');
      }
    } else {
      throw new Error('addFrame requires CanvasRenderingContext2D, ImageData, or HTMLCanvasElement');
    }

    // Delay in centiseconds (10ms ticks)
    const defaultDelay = Math.round(1000 / this.fps);
    const effectiveDelayMs = delayMs !== undefined ? delayMs : defaultDelay;
    const delayTicks = Math.max(1, Math.round(effectiveDelayMs / 10));

    // Quantize 32-bit RGBA to 256-color palette
    const quant = quantizeRgba(rgba, this.width, this.height, this.quality);

    // Graphic Control Extension (8 bytes)
    const gce = new Uint8Array(8);
    gce[0] = 0x21; // Extension Introducer
    gce[1] = 0xf9; // Graphic Control Label
    gce[2] = 0x04; // Block size
    gce[3] = (2 << 2) | (quant.hasTransparency ? 1 : 0); // Disposal: restore to bg
    gce[4] = delayTicks & 0xff;
    gce[5] = (delayTicks >> 8) & 0xff;
    gce[6] = quant.hasTransparency ? (quant.transparentIndex ?? 0) : 0;
    gce[7] = 0x00; // Block terminator
    this.chunks.push(gce);

    // Image Descriptor (10 bytes)
    const id = new Uint8Array(10);
    id[0] = 0x2c; // Image separator
    id[1] = 0x00; // Left (0)
    id[2] = 0x00;
    id[3] = 0x00; // Top (0)
    id[4] = 0x00;
    id[5] = this.width & 0xff;
    id[6] = (this.width >> 8) & 0xff;
    id[7] = this.height & 0xff;
    id[8] = (this.height >> 8) & 0xff;
    id[9] = 0x87; // Local Color Table flag, 256 colors (2^(7+1))
    this.chunks.push(id);

    // Local Color Table (768 bytes)
    this.chunks.push(quant.palette);

    // LZW compressed image data
    const lzwData = lzwEncode(8, quant.indexedPixels);
    this.chunks.push(lzwData);

    this.frameCount++;
  }

  /**
   * Finalizes the GIF stream and returns the complete binary Uint8Array.
   */
  public finish(): Uint8Array {
    if (this.isFinished) {
      throw new Error('GifEncoder has already finished');
    }
    this.isFinished = true;

    // Trailer (1 byte): ';'
    this.chunks.push(new Uint8Array([0x3b]));

    // Calculate total length and concatenate chunks
    let totalLength = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      totalLength += this.chunks[i].length;
    }

    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      result.set(this.chunks[i], offset);
      offset += this.chunks[i].length;
    }

    return result;
  }
}
