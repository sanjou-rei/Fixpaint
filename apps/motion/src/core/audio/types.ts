export type { AudioClipDefinition, AudioTrackDefinition } from '@studio/core/model/types';

export interface WaveformData {
  peaks: number[]; // normalized [0, 1] peak amplitude per time slice
  durationSeconds: number;
  samplesPerPeak: number;
}

export interface ActiveAudioClipState {
  clipId: string;
  trackId: string;
  sourceUrl?: string;
  playbackOffset: number; // in seconds
  volume: number; // computed effective volume [0, 1]
  muted: boolean;
  solo?: boolean;
}
