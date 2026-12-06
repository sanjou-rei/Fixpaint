import { AudioTrackDefinition, ActiveAudioClipState } from './types';
import { interpolateProperty } from '@studio/core/animation/interpolator';

/**
 * Deterministic multi-track audio mixer calculating volume and playback status per frame.
 */
export class AudioMixer {
  private masterVolume: number = 1.0;
  private muted: boolean = false;

  constructor(masterVolume: number = 1.0) {
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
  }

  setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Evaluates active audio clips and their resolved volumes at a specific frame.
   */
  evaluateActiveClips(
    tracks: AudioTrackDefinition[] | undefined,
    frame: number,
    fps: number
  ): ActiveAudioClipState[] {
    if (!tracks || tracks.length === 0 || this.muted) {
      return [];
    }

    // Track solo precedence: if any track has solo === true, ignore all non-solo tracks
    const hasSoloTrack = tracks.some((t) => Boolean(t.solo));
    const candidateTracks = hasSoloTrack
      ? tracks.filter((t) => Boolean(t.solo))
      : tracks;

    // Clip solo precedence: if any clip in eligible tracks has solo === true, prioritize soloed clips
    const hasSoloClip = candidateTracks.some(
      (t) => !t.muted && t.clips.some((c) => Boolean(c.solo))
    );

    const activeClips: ActiveAudioClipState[] = [];

    for (const track of candidateTracks) {
      if (track.muted) continue;

      const trackVol = Math.max(0, Math.min(1, track.volume ?? 1.0));

      for (const clip of track.clips) {
        if (clip.muted) continue;
        if (hasSoloClip && !clip.solo) continue;

        const endFrame = clip.startFrame + clip.durationFrames;
        if (frame >= clip.startFrame && frame < endFrame) {
          const rawClipVol = interpolateProperty(clip.volume, frame);
          const clipVol = Math.max(0, Math.min(1, rawClipVol));

          const finalVolume = this.masterVolume * trackVol * clipVol;

          const frameOffset = frame - clip.startFrame;
          const playbackOffset =
            frameOffset / Math.max(1, fps) + (clip.sourceOffsetSeconds || 0);

          activeClips.push({
            clipId: clip.id,
            trackId: track.id,
            sourceUrl: clip.sourceUrl,
            playbackOffset,
            volume: finalVolume,
            muted: false,
            solo: clip.solo,
          });
        }
      }
    }

    return activeClips;
  }
}
