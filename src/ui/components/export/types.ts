import { ExportFormat, ExportStatus } from '../../../core/export/types';

export interface ResolutionPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  { id: 'match', label: 'Match Project', width: 0, height: 0 },
  { id: '1080p', label: '1080p FHD (1920 × 1080)', width: 1920, height: 1080 },
  { id: '720p', label: '720p HD (1280 × 720)', width: 1280, height: 720 },
  { id: '540p', label: '540p SD (960 × 540)', width: 960, height: 540 },
  { id: 'custom', label: 'Custom Resolution', width: 0, height: 0 },
];

export interface ExportConfig {
  format: ExportFormat;
  resolutionId: string;
  width: number;
  height: number;
  fps: number;
  startFrame: number;
  endFrame: number;
  // GIF specific
  gifQuality: number; // 1 (best) to 20
  gifRepeat: number; // 0 for infinite loop
  // Video specific
  videoBitrate: number; // bps
  includeAudio: boolean;
  // Sequence specific
  filenamePrefix: string;
}

export interface ExportProgressState {
  currentFrame: number;
  totalFrames: number;
  percentage: number;
  status: ExportStatus;
  elapsedMs: number;
  estimatedRemainingMs: number | null;
}

export interface ExportResultData {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
}
