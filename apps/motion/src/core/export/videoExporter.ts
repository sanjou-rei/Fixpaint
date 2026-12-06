import { ProjectDefinition } from '@studio/core/model/types';
import { Canvas2DRenderer } from '../renderer/canvas2d';
import { OfflineRenderer } from './offlineRenderer';
import { VideoExportOptions, VideoExportResult } from './types';
import { dataUrlToUint8Array } from './sequenceExporter';
import { createWebmContainer } from './webmWriter';

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as any).MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    (typeof HTMLCanvasElement.prototype.captureStream === 'function' ||
      typeof (HTMLCanvasElement.prototype as any).mozCaptureStream === 'function')
  );
}

export function getSupportedVideoMimeType(preferred: 'webm' | 'mp4' = 'webm'): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return preferred === 'mp4' ? 'video/mp4' : 'video/webm';
  }
  const list = preferred === 'mp4'
    ? ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? (preferred === 'mp4' ? 'video/mp4' : 'video/webm');
}

function resolveParams(project: ProjectDefinition, options: VideoExportOptions) {
  const fps = options.fps ?? project.fps ?? 30;
  const width = options.width ?? project.width ?? 1920;
  const height = options.height ?? project.height ?? 1080;
  const startFrame = options.startFrame ?? 0;
  const endFrame = options.endFrame ?? (project.totalFrames > 0 ? project.totalFrames - 1 : 0);
  const totalFrames = Math.max(1, endFrame - startFrame + 1);
  return { fps, width, height, startFrame, endFrame, totalFrames, duration: totalFrames / fps };
}

async function exportWithMediaRecorder(
  project: ProjectDefinition,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const { fps, width, height, startFrame, totalFrames, duration } = resolveParams(project, options);
  const canvas = (typeof document !== 'undefined' && document.createElement)
    ? document.createElement('canvas')
    : (new (globalThis as any).OffscreenCanvas(width, height) as any);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const renderer = new Canvas2DRenderer(ctx, width, height);
  const getStream = (canvas as any).captureStream || (canvas as any).mozCaptureStream;
  if (!getStream) throw new Error('Canvas captureStream is not supported');
  const stream: MediaStream = getStream.call(canvas, fps);

  const mimeType = options.mimeType ?? getSupportedVideoMimeType(options.format ?? 'webm');
  const bitrate = options.bitrate ?? options.videoBitrate ?? 2_500_000;
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = reject;
  });

  recorder.start();
  const videoTrack = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;

  for (let i = 0; i < totalFrames; i++) {
    renderer.clear(project.backgroundColor);
    renderer.renderProjectAtFrame(project, startFrame + i);
    if (videoTrack && typeof (videoTrack as any).requestFrame === 'function') {
      (videoTrack as any).requestFrame();
    }
    await new Promise((r) => setTimeout(r, 1000 / fps));
    options.onProgress?.({
      currentFrame: i + 1,
      totalFrames,
      percentage: Math.round(((i + 1) / totalFrames) * 100),
      status: 'recording',
    });
  }

  options.onProgress?.({ currentFrame: totalFrames, totalFrames, percentage: 100, status: 'encoding' });
  recorder.stop();
  const blob = await stopPromise;
  return { blob, mimeType, duration, totalFrames, width, height, fps };
}

async function exportWithFallback(
  project: ProjectDefinition,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const { fps, width, height, startFrame, endFrame, totalFrames, duration } = resolveParams(project, options);
  const offlineRenderer = new OfflineRenderer(project);
  const canvases = await offlineRenderer.renderFrames({
    width, height, fps, startFrame, endFrame,
    onProgress: (p) => options.onProgress?.({ ...p, status: 'rendering' }),
  });

  const frameBuffers: Uint8Array[] = canvases.map((c) => {
    if (typeof (c as any).toBuffer === 'function') return new Uint8Array((c as any).toBuffer());
    if (typeof c.toDataURL === 'function') return dataUrlToUint8Array(c.toDataURL('image/png'));
    return new Uint8Array(width * height * 4);
  });

  options.onProgress?.({ currentFrame: totalFrames, totalFrames, percentage: 95, status: 'encoding' });
  const containerBytes = createWebmContainer({ width, height, fps, totalFrames, frames: frameBuffers });
  const mimeType = options.mimeType ?? 'video/webm';
  const blob = typeof Blob !== 'undefined'
    ? new Blob([containerBytes as any], { type: mimeType })
    : ({ size: containerBytes.byteLength, type: mimeType } as Blob);

  options.onProgress?.({ currentFrame: totalFrames, totalFrames, percentage: 100, status: 'complete' });
  return { blob, mimeType, duration, totalFrames, width, height, fps };
}

export class VideoExporter {
  constructor(private project: ProjectDefinition) {}

  public static isSupported(): boolean {
    return isMediaRecorderSupported();
  }

  public static getSupportedMimeTypes(): string[] {
    const list = [
      'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm',
      'video/mp4;codecs=avc1', 'video/mp4',
    ];
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return ['video/webm'];
    }
    return list.filter((t) => MediaRecorder.isTypeSupported(t));
  }

  public async export(options?: VideoExportOptions): Promise<VideoExportResult> {
    const opts = options ?? {};
    if (isMediaRecorderSupported()) {
      try {
        return await exportWithMediaRecorder(this.project, opts);
      } catch {
        return await exportWithFallback(this.project, opts);
      }
    }
    return await exportWithFallback(this.project, opts);
  }
}

export async function exportVideo(
  project: ProjectDefinition,
  options?: VideoExportOptions
): Promise<VideoExportResult> {
  return new VideoExporter(project).export(options);
}
