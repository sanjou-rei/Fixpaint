import { describe, it, expect, vi } from 'vitest';
import {
  Canvas2DRenderer,
  createDefaultStyle,
  createDefaultProject,
  PlaybackController,
  ProjectDefinition,
} from '../src/index';

describe('S2-M1 Surgical Hardening & Boundary Guard Verification', () => {
  describe('Boundary Guard 1: seek(NaN) and Non-Finite Frame/Time Inputs', () => {
    it('rejects seek(NaN), seek(Infinity), and seek(-Infinity) without modifying currentFrame or emitting events', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);

      controller.seek(24);
      expect(controller.getCurrentFrame()).toBe(24);

      let frameEventEmitted = false;
      let seekEventEmitted = false;
      controller.on('frame', () => { frameEventEmitted = true; });
      controller.on('seek', () => { seekEventEmitted = true; });

      // Non-finite seek attempts
      controller.seek(NaN);
      expect(controller.getCurrentFrame()).toBe(24);
      expect(frameEventEmitted).toBe(false);
      expect(seekEventEmitted).toBe(false);

      controller.seek(Infinity);
      expect(controller.getCurrentFrame()).toBe(24);

      controller.seek(-Infinity);
      expect(controller.getCurrentFrame()).toBe(24);

      // Invalid type attempts (e.g. non-number cast)
      controller.seek(undefined as unknown as number);
      expect(controller.getCurrentFrame()).toBe(24);

      controller.seek(null as unknown as number);
      expect(controller.getCurrentFrame()).toBe(24);

      expect(frameEventEmitted).toBe(false);
      expect(seekEventEmitted).toBe(false);
    });

    it('rejects seekTime(NaN) and non-finite seconds without state corruption', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);

      controller.seek(30);
      expect(controller.getCurrentFrame()).toBe(30);

      controller.seekTime(NaN);
      expect(controller.getCurrentFrame()).toBe(30);

      controller.seekTime(Infinity);
      expect(controller.getCurrentFrame()).toBe(30);

      controller.seekTime(-Infinity);
      expect(controller.getCurrentFrame()).toBe(30);
    });
  });

  describe('Boundary Guard 2: totalFrames <= 0 Project Boundary Handling', () => {
    it('safely handles totalFrames = 0 without producing NaN or throwing in tick() or play()', () => {
      const zeroFrameProject: ProjectDefinition = {
        ...createDefaultProject(),
        totalFrames: 0,
      };
      const controller = new PlaybackController(zeroFrameProject);

      expect(controller.getCurrentFrame()).toBe(0);
      expect(controller.getCurrentTime()).toBe(0);
      expect(controller.getDuration()).toBe(0);

      // Attempt to play a 0-frame composition -> play() should early return
      controller.play();
      expect(controller.getIsPlaying()).toBe(false);

      // Tick with allowPaused = true and looping
      controller.setLoop(true);
      controller.tick(1 / 60, true);

      expect(controller.getCurrentFrame()).toBe(0);
      expect(Number.isNaN(controller.getCurrentFrame())).toBe(false);
      expect(Number.isNaN(controller.getCurrentTime())).toBe(false);
    });

    it('safely calculates duration and currentTime even if fps is 0', () => {
      const zeroFpsProject: ProjectDefinition = {
        ...createDefaultProject(),
        fps: 0,
        totalFrames: 0,
      };
      const controller = new PlaybackController(zeroFpsProject);

      expect(Number.isNaN(controller.getCurrentTime())).toBe(false);
      expect(controller.getCurrentTime()).toBe(0);
      expect(Number.isNaN(controller.getDuration())).toBe(false);
      expect(controller.getDuration()).toBe(0);
    });
  });

  describe('Boundary Guard 3: Paused Playback State & Duplicate "end" Emission Guard', () => {
    it('does not advance frames when tick() is called while paused unless allowPaused is explicitly true', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);

      expect(controller.getIsPlaying()).toBe(false);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.tick(1.0 / 60.0);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.tick(1.0);
      expect(controller.getCurrentFrame()).toBe(0);

      // When allowPaused = true, manual test advancement is permitted
      controller.tick(1.0 / 60.0, true);
      expect(controller.getCurrentFrame()).toBe(1);
    });

    it('emits "end" exactly once when reaching the end of the timeline and suppresses duplicate emissions', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);
      controller.setLoop(false);

      let endCallCount = 0;
      controller.on('end', () => {
        endCallCount++;
      });

      controller.seek(175);
      controller.play();
      expect(controller.getIsPlaying()).toBe(true);

      // Advance 10 frames (175 + 10 = 185 > maxFrame 179)
      controller.tick(10 / 60.0);
      expect(controller.getCurrentFrame()).toBe(179);
      expect(controller.getIsPlaying()).toBe(false);
      expect(endCallCount).toBe(1);

      // Subsequent ticks while paused at maxFrame must NOT fire 'end' again
      controller.tick(1.0 / 60.0);
      controller.tick(1.0 / 60.0);
      controller.tick(1.0 / 60.0, true); // even with allowPaused=true
      expect(endCallCount).toBe(1);
    });
  });

  describe('Boundary Guard 4: drawStar and drawPolygon Parameter Clamping', () => {
    it('clamps points to >= 3 in drawStar and avoids NaN step / coordinates', () => {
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

      const degenerateCases = [0, 1, 2, -10, NaN, Infinity, -Infinity];

      for (const points of degenerateCases) {
        lineToCalls.length = 0;
        moveToCalls.length = 0;

        renderer.drawStar(100, 100, points, 50, 25, style);

        // Clamped to 3 points means 6 vertices -> 1 moveTo + 5 lineTo
        expect(moveToCalls.length).toBe(1);
        expect(lineToCalls.length).toBe(5);

        const allFiniteMove = moveToCalls.every(([x, y]) => Number.isFinite(x) && !Number.isNaN(x) && Number.isFinite(y) && !Number.isNaN(y));
        const allFiniteLine = lineToCalls.every(([x, y]) => Number.isFinite(x) && !Number.isNaN(x) && Number.isFinite(y) && !Number.isNaN(y));
        expect(allFiniteMove).toBe(true);
        expect(allFiniteLine).toBe(true);
      }
    });

    it('clamps sides to >= 3 in drawPolygon and avoids degenerate counts', () => {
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

      const degenerateCases = [0, 1, 2, -5, NaN, Infinity, -Infinity];

      for (const sides of degenerateCases) {
        lineToCalls.length = 0;
        moveToCalls.length = 0;

        renderer.drawPolygon(100, 100, sides, 40, style);

        // Clamped to 3 sides -> 1 moveTo + 2 lineTo
        expect(moveToCalls.length).toBe(1);
        expect(lineToCalls.length).toBe(2);

        const allFiniteMove = moveToCalls.every(([x, y]) => Number.isFinite(x) && !Number.isNaN(x) && Number.isFinite(y) && !Number.isNaN(y));
        const allFiniteLine = lineToCalls.every(([x, y]) => Number.isFinite(x) && !Number.isNaN(x) && Number.isFinite(y) && !Number.isNaN(y));
        expect(allFiniteMove).toBe(true);
        expect(allFiniteLine).toBe(true);
      }
    });
  });
});
