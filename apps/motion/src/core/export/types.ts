/**
 * Supported media export formats in Alight Motion Replica.
 */
export type ExportFormat = 'gif' | 'png-sequence' | 'video-webm' | 'mp4';

/**
 * Pipeline status states during media export execution.
 */
export type ExportStatus =
  | 'idle'
  | 'rendering'
  | 'recording'
  | 'encoding'
  | 'completed'
  | 'complete'
  | 'aborted'
  | 'error';

/**
 * Progress event payload reported during offline rendering and media encoding.
 */
export interface ExportProgress {
  currentFrame: number;
  totalFrames: number;
  percentage: number; // 0..100
  status: ExportStatus | string;
}

/**
 * Shared base options for rendering and exporting.
 */
export interface BaseExportOptions {
  width?: number;
  height?: number;
  fps?: number;
  startFrame?: number;
  endFrame?: number;
  onProgress?: (progress: ExportProgress) => void;
}

/**
 * Options configuring offline frame rendering.
 */
export interface OfflineRenderOptions extends BaseExportOptions {}

/**
 * Options configuring the pure TypeScript GIF89a encoder.
 */
export interface GifEncoderOptions {
  width: number;
  height: number;
  fps: number;
  repeat?: number; // 0 for infinite loop, -1 for play once, N for N loops
  quality?: number; // 1 (highest fidelity) to 20 (fastest)
}

/**
 * Options configuring PNG frame sequence export.
 */
export interface SequenceExportOptions extends BaseExportOptions {
  filenamePrefix?: string; // default: 'frame_'
  prefix?: string; // alias for filenamePrefix
  extension?: string; // default: 'png'
  startIndex?: number; // default: 1
  minDigits?: number; // default: 4 (e.g. frame_0001.png)
  padDigits?: number; // alias for minDigits
  zip?: boolean; // default: true (bundles sequence as PKZIP)
}

export type SequenceExporterOptions = SequenceExportOptions;

/**
 * Item representing an individual exported frame in an image sequence.
 */
export interface SequenceFrameItem {
  index: number;
  frameNumber: number;
  filename: string;
  blob: Blob;
  data: Uint8Array;
  width: number;
  height: number;
}

/**
 * Result returned by sequence export operation.
 */
export interface SequenceExportResult {
  frames: SequenceFrameItem[];
  totalFrames: number;
  fps: number;
  width: number;
  height: number;
  zipBlob?: Blob;
  zipData?: Uint8Array;
}

/**
 * Options configuring video export.
 */
export interface VideoExportOptions extends BaseExportOptions {
  format?: 'webm' | 'mp4';
  mimeType?: string;
  bitrate?: number; // bits per second
  videoBitrate?: number; // alias
  audioBitrate?: number;
  includeAudio?: boolean;
  quality?: number; // 0..1
}

export type VideoExporterOptions = VideoExportOptions;

/**
 * Result returned by video export operation.
 */
export interface VideoExportResult {
  blob: Blob;
  mimeType: string;
  duration: number; // in seconds
  totalFrames: number;
  width: number;
  height: number;
  fps: number;
}

/**
 * Comprehensive export options for general export dispatch.
 */
export interface ExportOptions extends BaseExportOptions {
  format: ExportFormat;
  quality?: number;
  filename?: string;
  gifRepeat?: number;
  videoBitrate?: number;
  audioBitrate?: number;
  includeAudio?: boolean;
}

/**
 * Encapsulates the output of a completed export operation.
 */
export interface ExportResult {
  format: ExportFormat;
  mimeType: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  durationMs: number;
  blob?: Blob;
  buffer?: Uint8Array;
  frames?: (HTMLCanvasElement | ImageData | Blob | SequenceFrameItem)[];
  filename?: string;
  url?: string;
}
