import { ProjectDefinition } from '@studio/core/model/types';
import { TimelineClock } from './clock';

export type PlaybackEvent = 'frame' | 'play' | 'pause' | 'end' | 'seek';

export type EventCallback = (data: {
  frame: number;
  time: number;
  isPlaying: boolean;
  event: PlaybackEvent;
}) => void;

/**
 * Frame-accurate Timeline Playback Controller
 *
 * Coordinates transport states (play/pause/loop/step/seek), accurately increments
 * frame counters according to project FPS, and notifies subscribers.
 */
export class PlaybackController {
  private project: ProjectDefinition;
  private currentFrame = 0;
  private accumulator = 0.0;
  private isPlaying = false;
  private isLooping = true;
  private playbackRate = 1.0;

  private clock: TimelineClock;
  private listeners: Map<PlaybackEvent, Set<EventCallback>> = new Map();

  constructor(project: ProjectDefinition) {
    this.project = project;
    this.clock = new TimelineClock((deltaSec) => this.tick(deltaSec));
  }

  getProject(): ProjectDefinition {
    return this.project;
  }

  setProject(project: ProjectDefinition): void {
    this.project = project;
    this.seek(Math.min(this.currentFrame, Math.max(0, project.totalFrames - 1)));
  }

  getCurrentFrame(): number {
    return this.currentFrame;
  }

  getCurrentTime(): number {
    return this.project.fps > 0 ? this.currentFrame / this.project.fps : 0;
  }

  getTotalFrames(): number {
    return this.project.totalFrames;
  }

  getDuration(): number {
    return this.project.fps > 0 ? this.project.totalFrames / this.project.fps : 0;
  }

  getFps(): number {
    return this.project.fps;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  getIsLooping(): boolean {
    return this.isLooping;
  }

  setLoop(loop: boolean): void {
    this.isLooping = loop;
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.1, Math.min(10.0, rate));
  }

  getPlaybackRate(): number {
    return this.playbackRate;
  }

  play(): void {
    if (this.isPlaying || this.project.totalFrames <= 0) return;
    if (this.currentFrame >= this.project.totalFrames - 1) {
      this.currentFrame = 0;
    }
    this.isPlaying = true;
    this.accumulator = 0.0;
    this.clock.start();
    this.emit('play');
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.clock.stop();
    this.emit('pause');
  }

  togglePlay(): void {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  seek(frame: number): void {
    if (typeof frame !== 'number' || !Number.isFinite(frame)) {
      return;
    }
    const maxFrame = Math.max(0, this.project.totalFrames - 1);
    const clamped = Math.max(0, Math.min(maxFrame, Math.round(frame)));
    if (this.currentFrame !== clamped) {
      this.currentFrame = clamped;
      this.accumulator = 0.0;
      this.emit('seek');
      this.emit('frame');
    }
  }

  seekTime(seconds: number): void {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
      return;
    }
    const frame = Math.round(seconds * this.project.fps);
    this.seek(frame);
  }

  stepForward(count = 1): void {
    const safeCount = Number.isFinite(count) ? Math.round(count) : 1;
    const maxFrame = Math.max(0, this.project.totalFrames - 1);
    let next = this.currentFrame + safeCount;
    if (next > maxFrame) {
      next = this.isLooping ? 0 : maxFrame;
    }
    this.seek(next);
  }

  stepBackward(count = 1): void {
    const safeCount = Number.isFinite(count) ? Math.round(count) : 1;
    const maxFrame = Math.max(0, this.project.totalFrames - 1);
    let next = this.currentFrame - safeCount;
    if (next < 0) {
      next = this.isLooping ? maxFrame : 0;
    }
    this.seek(next);
  }

  /**
   * Advances the timeline clock by delta seconds.
   * Can be invoked automatically by requestAnimationFrame or manually in tests.
   * When allowPaused is false (default), tick() no-ops if isPlaying is false.
   */
  tick(deltaSeconds?: number, allowPaused = false): void {
    if (!this.isPlaying && !allowPaused) return;
    if (this.project.totalFrames <= 0) {
      this.currentFrame = 0;
      return;
    }

    const rawDelta = deltaSeconds !== undefined ? deltaSeconds : 1.0 / this.project.fps;
    const delta = Number.isFinite(rawDelta) && rawDelta >= 0 ? rawDelta : 0;
    const fps = this.project.fps > 0 ? this.project.fps : 60;
    const rate = this.playbackRate > 0 ? this.playbackRate : 1.0;
    const frameDuration = 1.0 / (fps * rate);

    this.accumulator += delta;

    const framesToAdvance = Math.floor(this.accumulator / frameDuration);
    this.accumulator = this.accumulator % frameDuration;

    if (framesToAdvance > 0) {
      const maxFrame = Math.max(0, this.project.totalFrames - 1);
      let targetFrame = this.currentFrame + framesToAdvance;

      if (targetFrame >= maxFrame) {
        if (this.isLooping) {
          targetFrame = this.project.totalFrames > 0 ? targetFrame % this.project.totalFrames : 0;
        } else {
          const wasAtEnd = !this.isPlaying && this.currentFrame === maxFrame;
          targetFrame = maxFrame;
          this.currentFrame = targetFrame;
          if (!wasAtEnd) {
            this.pause();
            this.emit('end');
            this.emit('frame');
          }
          return;
        }
      }

      this.currentFrame = targetFrame;
      this.emit('frame');
    }
  }

  on(event: PlaybackEvent, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  private emit(event: PlaybackEvent): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;

    const data = {
      frame: this.currentFrame,
      time: this.getCurrentTime(),
      isPlaying: this.isPlaying,
      event,
    };

    set.forEach((cb) => {
      try {
        cb(data);
      } catch (err) {
        console.error(`Error in PlaybackController listener for "${event}":`, err);
      }
    });
  }

  destroy(): void {
    this.pause();
    this.listeners.clear();
  }
}
