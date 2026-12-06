import { ProjectDefinition } from '@studio/core/model/types';
import { OfflineRenderer } from './offlineRenderer';
import {
  SequenceExportOptions,
  SequenceExportResult,
  SequenceFrameItem,
} from './types';
import { createZipArchive } from './zipWriter';

/**
 * Formats a frame filename with zero-padded index according to configuration options.
 */
export function formatFrameFilename(
  index: number,
  totalFrames: number,
  options?: Partial<SequenceExportOptions>
): string {
  const prefix = options?.filenamePrefix ?? options?.prefix ?? 'frame_';
  const ext = options?.extension ?? 'png';
  const minDigits = options?.minDigits ?? options?.padDigits ?? 4;
  const startIndex = options?.startIndex ?? 1;
  const maxIndex = startIndex + Math.max(1, totalFrames) - 1;
  const padLength = Math.max(minDigits, String(maxIndex).length);
  return `${prefix}${String(index).padStart(padLength, '0')}.${ext}`;
}

/**
 * Converts a data URL (e.g. data:image/png;base64,...) into a binary Uint8Array.
 */
export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } else if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  return new Uint8Array(0);
}

/**
 * Extracts binary PNG image data and Blob from an HTMLCanvasElement.
 */
export async function canvasToPngBytes(
  canvas: HTMLCanvasElement
): Promise<{ blob: Blob; data: Uint8Array }> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png');
    });
    if (blob) {
      const buffer = await blob.arrayBuffer();
      return { blob, data: new Uint8Array(buffer) };
    }
  }

  if (typeof canvas.toDataURL === 'function') {
    const dataUrl = canvas.toDataURL('image/png');
    const data = dataUrlToUint8Array(dataUrl);
    const blob =
      typeof Blob !== 'undefined'
        ? new Blob([data as any], { type: 'image/png' })
        : ({ size: data.byteLength, type: 'image/png' } as Blob);
    return { blob, data };
  }

  // Headless minimal fallback PNG header
  const fallbackData = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const blob =
    typeof Blob !== 'undefined'
      ? new Blob([fallbackData as any], { type: 'image/png' })
      : ({ size: fallbackData.byteLength, type: 'image/png' } as Blob);
  return { blob, data: fallbackData };
}

/**
 * Exporter class managing PNG frame sequence generation and PKZIP archiving.
 */
export class SequenceExporter {
  constructor(private project?: ProjectDefinition) {}

  public async export(options?: SequenceExportOptions): Promise<SequenceExportResult> {
    if (!this.project) {
      throw new Error('ProjectDefinition is required for SequenceExporter.export()');
    }
    const renderer = new OfflineRenderer(this.project);
    const canvases = await renderer.renderFrames({
      ...options,
      onProgress: (p) => {
        if (options?.onProgress) {
          options.onProgress({
            ...p,
            status: 'rendering',
          });
        }
      },
    });
    return this.exportFromCanvases(canvases, options);
  }

  public async exportFromCanvases(
    canvases: HTMLCanvasElement[],
    options?: SequenceExportOptions
  ): Promise<SequenceExportResult> {
    const totalFrames = canvases.length;
    const fps = options?.fps ?? this.project?.fps ?? 30;
    const width = options?.width ?? (canvases[0]?.width || this.project?.width || 1920);
    const height = options?.height ?? (canvases[0]?.height || this.project?.height || 1080);
    const startIndex = options?.startIndex ?? 1;

    const frames: SequenceFrameItem[] = [];
    const zipEntries: Array<{ name: string; data: Uint8Array }> = [];

    for (let i = 0; i < totalFrames; i++) {
      const frameIndex = startIndex + i;
      const canvas = canvases[i];
      const filename = formatFrameFilename(frameIndex, totalFrames, options);
      const { blob, data } = await canvasToPngBytes(canvas);

      const item: SequenceFrameItem = {
        index: frameIndex,
        frameNumber: i,
        filename,
        blob,
        data,
        width: canvas.width || width,
        height: canvas.height || height,
      };
      frames.push(item);
      zipEntries.push({ name: filename, data });

      if (options?.onProgress) {
        options.onProgress({
          currentFrame: i + 1,
          totalFrames,
          percentage: Math.round(((i + 1) / totalFrames) * 100),
          status: 'encoding',
        });
      }
    }

    let zipBlob: Blob | undefined;
    let zipData: Uint8Array | undefined;

    if (options?.zip !== false && zipEntries.length > 0) {
      zipData = createZipArchive(zipEntries);
      if (typeof Blob !== 'undefined') {
        zipBlob = new Blob([zipData as any], { type: 'application/zip' });
      }
    }

    if (options?.onProgress) {
      options.onProgress({
        currentFrame: totalFrames,
        totalFrames,
        percentage: 100,
        status: 'complete',
      });
    }

    return {
      frames,
      totalFrames,
      fps,
      width,
      height,
      zipBlob,
      zipData,
    };
  }
}

/**
 * Convenience helper to export a frame sequence from a ProjectDefinition or canvas array.
 */
export async function exportFrameSequence(
  target: ProjectDefinition | HTMLCanvasElement[],
  options?: SequenceExportOptions
): Promise<SequenceExportResult> {
  if (Array.isArray(target)) {
    const exporter = new SequenceExporter();
    return exporter.exportFromCanvases(target, options);
  }
  const exporter = new SequenceExporter(target);
  return exporter.export(options);
}
