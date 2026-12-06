import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PlaybackController } from '../src/core/timeline/controller';
import { createDefaultProject } from '@studio/core/model/defaults';
import { ProjectDefinition } from '@studio/core/model/types';

describe('Timeline & PlaybackController', () => {
  let project: ProjectDefinition;
  let controller: PlaybackController;

  beforeEach(() => {
    project = createDefaultProject(); // 180 frames, 60 fps
    controller = new PlaybackController(project);
  });

  it('initializes at frame 0 and paused state', () => {
    expect(controller.getCurrentFrame()).toBe(0);
    expect(controller.getCurrentTime()).toBe(0);
    expect(controller.getIsPlaying()).toBe(false);
    expect(controller.getTotalFrames()).toBe(180);
    expect(controller.getFps()).toBe(60);
    expect(controller.getDuration()).toBe(3.0); // 180 / 60
  });

  it('manages play, pause, and toggle states', () => {
    const playListener = vi.fn();
    const pauseListener = vi.fn();

    controller.on('play', playListener);
    controller.on('pause', pauseListener);

    controller.play();
    expect(controller.getIsPlaying()).toBe(true);
    expect(playListener).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(controller.getIsPlaying()).toBe(false);
    expect(pauseListener).toHaveBeenCalledTimes(1);

    controller.togglePlay();
    expect(controller.getIsPlaying()).toBe(true);

    controller.togglePlay();
    expect(controller.getIsPlaying()).toBe(false);
  });

  it('seeks to target frame with boundary clamping', () => {
    const frameListener = vi.fn();
    controller.on('frame', frameListener);

    controller.seek(45);
    expect(controller.getCurrentFrame()).toBe(45);
    expect(controller.getCurrentTime()).toBeCloseTo(45 / 60, 5);
    expect(frameListener).toHaveBeenCalled();

    // Clamp below 0
    controller.seek(-20);
    expect(controller.getCurrentFrame()).toBe(0);

    // Clamp above totalFrames - 1
    controller.seek(500);
    expect(controller.getCurrentFrame()).toBe(179);
  });

  it('seeks by time in seconds', () => {
    controller.seekTime(1.5); // 1.5s * 60 fps = 90 frames
    expect(controller.getCurrentFrame()).toBe(90);
  });

  it('steps forward and backward with frame precision', () => {
    controller.seek(10);

    controller.stepForward(5);
    expect(controller.getCurrentFrame()).toBe(15);

    controller.stepBackward(2);
    expect(controller.getCurrentFrame()).toBe(13);

    controller.stepBackward(20);
    // When loop is true, steps wrap around or clamp
    controller.setLoop(false);
    controller.seek(2);
    controller.stepBackward(5);
    expect(controller.getCurrentFrame()).toBe(0);
  });

  it('advances frames accurately during simulated tick clock', () => {
    controller.setLoop(true);
    controller.seek(0);
    controller.play();

    // Advance by 1/60th second -> should advance exactly 1 frame
    controller.tick(1.0 / 60.0);
    expect(controller.getCurrentFrame()).toBe(1);

    // Advance by 0.5 seconds -> 30 frames
    controller.tick(0.5);
    expect(controller.getCurrentFrame()).toBe(31);
  });

  it('loops seamlessly at timeline boundaries when looping is enabled', () => {
    controller.setLoop(true);
    controller.seek(178);
    controller.play();

    // Advance 5 frames beyond 179
    controller.tick(5 / 60.0);
    // (178 + 5) % 180 = 3
    expect(controller.getCurrentFrame()).toBe(3);
  });

  it('pauses and triggers end event when non-looping playback reaches boundary', () => {
    const endListener = vi.fn();
    controller.on('end', endListener);
    controller.setLoop(false);
    controller.play();
    controller.seek(175);

    // Advance past end
    controller.tick(10 / 60.0);
    expect(controller.getCurrentFrame()).toBe(179);
    expect(controller.getIsPlaying()).toBe(false);
    expect(endListener).toHaveBeenCalledTimes(1);
  });
});
