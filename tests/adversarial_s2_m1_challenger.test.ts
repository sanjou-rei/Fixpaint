import { describe, it, expect, vi } from 'vitest';
import {
  Canvas2DRenderer,
  createDefaultStyle,
  createDefaultProject,
  PlaybackController,
  ProjectDefinition,
} from '../src/index';

describe('Adversarial Stress Test Suite — Challenger S2-M1', () => {
  describe('1. seek() & seekTime() Edge Input Matrix', () => {
    it('exhaustively rejects invalid and non-finite types without corrupting currentFrame or firing events', () => {
      const project = createDefaultProject(); // 180 frames, 60 fps
      const controller = new PlaybackController(project);

      controller.seek(42);
      expect(controller.getCurrentFrame()).toBe(42);

      const firedEvents: string[] = [];
      controller.on('frame', () => firedEvents.push('frame'));
      controller.on('seek', () => firedEvents.push('seek'));

      const invalidInputs: unknown[] = [
        NaN,
        Infinity,
        -Infinity,
        undefined,
        null,
        '42',
        'NaN',
        '',
        {},
        [],
        [10],
        true,
        false,
        () => 10,
        Symbol('seek'),
      ];

      for (const input of invalidInputs) {
        controller.seek(input as number);
        expect(controller.getCurrentFrame()).toBe(42);
        expect(firedEvents.length).toBe(0);
      }
    });

    it('correctly clamps negative numbers and large integers', () => {
      const project = createDefaultProject(); // 180 frames -> maxFrame = 179
      const controller = new PlaybackController(project);

      // Negative values clamp to 0
      controller.seek(-1);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(-0);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(-999999999);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(-1e20);
      expect(controller.getCurrentFrame()).toBe(0);

      // Positive extreme integers clamp to maxFrame (179)
      controller.seek(180);
      expect(controller.getCurrentFrame()).toBe(179);

      controller.seek(1000);
      expect(controller.getCurrentFrame()).toBe(179);

      controller.seek(Number.MAX_SAFE_INTEGER);
      expect(controller.getCurrentFrame()).toBe(179);

      controller.seek(1e20);
      expect(controller.getCurrentFrame()).toBe(179);
    });

    it('correctly rounds float inputs to nearest integer within [0, maxFrame]', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);

      controller.seek(10.2);
      expect(controller.getCurrentFrame()).toBe(10);

      controller.seek(10.5);
      expect(controller.getCurrentFrame()).toBe(11);

      controller.seek(10.8);
      expect(controller.getCurrentFrame()).toBe(11);

      controller.seek(0.49);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(0.5);
      expect(controller.getCurrentFrame()).toBe(1);

      controller.seek(-0.49);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(-0.9);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.seek(178.6);
      expect(controller.getCurrentFrame()).toBe(179);

      controller.seek(179.4);
      expect(controller.getCurrentFrame()).toBe(179);
    });

    it('seekTime() rejects invalid types and non-finite seconds', () => {
      const project = createDefaultProject(); // 60 fps
      const controller = new PlaybackController(project);

      controller.seek(60); // 1.0 second
      expect(controller.getCurrentFrame()).toBe(60);

      const invalidSeconds: unknown[] = [
        NaN,
        Infinity,
        -Infinity,
        undefined,
        null,
        '1.0',
        {},
        [],
      ];

      for (const sec of invalidSeconds) {
        controller.seekTime(sec as number);
        expect(controller.getCurrentFrame()).toBe(60);
      }

      // Valid negative seconds clamp to 0
      controller.seekTime(-5.0);
      expect(controller.getCurrentFrame()).toBe(0);

      // Valid huge seconds clamp to maxFrame
      controller.seekTime(100000);
      expect(controller.getCurrentFrame()).toBe(179);
    });

    it('fuzzing stress: 2,000 rapid random seeks never produce NaN, Infinity, or out-of-range frames', () => {
      const project = createDefaultProject();
      const controller = new PlaybackController(project);

      const testValues = [
        NaN,
        Infinity,
        -Infinity,
        -100,
        -1,
        -0,
        0,
        0.1,
        0.5,
        1,
        10.4,
        89.9,
        178.5,
        179,
        180,
        500,
        1e6,
        1e15,
        undefined,
        null,
      ];

      for (let i = 0; i < 2000; i++) {
        const val = testValues[Math.floor(Math.random() * testValues.length)];
        controller.seek(val as number);

        const frame = controller.getCurrentFrame();
        const time = controller.getCurrentTime();

        expect(Number.isFinite(frame)).toBe(true);
        expect(Number.isInteger(frame)).toBe(true);
        expect(frame).toBeGreaterThanOrEqual(0);
        expect(frame).toBeLessThanOrEqual(179);
        expect(Number.isFinite(time)).toBe(true);
        expect(time).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('2. totalFrames <= 0 Project Boundary Handling', () => {
    it('handles totalFrames = 0 across all controller operations without NaN or infinite loops', () => {
      const zeroProject: ProjectDefinition = {
        ...createDefaultProject(),
        totalFrames: 0,
      };
      const controller = new PlaybackController(zeroProject);

      expect(controller.getCurrentFrame()).toBe(0);
      expect(controller.getCurrentTime()).toBe(0);
      expect(controller.getDuration()).toBe(0);

      // seek
      controller.seek(10);
      expect(controller.getCurrentFrame()).toBe(0);
      controller.seek(-10);
      expect(controller.getCurrentFrame()).toBe(0);
      controller.seek(NaN);
      expect(controller.getCurrentFrame()).toBe(0);

      // seekTime
      controller.seekTime(5);
      expect(controller.getCurrentFrame()).toBe(0);

      // step
      controller.stepForward(5);
      expect(controller.getCurrentFrame()).toBe(0);
      controller.stepBackward(5);
      expect(controller.getCurrentFrame()).toBe(0);

      // play
      controller.play();
      expect(controller.getIsPlaying()).toBe(false);

      // tick when looping = true
      controller.setLoop(true);
      controller.tick(1.0, true);
      expect(controller.getCurrentFrame()).toBe(0);

      // tick when looping = false
      controller.setLoop(false);
      controller.tick(1.0, true);
      expect(controller.getCurrentFrame()).toBe(0);
    });

    it('handles negative totalFrames gracefully without throwing or locking', () => {
      const negativeProject: ProjectDefinition = {
        ...createDefaultProject(),
        totalFrames: -10,
      };
      const controller = new PlaybackController(negativeProject);

      expect(controller.getCurrentFrame()).toBe(0);
      controller.play();
      expect(controller.getIsPlaying()).toBe(false);

      controller.seek(5);
      expect(controller.getCurrentFrame()).toBe(0);

      controller.tick(1.0, true);
      expect(controller.getCurrentFrame()).toBe(0);
      expect(Number.isNaN(controller.getCurrentFrame())).toBe(false);
    });

    it('transitions cleanly when project totalFrames is mutated via setProject', () => {
      const controller = new PlaybackController(createDefaultProject());
      controller.seek(100);
      expect(controller.getCurrentFrame()).toBe(100);

      // Reduce totalFrames to 50
      controller.setProject({
        ...createDefaultProject(),
        totalFrames: 50,
      });
      expect(controller.getCurrentFrame()).toBe(49);

      // Reduce totalFrames to 0
      controller.setProject({
        ...createDefaultProject(),
        totalFrames: 0,
      });
      expect(controller.getCurrentFrame()).toBe(0);
    });
  });

  describe('3. tick() Paused State & Single "end" Emission Guard', () => {
    it('completely ignores tick() calls while paused unless allowPaused is explicitly true', () => {
      const controller = new PlaybackController(createDefaultProject());
      expect(controller.getIsPlaying()).toBe(false);

      let eventFired = false;
      controller.on('frame', () => { eventFired = true; });

      // None of these should advance frame or fire events
      controller.tick(0.016);
      controller.tick(1.0);
      controller.tick(100.0);
      controller.tick(-1.0);
      controller.tick(NaN);
      controller.tick(Infinity);

      expect(controller.getCurrentFrame()).toBe(0);
      expect(eventFired).toBe(false);
    });

    it('safely handles abnormal deltaSeconds when allowPaused is true', () => {
      const controller = new PlaybackController(createDefaultProject());

      // Negative deltaSeconds does nothing (treated as 0)
      controller.tick(-10.0, true);
      expect(controller.getCurrentFrame()).toBe(0);

      // NaN deltaSeconds does nothing
      controller.tick(NaN, true);
      expect(controller.getCurrentFrame()).toBe(0);

      // Infinity deltaSeconds does nothing
      controller.tick(Infinity, true);
      expect(controller.getCurrentFrame()).toBe(0);

      // Normal delta advances frame
      controller.tick(1.0 / 60.0, true);
      expect(controller.getCurrentFrame()).toBe(1);
    });

    it('emits "end" exactly once on boundary crossing in non-looping mode and pauses playback', () => {
      const project: ProjectDefinition = {
        ...createDefaultProject(),
        totalFrames: 30, // maxFrame = 29
        fps: 30,
      };
      const controller = new PlaybackController(project);
      controller.setLoop(false);

      let endCount = 0;
      let pauseCount = 0;
      controller.on('end', () => endCount++);
      controller.on('pause', () => pauseCount++);

      controller.seek(28);
      controller.play();
      expect(controller.getIsPlaying()).toBe(true);

      // Advance 2 frames (28 -> 29, crossing maxFrame)
      controller.tick(2 / 30.0);

      expect(controller.getCurrentFrame()).toBe(29);
      expect(controller.getIsPlaying()).toBe(false);
      expect(endCount).toBe(1);
      expect(pauseCount).toBe(1);

      // Calling tick 100 times after reaching end must NEVER re-emit 'end'
      for (let i = 0; i < 50; i++) {
        controller.tick(1 / 30.0);
      }
      expect(endCount).toBe(1);

      // Even with allowPaused=true, 'end' must NOT re-emit
      for (let i = 0; i < 50; i++) {
        controller.tick(1 / 30.0, true);
      }
      expect(endCount).toBe(1);
      expect(controller.getCurrentFrame()).toBe(29);
    });

    it('handles 1-frame project (totalFrames = 1, maxFrame = 0) with single "end" emission', () => {
      const oneFrameProject: ProjectDefinition = {
        ...createDefaultProject(),
        totalFrames: 1,
        fps: 30,
      };
      const controller = new PlaybackController(oneFrameProject);
      controller.setLoop(false);

      let endCount = 0;
      controller.on('end', () => endCount++);

      controller.play();
      expect(controller.getIsPlaying()).toBe(true);

      // Tick 1 frame: since totalFrames=1, maxFrame=0, advancing 1 frame crosses boundary
      controller.tick(1 / 30.0);

      expect(controller.getCurrentFrame()).toBe(0);
      expect(controller.getIsPlaying()).toBe(false);
      expect(endCount).toBe(1);

      // Additional ticks do not re-emit
      controller.tick(1 / 30.0);
      controller.tick(1 / 30.0, true);
      expect(endCount).toBe(1);
    });
  });

  describe('4. drawStar & drawPolygon Boundary & Extreme Points Guard', () => {
    function createMockCanvas() {
      const moveToCalls: [number, number][] = [];
      const lineToCalls: [number, number][] = [];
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
        setLineDash: vi.fn(),
        globalAlpha: 1.0,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        miterLimit: 10,
        lineDashOffset: 0,
      } as unknown as CanvasRenderingContext2D;

      return { mockCtx, moveToCalls, lineToCalls };
    }

    it('drawStar clamps degenerate point values to 3 without NaN coordinates or crashes', () => {
      const { mockCtx, moveToCalls, lineToCalls } = createMockCanvas();
      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
      const style = createDefaultStyle();

      const degenerateCases = [
        0,
        1,
        2,
        -1,
        -100,
        -1e6,
        NaN,
        Infinity,
        -Infinity,
        0.5,
        1.9,
        2.99,
        undefined as unknown as number,
        null as unknown as number,
      ];

      for (const pts of degenerateCases) {
        moveToCalls.length = 0;
        lineToCalls.length = 0;

        expect(() => {
          renderer.drawStar(200, 200, pts, 50, 25, style);
        }).not.toThrow();

        // Clamped to 3 points -> 6 vertices (1 moveTo + 5 lineTo)
        expect(moveToCalls.length).toBe(1);
        expect(lineToCalls.length).toBe(5);

        for (const [x, y] of [...moveToCalls, ...lineToCalls]) {
          expect(Number.isFinite(x)).toBe(true);
          expect(Number.isNaN(x)).toBe(false);
          expect(Number.isFinite(y)).toBe(true);
          expect(Number.isNaN(y)).toBe(false);
        }
      }
    });

    it('drawPolygon clamps degenerate sides to 3 without NaN coordinates or crashes', () => {
      const { mockCtx, moveToCalls, lineToCalls } = createMockCanvas();
      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
      const style = createDefaultStyle();

      const degenerateCases = [
        0,
        1,
        2,
        -1,
        -100,
        -1e6,
        NaN,
        Infinity,
        -Infinity,
        0.5,
        1.9,
        2.99,
        undefined as unknown as number,
        null as unknown as number,
      ];

      for (const sides of degenerateCases) {
        moveToCalls.length = 0;
        lineToCalls.length = 0;

        expect(() => {
          renderer.drawPolygon(200, 200, sides, 50, style);
        }).not.toThrow();

        // Clamped to 3 sides -> 1 moveTo + 2 lineTo
        expect(moveToCalls.length).toBe(1);
        expect(lineToCalls.length).toBe(2);

        for (const [x, y] of [...moveToCalls, ...lineToCalls]) {
          expect(Number.isFinite(x)).toBe(true);
          expect(Number.isNaN(x)).toBe(false);
          expect(Number.isFinite(y)).toBe(true);
          expect(Number.isNaN(y)).toBe(false);
        }
      }
    });

    it('drawStar and drawPolygon execute normally for large point counts (e.g. 500, 1000)', () => {
      const { mockCtx, moveToCalls, lineToCalls } = createMockCanvas();
      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
      const style = createDefaultStyle();

      // Test 500 points
      moveToCalls.length = 0;
      lineToCalls.length = 0;
      renderer.drawStar(200, 200, 500, 100, 50, style);
      expect(moveToCalls.length).toBe(1);
      expect(lineToCalls.length).toBe(999);

      // Test 1000 sides polygon
      moveToCalls.length = 0;
      lineToCalls.length = 0;
      renderer.drawPolygon(200, 200, 1000, 100, style);
      expect(moveToCalls.length).toBe(1);
      expect(lineToCalls.length).toBe(999);
    });
  });
});
