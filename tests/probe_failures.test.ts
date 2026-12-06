import { describe, it, expect, vi } from 'vitest';
import {
  Canvas2DRenderer,
  createDefaultStyle,
  createDefaultProject,
  PlaybackController,
  ProjectDefinition,
} from '../src/index';

describe('Deep Dive Stress & Hardened Boundary Verification (probe_failures)', () => {
  it('HARDENED 1: seek(NaN) and non-finite values are safely rejected with no state corruption or emissions', () => {
    const project = createDefaultProject();
    const controller = new PlaybackController(project);

    controller.seek(15);
    expect(controller.getCurrentFrame()).toBe(15);

    let emittedFrame: number | null = null;
    let seekEmitted = false;
    controller.on('frame', (data) => {
      emittedFrame = data.frame;
    });
    controller.on('seek', () => {
      seekEmitted = true;
    });

    // Attempt seek(NaN)
    controller.seek(NaN);

    expect(controller.getCurrentFrame()).toBe(15);
    expect(Number.isNaN(controller.getCurrentFrame())).toBe(false);
    expect(Number.isNaN(controller.getCurrentTime())).toBe(false);
    expect(emittedFrame).toBeNull();
    expect(seekEmitted).toBe(false);

    // Attempt Infinity and -Infinity
    controller.seek(Infinity);
    expect(controller.getCurrentFrame()).toBe(15);

    controller.seek(-Infinity);
    expect(controller.getCurrentFrame()).toBe(15);

    // Attempt seekTime(NaN)
    controller.seekTime(NaN);
    expect(controller.getCurrentFrame()).toBe(15);
  });

  it('HARDENED 2: totalFrames = 0 with looping playback safely clamps to 0 without NaN in tick()', () => {
    const zeroFrameProject: ProjectDefinition = {
      ...createDefaultProject(),
      totalFrames: 0,
    };
    const controller = new PlaybackController(zeroFrameProject);
    controller.setLoop(true);

    controller.tick(1 / 60, true);

    expect(Number.isNaN(controller.getCurrentFrame())).toBe(false);
    expect(controller.getCurrentFrame()).toBe(0);
    expect(Number.isNaN(controller.getCurrentTime())).toBe(false);
    expect(controller.getCurrentTime()).toBe(0);
  });

  it('HARDENED 3: tick() does NOT advance frames when paused and does not emit duplicate end events', () => {
    const project = createDefaultProject();
    const controller = new PlaybackController(project);
    controller.setLoop(false);

    expect(controller.getIsPlaying()).toBe(false);
    expect(controller.getCurrentFrame()).toBe(0);

    // Call tick while paused -> must NOT advance
    controller.tick(10 / 60);
    expect(controller.getCurrentFrame()).toBe(0);
    expect(controller.getIsPlaying()).toBe(false);

    // Start playback and seek near the end
    controller.play();
    expect(controller.getIsPlaying()).toBe(true);
    controller.seek(175);

    let endCount = 0;
    controller.on('end', () => endCount++);

    // Tick past end (175 + 10 = 185 > 179)
    controller.tick(10 / 60);
    expect(controller.getCurrentFrame()).toBe(179);
    expect(controller.getIsPlaying()).toBe(false);
    expect(endCount).toBe(1);

    // Subsequent ticks while paused at end must NOT emit duplicate end events
    controller.tick(1 / 60);
    expect(endCount).toBe(1);

    controller.tick(1 / 60);
    expect(endCount).toBe(1);

    // Even if allowPaused = true while already at end, must NOT emit duplicate end
    controller.tick(1 / 60, true);
    expect(endCount).toBe(1);
  });

  it('HARDENED 4: Canvas2DRenderer.drawStar(points = 0) safely clamps points and generates finite coordinates', () => {
    const lineToCalls: [number, number][] = [];
    const moveToCalls: [number, number][] = [];
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      setTransform: vi.fn(),
      transform: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn((x: number, y: number) => {
        moveToCalls.push([x, y]);
      }),
      lineTo: vi.fn((x: number, y: number) => {
        lineToCalls.push([x, y]);
      }),
      arc: vi.fn(),
      arcTo: vi.fn(),
      roundRect: vi.fn(),
      rect: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      globalAlpha: 1.0,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
    const style = createDefaultStyle();

    const degeneratePoints = [0, 1, 2, -5, NaN, -Infinity, Infinity];
    for (const pts of degeneratePoints) {
      lineToCalls.length = 0;
      moveToCalls.length = 0;

      renderer.drawStar(0, 0, pts, 100, 50, style);

      expect(lineToCalls.length).toBeGreaterThan(0);
      const hasNaNLine = lineToCalls.some(([x, y]) => Number.isNaN(x) || Number.isNaN(y));
      const hasNaNMove = moveToCalls.some(([x, y]) => Number.isNaN(x) || Number.isNaN(y));
      expect(hasNaNLine).toBe(false);
      expect(hasNaNMove).toBe(false);
    }
  });
});
