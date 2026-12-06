import { AudioClipDefinition } from './types';

/**
 * Checks whether the Web Audio API is supported in the current environment.
 * Safe to execute in both Node.js/Vitest (returns false) and browser environments.
 */
export function isWebAudioSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('AudioContext' in window || 'webkitAudioContext' in window)
  );
}

/**
 * Interface for audio playback drivers (Web Audio, Headless, Mock).
 */
export interface IAudioPlaybackDriver {
  init(): Promise<void>;
  playClip(clip: AudioClipDefinition, offsetSeconds?: number): void;
  stopAll(): void;
  setMasterVolume(volume: number): void;
  dispose?(): void;
}

/**
 * Web Audio API playback driver.
 * Gracefully no-ops in headless / non-browser environments without throwing ReferenceError.
 */
export class WebAudioDriver implements IAudioPlaybackDriver {
  private audioContext: AudioContext | null = null;
  private masterGainNode: GainNode | null = null;
  private activeSources: Map<string, { stop: () => void; node?: any }> = new Map();
  private masterVolume: number = 1.0;
  private initialized: boolean = false;

  constructor(customAudioContext?: any) {
    if (customAudioContext) {
      this.audioContext = customAudioContext;
    }
  }

  async init(): Promise<void> {
    if (this.audioContext) {
      if (
        this.audioContext.state === 'suspended' &&
        typeof this.audioContext.resume === 'function'
      ) {
        try {
          await this.audioContext.resume();
        } catch {
          // Autoplay policy may reject until user gesture
        }
      }
    } else if (isWebAudioSupported()) {
      try {
        const AudioContextClass =
          window.AudioContext || (window as any).webkitAudioContext;
        this.audioContext = new AudioContextClass();
        if (
          this.audioContext.state === 'suspended' &&
          typeof this.audioContext.resume === 'function'
        ) {
          try {
            await this.audioContext.resume();
          } catch {
            // Autoplay policy
          }
        }
      } catch {
        // Fallback gracefully
      }
    }

    if (this.audioContext && typeof this.audioContext.createGain === 'function') {
      try {
        if (!this.masterGainNode) {
          this.masterGainNode = this.audioContext.createGain();
          if (this.masterGainNode.gain) {
            this.masterGainNode.gain.setValueAtTime(
              this.masterVolume,
              this.audioContext.currentTime || 0
            );
          }
          if (this.audioContext.destination) {
            this.masterGainNode.connect(this.audioContext.destination);
          }
        }
      } catch {
        // Safe no-op
      }
    }

    this.initialized = true;
  }

  playClip(clip: AudioClipDefinition, offsetSeconds: number = 0): void {
    if (clip.muted || this.masterVolume <= 0) {
      return;
    }

    // Stop existing playback of this clip if already active
    const existing = this.activeSources.get(clip.id);
    if (existing) {
      try {
        existing.stop();
      } catch {
        // Safe no-op
      }
      this.activeSources.delete(clip.id);
    }

    // Headless / unsupported fallback: gracefully no-op
    if (!this.audioContext && typeof window === 'undefined') {
      return;
    }

    // Browser audio playback via HTMLAudioElement if sourceUrl is available
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined' && clip.sourceUrl) {
      try {
        const audio = new Audio(clip.sourceUrl);
        audio.currentTime = Math.max(0, offsetSeconds || 0);
        audio.volume = Math.max(
          0,
          Math.min(1, this.masterVolume * (clip.volume?.value ?? 1.0))
        );
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay policy or media load error handled gracefully
          });
        }
        this.activeSources.set(clip.id, {
          stop: () => {
            try {
              audio.pause();
              audio.currentTime = 0;
            } catch {
              // Safe no-op
            }
          },
          node: audio,
        });
        return;
      } catch {
        // Gracefully no-op
      }
    }

    // Web Audio BufferSource fallback if audioContext supports createBufferSource
    if (this.audioContext && typeof this.audioContext.createBufferSource === 'function') {
      try {
        const source = this.audioContext.createBufferSource();
        const gainNode = this.audioContext.createGain();
        if (gainNode.gain) {
          gainNode.gain.setValueAtTime(
            Math.max(0, Math.min(1, clip.volume?.value ?? 1.0)),
            this.audioContext.currentTime || 0
          );
        }
        source.connect(gainNode);
        if (this.masterGainNode) {
          gainNode.connect(this.masterGainNode);
        } else if (this.audioContext.destination) {
          gainNode.connect(this.audioContext.destination);
        }

        this.activeSources.set(clip.id, {
          stop: () => {
            try {
              source.stop();
            } catch {}
            try {
              source.disconnect();
            } catch {}
            try {
              gainNode.disconnect();
            } catch {}
          },
          node: source,
        });
      } catch {
        // Safe no-op
      }
    }
  }

  stopAll(): void {
    for (const [, source] of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Ignore errors during stop
      }
    }
    this.activeSources.clear();
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGainNode && this.audioContext) {
      try {
        const time = this.audioContext.currentTime || 0;
        this.masterGainNode.gain.setValueAtTime(this.masterVolume, time);
      } catch {
        if (this.masterGainNode.gain) {
          this.masterGainNode.gain.value = this.masterVolume;
        }
      }
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getActiveSourcesCount(): number {
    return this.activeSources.size;
  }

  dispose(): void {
    this.stopAll();
    if (
      this.audioContext &&
      typeof this.audioContext.close === 'function' &&
      this.audioContext.state !== 'closed'
    ) {
      try {
        this.audioContext.close();
      } catch {
        // Safe no-op
      }
    }
    this.audioContext = null;
    this.masterGainNode = null;
    this.initialized = false;
  }
}

/**
 * Explicit headless audio driver for testing in environments without Web Audio API.
 */
export class HeadlessAudioDriver implements IAudioPlaybackDriver {
  private masterVolume: number = 1.0;
  private playingClips: Map<
    string,
    { clip: AudioClipDefinition; offset: number }
  > = new Map();

  async init(): Promise<void> {
    return Promise.resolve();
  }

  playClip(clip: AudioClipDefinition, offsetSeconds: number = 0): void {
    if (clip.muted || this.masterVolume <= 0) return;
    this.playingClips.set(clip.id, { clip, offset: offsetSeconds });
  }

  stopAll(): void {
    this.playingClips.clear();
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  getPlayingClips(): Map<string, { clip: AudioClipDefinition; offset: number }> {
    return new Map(this.playingClips);
  }
}
