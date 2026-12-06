/**
 * Alight Motion Replica - Session 1 Comprehensive E2E Test Suite
 *
 * Opaque-box requirement-driven verification covering Tiers 1-4:
 * - Tier 1: Feature Coverage (Data models, vector shapes, Mat3, bezier easing, playback)
 * - Tier 2: Boundary & Corner Cases (Zero time, 1-frame project, singular matrices, extreme handles)
 * - Tier 3: Cross-Feature Combinations (Animated transform + overshoot easing + star shape + CanvasSpy)
 * - Tier 4: Real-World Application Scenarios (Pulsing intro badge, scrub reversibility, full composition)
 *
 * Runs in pure Node.js mode via Vitest with zero native C++ / node-gyp dependencies.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  vec2,
  Mat3,
  CubicBezierSolver,
  ProjectDefinition,
  LayerDefinition,
  TransformDefinition,
  StyleDefinition,
  createDefaultProject,
  createDefaultTransform,
  createDefaultStyle,
  createAnimatedProperty,
  EASING_PRESETS,
  EASE_BOUNCE,
  EASE_IN_OUT,
  EASE_OUT,
  interpolateProperty,
  evaluateTransform,
  interpolateColor,
  CanvasSpy,
  Canvas2DRenderer,
  PlaybackController,
} from '../src/index';

// ============================================================================
// TIER 1: FEATURE COVERAGE (Core Deliverables)
// ============================================================================

describe('Tier 1: Feature Coverage (Session 1 Deliverables)', () => {
  let spy: CanvasSpy;

  beforeEach(() => {
    spy = new CanvasSpy();
  });

  it('Tier 1.1: Project composition data model and parametric specifications', () => {
    // R1/R2: Pure data-model verification of Alight Motion composition settings
    const project: ProjectDefinition = {
      id: 'proj-t1-custom',
      title: 'Neon Motion Graphic',
      width: 1920,
      height: 1080,
      fps: 30,
      totalFrames: 150,
      backgroundColor: '#0a0b10',
      layers: [
        {
          id: 'l-badge',
          name: 'Central Star Badge',
          type: 'shape',
          startFrame: 0,
          endFrame: 150,
          visible: true,
          locked: false,
          transform: createDefaultTransform({ position: vec2(960, 540) }),
          shape: {
            type: 'star',
            points: 6,
            outerRadius: 120,
            innerRadius: 55,
          },
          style: createDefaultStyle({ fill: '#ffaa00', stroke: '#ffffff', strokeWidth: 4 }),
        },
      ],
    };

    expect(project.width).toBe(1920);
    expect(project.height).toBe(1080);
    expect(project.fps).toBe(30);
    expect(project.totalFrames).toBe(150);
    expect(project.layers).toHaveLength(1);
    expect(project.layers[0].shape?.type).toBe('star');
    expect(project.layers[0].visible).toBe(true);
  });

  it('Tier 1.2: Parametric vector shapes rasterization via CanvasSpy (rect, circle, star, polygon, ellipse)', () => {
    const style: StyleDefinition = {
      fill: '#00f0ff',
      stroke: '#ffffff',
      strokeWidth: 3,
      lineCap: 'round',
      lineJoin: 'round',
    };

    // 1. Rectangle with corner radius
    spy.drawRectangle(100, 100, 200, 150, style, 16);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    const rectCall = spy.getLastCall('drawRectangle');
    expect(rectCall?.args.w).toBe(200);
    expect(rectCall?.args.h).toBe(150);
    expect(rectCall?.args.cornerRadius).toBe(16);
    expect(rectCall?.args.style.fill).toBe('#00f0ff');

    // 2. Circle
    spy.drawCircle(300, 300, 75, style);
    expect(spy.countCalls('drawCircle')).toBe(1);
    expect(spy.getLastCall('drawCircle')?.args.r).toBe(75);

    // 3. Ellipse
    spy.drawEllipse(500, 300, 100, 50, style);
    expect(spy.countCalls('drawEllipse')).toBe(1);
    expect(spy.getLastCall('drawEllipse')?.args.rx).toBe(100);
    expect(spy.getLastCall('drawEllipse')?.args.ry).toBe(50);

    // 4. Star
    spy.drawStar(600, 600, 5, 90, 40, style);
    expect(spy.countCalls('drawStar')).toBe(1);
    expect(spy.getLastCall('drawStar')?.args.points).toBe(5);
    expect(spy.getLastCall('drawStar')?.args.outerR).toBe(90);
    expect(spy.getLastCall('drawStar')?.args.innerR).toBe(40);

    // 5. Regular Polygon
    spy.drawPolygon(800, 600, 8, 70, style);
    expect(spy.countCalls('drawPolygon')).toBe(1);
    expect(spy.getLastCall('drawPolygon')?.args.points).toBe(8);
    expect(spy.getLastCall('drawPolygon')?.args.radius).toBe(70);
  });

  it('Tier 1.3: 2D Affine Transformation Matrix (Mat3) composition and point projection', () => {
    // Alight Motion transformation pipeline:
    // M = T(position) * R(rotation) * S(scale) * T(-pivot)
    const position = vec2(400, 300);
    const rotationRad = Math.PI / 4; // 45 degrees
    const scale = vec2(2, 2);
    const pivot = vec2(50, 50);

    const matrix = Mat3.compose(position, rotationRad, scale, pivot);

    // Core invariant: The pivot point itself MUST land precisely at target position
    const projectedPivot = matrix.transformPoint(pivot);
    expect(projectedPivot.x).toBeCloseTo(position.x, 5);
    expect(projectedPivot.y).toBeCloseTo(position.y, 5);

    // Test matrix elements direct extraction
    expect(matrix.a).toBeCloseTo(2 * Math.cos(Math.PI / 4), 5);
    expect(matrix.b).toBeCloseTo(2 * Math.sin(Math.PI / 4), 5);
    expect(matrix.c).toBeCloseTo(-2 * Math.sin(Math.PI / 4), 5);
    expect(matrix.d).toBeCloseTo(2 * Math.cos(Math.PI / 4), 5);
  });

  it('Tier 1.4: Keyframe easing evaluation with standard curve presets', () => {
    // Linear
    const linearProp = createAnimatedProperty(0, [
      { frame: 0, value: 0 },
      { frame: 100, value: 500, easing: { type: 'linear' } },
    ]);
    expect(interpolateProperty(linearProp, 50)).toBe(250);

    // Ease In (slow start, acceleration at end)
    const easeInProp = createAnimatedProperty(0, [
      { frame: 0, value: 0 },
      { frame: 100, value: 100, easing: EASING_PRESETS.easeIn },
    ]);
    expect(interpolateProperty(easeInProp, 25)).toBeLessThan(25);

    // Ease Out (fast start, deceleration at end)
    const easeOutProp = createAnimatedProperty(0, [
      { frame: 0, value: 0 },
      { frame: 100, value: 100, easing: EASING_PRESETS.easeOut },
    ]);
    expect(interpolateProperty(easeOutProp, 25)).toBeGreaterThan(25);

    // Ease In Out (symmetric inflection)
    const easeInOutProp = createAnimatedProperty(0, [
      { frame: 0, value: 0 },
      { frame: 100, value: 100, easing: EASING_PRESETS.easeInOut },
    ]);
    expect(interpolateProperty(easeInOutProp, 50)).toBeCloseTo(50, 1);
  });

  it('Tier 1.5: Frame-accurate Timeline PlaybackController transport controls and stepping', () => {
    const project = createDefaultProject(); // 180 frames, 60 fps
    const controller = new PlaybackController(project);

    // Initial state
    expect(controller.getCurrentFrame()).toBe(0);
    expect(controller.getCurrentTime()).toBe(0);
    expect(controller.getIsPlaying()).toBe(false);
    expect(controller.getTotalFrames()).toBe(180);

    // Events listening
    const playSpy = vi.fn();
    const pauseSpy = vi.fn();
    const frameSpy = vi.fn();
    controller.on('play', playSpy);
    controller.on('pause', pauseSpy);
    controller.on('frame', frameSpy);

    // Play & Pause
    controller.play();
    expect(controller.getIsPlaying()).toBe(true);
    expect(playSpy).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(controller.getIsPlaying()).toBe(false);
    expect(pauseSpy).toHaveBeenCalledTimes(1);

    // Frame stepping
    controller.stepForward(10);
    expect(controller.getCurrentFrame()).toBe(10);
    expect(controller.getCurrentTime()).toBeCloseTo(10 / 60, 5);

    controller.stepBackward(3);
    expect(controller.getCurrentFrame()).toBe(7);
  });

  it('Tier 1.6: Canvas2DRenderer with headless mock context executes drawing commands', () => {
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      setTransform: vi.fn(),
      transform: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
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
    const project = createDefaultProject();

    renderer.renderProjectAtFrame(project, 0);

    expect(mockCtx.save).toHaveBeenCalled();
    expect(mockCtx.restore).toHaveBeenCalled();
    expect(mockCtx.setTransform).toHaveBeenCalled();
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 800, 600);
  });
});

// ============================================================================
// TIER 2: BOUNDARY & CORNER CASES
// ============================================================================

describe('Tier 2: Boundary & Corner Cases', () => {
  it('Tier 2.1: Keyframes at zero time, negative frames, and boundary holding', () => {
    const prop = createAnimatedProperty(50, [
      { frame: 0, value: 100 },
      { frame: 60, value: 500, easing: { type: 'linear' } },
    ]);

    // Exactly at frame 0
    expect(interpolateProperty(prop, 0)).toBe(100);

    // Negative frame indices must hold the first keyframe value
    expect(interpolateProperty(prop, -1)).toBe(100);
    expect(interpolateProperty(prop, -100)).toBe(100);

    // Frames beyond the last keyframe must hold the last keyframe value
    expect(interpolateProperty(prop, 60)).toBe(500);
    expect(interpolateProperty(prop, 61)).toBe(500);
    expect(interpolateProperty(prop, 9999)).toBe(500);
  });

  it('Tier 2.2: Single-frame projects and edge-case timeline bounds', () => {
    const singleFrameProject: ProjectDefinition = {
      id: 'proj-single-frame',
      title: 'Still Poster',
      width: 1080,
      height: 1080,
      fps: 30,
      totalFrames: 1, // Only 1 frame
      backgroundColor: '#000000',
      layers: [],
    };

    const controller = new PlaybackController(singleFrameProject);
    expect(controller.getTotalFrames()).toBe(1);
    expect(controller.getDuration()).toBeCloseTo(1 / 30, 5);

    // Seeking frame 0 is valid
    controller.seek(0);
    expect(controller.getCurrentFrame()).toBe(0);

    // Seeking frame 1 or above must clamp to 0 (max frame = totalFrames - 1)
    controller.seek(1);
    expect(controller.getCurrentFrame()).toBe(0);

    controller.seek(100);
    expect(controller.getCurrentFrame()).toBe(0);

    // Stepping forward or backward stays safely at 0
    controller.stepForward(1);
    expect(controller.getCurrentFrame()).toBe(0);
    controller.stepBackward(1);
    expect(controller.getCurrentFrame()).toBe(0);
  });

  it('Tier 2.3: Zero frame delta between keyframes and single-keyframe properties', () => {
    // Property with zero keyframes returns baseline value
    const emptyProp = createAnimatedProperty(42);
    expect(interpolateProperty(emptyProp, 10)).toBe(42);

    // Property with single keyframe returns that keyframe value everywhere
    const singleKeyframeProp = createAnimatedProperty(10, [{ frame: 25, value: 99 }]);
    expect(interpolateProperty(singleKeyframeProp, 0)).toBe(99);
    expect(interpolateProperty(singleKeyframeProp, 25)).toBe(99);
    expect(interpolateProperty(singleKeyframeProp, 100)).toBe(99);

    // Two keyframes on the EXACT same frame index (zero frame delta)
    const coincidentProp = createAnimatedProperty(0, [
      { frame: 30, value: 100 },
      { frame: 30, value: 200 },
    ]);
    // Before or at boundary frame 30, holds initial keyframe value
    const evaluatedAt30 = interpolateProperty(coincidentProp, 30);
    expect(evaluatedAt30).toBe(100);
    expect(Number.isNaN(evaluatedAt30)).toBe(false);

    // After boundary frame 30, holds destination keyframe value
    const evaluatedAfter = interpolateProperty(coincidentProp, 31);
    expect(evaluatedAfter).toBe(200);
    expect(Number.isNaN(evaluatedAfter)).toBe(false);
  });

  it('Tier 2.4: Extreme scale factors, rotation angles, and singular matrix inversion', () => {
    // 1. Zero scale (dimension collapse)
    const zeroScaleMat = Mat3.compose(vec2(100, 100), 0, vec2(0, 0), vec2(0, 0));
    expect(zeroScaleMat.transformPoint(vec2(50, 50))).toEqual({ x: 100, y: 100 });
    // Inversion of zero-scale matrix must return null (singular matrix)
    expect(zeroScaleMat.invert()).toBeNull();

    // 2. Negative scale (reflection/mirroring)
    const mirrorMat = Mat3.compose(vec2(0, 0), 0, vec2(-1, 1), vec2(0, 0));
    const mirroredPoint = mirrorMat.transformPoint(vec2(75, 40));
    expect(mirroredPoint.x).toBeCloseTo(-75, 5);
    expect(mirroredPoint.y).toBeCloseTo(40, 5);

    // 3. Extreme scale (10,000x)
    const hugeScaleMat = Mat3.compose(vec2(0, 0), 0, vec2(1e4, 1e4), vec2(0, 0));
    const hugePoint = hugeScaleMat.transformPoint(vec2(1, 1));
    expect(hugePoint.x).toBeCloseTo(10000, 3);
    expect(hugePoint.y).toBeCloseTo(10000, 3);

    // 4. Multiple revolutions (10 full rotations = 20 * PI)
    const multiTurnMat = Mat3.compose(vec2(200, 200), Math.PI * 20, vec2(1, 1), vec2(200, 200));
    const pointAfterRevolutions = multiTurnMat.transformPoint(vec2(250, 200));
    expect(pointAfterRevolutions.x).toBeCloseTo(250, 4);
    expect(pointAfterRevolutions.y).toBeCloseTo(200, 4);

    // 5. Inversion of non-singular matrix satisfies M * M^-1 = I
    const validMat = Mat3.compose(vec2(345, 678), 1.23, vec2(1.5, 2.5), vec2(40, 50));
    const inv = validMat.invert();
    expect(inv).not.toBeNull();
    if (inv) {
      const identity = validMat.multiply(inv);
      expect(identity.equals(Mat3.identity(), 1e-4)).toBe(true);
    }
  });

  it('Tier 2.5: Zero-derivative cubic bezier handles and extreme control point clamping', () => {
    // 1. Control points outside [0, 1] for X must clamp to [0, 0.95] and [0.05, 1.0]
    const clampedSolver = new CubicBezierSolver(-1.5, 0.2, 2.5, 0.8);
    expect(clampedSolver.x1).toBe(0.0);
    expect(clampedSolver.x2).toBe(1.0);

    const upperClamped = new CubicBezierSolver(0.99, 0.2, 0.01, 0.8);
    expect(upperClamped.x1).toBe(0.95);
    expect(upperClamped.x2).toBe(0.05);

    // 2. Normalized progress boundaries
    expect(clampedSolver.solve(0.0)).toBe(0.0);
    expect(clampedSolver.solve(1.0)).toBe(1.0);
    expect(clampedSolver.solve(-0.5)).toBe(0.0);
    expect(clampedSolver.solve(1.5)).toBe(1.0);

    // 3. Steep S-curve with near-zero derivative inflection in the center
    const steepSolver = new CubicBezierSolver(0.95, 0.0, 0.05, 1.0);
    const midVal = steepSolver.solve(0.5);
    expect(Number.isFinite(midVal)).toBe(true);
    expect(Number.isNaN(midVal)).toBe(false);
    expect(midVal).toBeGreaterThan(0.0);
    expect(midVal).toBeLessThan(1.0);
  });

  it('Tier 2.6: Timeline out-of-bounds seeking and scrubbing clamping', () => {
    const project = createDefaultProject(); // 180 frames (0 to 179)
    const controller = new PlaybackController(project);

    // Negative frame seek clamps to 0
    controller.seek(-500);
    expect(controller.getCurrentFrame()).toBe(0);

    // Far future frame seek clamps to totalFrames - 1 (179)
    controller.seek(999999);
    expect(controller.getCurrentFrame()).toBe(179);

    // Negative time seek clamps to frame 0
    controller.seekTime(-10.5);
    expect(controller.getCurrentFrame()).toBe(0);

    // Future time seek clamps to frame 179
    controller.seekTime(50.0);
    expect(controller.getCurrentFrame()).toBe(179);

    // Non-looping controller emits 'end' event when ticked past timeline end
    controller.setLoop(false);
    const endSpy = vi.fn();
    controller.on('end', endSpy);
    controller.seek(178);
    controller.play();

    controller.tick(5 / 60.0); // Advance 5 frames past 179
    expect(controller.getCurrentFrame()).toBe(179);
    expect(controller.getIsPlaying()).toBe(false);
    expect(endSpy).toHaveBeenCalledTimes(1);
  });

  it('Tier 2.7: Opacity clamping at boundaries [0, 1]', () => {
    // Opacity with overshoot values < 0 or > 1 must clamp safely
    const transform: TransformDefinition = {
      position: createAnimatedProperty(vec2(0, 0)),
      scale: createAnimatedProperty(vec2(1, 1)),
      rotation: createAnimatedProperty(0),
      pivot: createAnimatedProperty(vec2(0, 0)),
      opacity: createAnimatedProperty(1.0, [
        { frame: 0, value: -0.5 },
        { frame: 50, value: 1.8 },
      ]),
    };

    const resolved0 = evaluateTransform(transform, 0);
    expect(resolved0.opacity).toBe(0.0); // Clamped from -0.5

    const resolved50 = evaluateTransform(transform, 50);
    expect(resolved50.opacity).toBe(1.0); // Clamped from 1.8
  });
});

// ============================================================================
// TIER 3: CROSS-FEATURE COMBINATIONS
// ============================================================================

describe('Tier 3: Cross-Feature Combinations', () => {
  let spy: CanvasSpy;

  beforeEach(() => {
    spy = new CanvasSpy();
  });

  it('Tier 3.1: Animated transform with keyframe cubic bezier easing on multi-point star shape across timeline', () => {
    // Create an 8-pointed cyber star layer with concurrent position, scale bounce, and rotation
    const starLayer: LayerDefinition = {
      id: 'l-star-multi',
      name: 'Pulsing OctaStar',
      type: 'shape',
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: {
        position: {
          value: vec2(200, 200),
          keyframes: [
            { frame: 0, value: vec2(200, 200) },
            { frame: 60, value: vec2(800, 600), easing: EASING_PRESETS.easeInOut },
          ],
        },
        scale: {
          value: vec2(1, 1),
          keyframes: [
            { frame: 0, value: vec2(0.5, 0.5) },
            { frame: 60, value: vec2(1.5, 1.5), easing: EASING_PRESETS.bounce }, // Overshoot curve
          ],
        },
        rotation: {
          value: 0,
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 60, value: Math.PI * 2, easing: { type: 'linear' } },
          ],
        },
        pivot: { value: vec2(0, 0) },
        opacity: {
          value: 1.0,
          keyframes: [
            { frame: 0, value: 0.2 },
            { frame: 30, value: 1.0, easing: EASING_PRESETS.easeOut },
          ],
        },
      },
      shape: {
        type: 'star',
        points: 8,
        outerRadius: 100,
        innerRadius: 45,
      },
      style: createDefaultStyle({ fill: '#ff0077', stroke: '#00ffff', strokeWidth: 3 }),
    };

    // 1. Evaluate and render at Frame 0
    spy.reset();
    spy.renderLayer(starLayer, 0);
    expect(spy.countCalls('drawStar')).toBe(1);
    const call0 = spy.getLastCall('drawStar');
    expect(call0?.args.points).toBe(8);
    expect(call0?.args.outerR).toBe(100);
    expect(call0?.matrix.e).toBe(200); // X position
    expect(call0?.matrix.f).toBe(200); // Y position
    expect(call0?.matrix.a).toBeCloseTo(0.5, 4); // scale X
    expect(call0?.opacity).toBeCloseTo(0.2, 4);

    // 2. Evaluate at Frame 45 (mid-bounce overshoot zone)
    spy.reset();
    spy.renderLayer(starLayer, 45);
    const call45 = spy.getLastCall('drawStar');
    expect(call45).toBeDefined();
    // In bounce easing, scale must overshoot the target scale 1.5
    // Initial: 0.5, Target: 1.5. Progress > 1.0 implies scale > 1.5
    const resolved45 = evaluateTransform(starLayer.transform, 45);
    expect(resolved45.scale.x).toBeGreaterThan(1.5);
    expect(resolved45.scale.y).toBeGreaterThan(1.5);

    // 3. Evaluate at Frame 60 (settled at target)
    spy.reset();
    spy.renderLayer(starLayer, 60);
    const call60 = spy.getLastCall('drawStar');
    expect(call60?.matrix.e).toBeCloseTo(800, 3);
    expect(call60?.matrix.f).toBeCloseTo(600, 3);
    expect(call60?.opacity).toBe(1.0);
  });

  it('Tier 3.2: Multi-layer stacking order and timeline visibility window orchestration', () => {
    // Composition with 3 overlapping layers active at different timeline windows:
    // Layer 1 (Background): frames 0 to 100
    // Layer 2 (Midground): frames 20 to 80
    // Layer 3 (Foreground): frames 50 to 100
    const project: ProjectDefinition = {
      id: 'proj-stacking',
      title: 'Z-Index & Timeline Window Test',
      width: 1080,
      height: 1080,
      fps: 60,
      totalFrames: 120,
      backgroundColor: '#111218',
      layers: [
        {
          id: 'l-bg',
          name: 'Backdrop Rect',
          type: 'shape',
          startFrame: 0,
          endFrame: 100,
          visible: true,
          transform: createDefaultTransform(),
          shape: { type: 'rectangle', width: 400, height: 300 },
          style: createDefaultStyle({ fill: '#333333' }),
        },
        {
          id: 'l-mid',
          name: 'Midground Circle',
          type: 'shape',
          startFrame: 20,
          endFrame: 80,
          visible: true,
          transform: createDefaultTransform(),
          shape: { type: 'circle', radius: 80 },
          style: createDefaultStyle({ fill: '#00ff88' }),
        },
        {
          id: 'l-fg',
          name: 'Foreground Star',
          type: 'shape',
          startFrame: 50,
          endFrame: 100,
          visible: true,
          transform: createDefaultTransform(),
          shape: { type: 'star', points: 5, outerRadius: 60, innerRadius: 25 },
          style: createDefaultStyle({ fill: '#ffaa00' }),
        },
      ],
    };

    // Frame 10: Only Layer 1 (Backdrop Rect) is active
    spy.reset();
    spy.renderProjectAtFrame(project, 10);
    expect(spy.countCalls('clear')).toBe(1);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    expect(spy.countCalls('drawCircle')).toBe(0);
    expect(spy.countCalls('drawStar')).toBe(0);

    // Frame 40: Layer 1 and Layer 2 are active, Layer 3 is inactive
    spy.reset();
    spy.renderProjectAtFrame(project, 40);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    expect(spy.countCalls('drawCircle')).toBe(1);
    expect(spy.countCalls('drawStar')).toBe(0);
    // Verify drawing order: rect must be drawn before circle
    const rectIndex = spy.calls.findIndex((c) => c.method === 'drawRectangle');
    const circleIndex = spy.calls.findIndex((c) => c.method === 'drawCircle');
    expect(rectIndex).toBeLessThan(circleIndex);

    // Frame 60: All 3 layers are active in strict bottom-to-top order
    spy.reset();
    spy.renderProjectAtFrame(project, 60);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    expect(spy.countCalls('drawCircle')).toBe(1);
    expect(spy.countCalls('drawStar')).toBe(1);
    const starIndex = spy.calls.findIndex((c) => c.method === 'drawStar');
    expect(circleIndex).toBeLessThan(starIndex);

    // Frame 90: Layer 1 and Layer 3 are active, Layer 2 is expired
    spy.reset();
    spy.renderProjectAtFrame(project, 90);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    expect(spy.countCalls('drawCircle')).toBe(0);
    expect(spy.countCalls('drawStar')).toBe(1);
  });

  it('Tier 3.3: PlaybackController event loop synchronizing CanvasSpy rasterization', () => {
    const project = createDefaultProject();
    const controller = new PlaybackController(project);

    // Bind controller 'frame' event directly to CanvasSpy renderer
    controller.on('frame', ({ frame }) => {
      spy.reset();
      spy.renderProjectAtFrame(project, frame);
    });

    // Step through 5 frames
    for (let f = 1; f <= 5; f++) {
      controller.stepForward(1);
      expect(controller.getCurrentFrame()).toBe(f);
      // Verify spy was cleared and rendered for each frame step
      expect(spy.countCalls('clear')).toBe(1);
      expect(spy.countCalls('drawStar')).toBe(1);
      expect(spy.countCalls('drawCircle')).toBe(1);
      expect(spy.countCalls('drawRectangle')).toBe(1);
    }
  });

  it('Tier 3.4: Dynamic hex & RGBA color interpolation during animated transformations', () => {
    // Linear color blend from cyan (#00f0ff) to magenta (#ff00ff)
    const c1 = '#00f0ff';
    const c2 = '#ff00ff';

    const midHex = interpolateColor(c1, c2, 0.5);
    expect(midHex).toBe('#8078ff'); // 0x00 + 0x80 = 0x80, 0xf0 + (0x00 - 0xf0)*0.5 = 0x78, 0xff

    // RGBA with alpha channel transition
    const rgbaA = 'rgba(0, 0, 0, 0.2)';
    const rgbaB = 'rgba(200, 100, 50, 0.8)';
    const midRgba = interpolateColor(rgbaA, rgbaB, 0.5);
    expect(midRgba).toContain('rgba(100, 50, 25, 0.5)');
  });
});

// ============================================================================
// TIER 4: REAL-WORLD APPLICATION SCENARIOS
// ============================================================================

describe('Tier 4: Real-World Application Scenarios', () => {
  let spy: CanvasSpy;

  beforeEach(() => {
    spy = new CanvasSpy();
  });

  it('Tier 4.1: "Pulsing Intro Badge" complex motion graphic sequence', () => {
    /**
     * Realistic Alight Motion Motion Graphic Sequence:
     * - Duration: 60 frames (1 second at 60 FPS)
     * - Central Badge: 6-pointed Star Layer with gold fill and stroke
     * - Pop-in Scale: Bounce easing with overshoot y > 1.0 peaking around frame 25
     * - Rotation: Smooth 180-degree spin using easeInOut
     * - Position: Drops from top off-screen (540, -100) to center (540, 540) with bounce
     * - Opacity: Ramps from 0 to 1 over first 15 frames
     */
    const introBadgeProject: ProjectDefinition = {
      id: 'proj-intro-badge',
      title: 'Alight Motion Pulsing Intro Badge',
      width: 1080,
      height: 1080,
      fps: 60,
      totalFrames: 60,
      backgroundColor: '#0c0d14',
      layers: [
        {
          id: 'l-badge-star',
          name: 'Hero Intro Star',
          type: 'shape',
          startFrame: 0,
          endFrame: 60,
          visible: true,
          transform: {
            position: {
              value: vec2(540, 540),
              keyframes: [
                { frame: 0, value: vec2(540, -100) },
                { frame: 35, value: vec2(540, 540), easing: EASE_BOUNCE },
              ],
            },
            scale: {
              value: vec2(1, 1),
              keyframes: [
                { frame: 0, value: vec2(0.1, 0.1) },
                { frame: 35, value: vec2(1.0, 1.0), easing: EASE_BOUNCE },
              ],
            },
            rotation: {
              value: 0,
              keyframes: [
                { frame: 0, value: 0 },
                { frame: 40, value: Math.PI, easing: EASE_IN_OUT },
              ],
            },
            pivot: { value: vec2(0, 0) },
            opacity: {
              value: 1.0,
              keyframes: [
                { frame: 0, value: 0.0 },
                { frame: 15, value: 1.0, easing: EASE_OUT },
              ],
            },
          },
          shape: {
            type: 'star',
            points: 6,
            outerRadius: 110,
            innerRadius: 50,
          },
          style: {
            fill: '#ffb703',
            stroke: '#ffffff',
            strokeWidth: 4,
          },
        },
      ],
    };

    // Frame 0: Off-screen, scale 0.1, opacity 0.0 -> layer should NOT render visible pixels
    spy.reset();
    spy.renderProjectAtFrame(introBadgeProject, 0);
    expect(spy.countCalls('clear')).toBe(1);
    expect(spy.countCalls('drawStar')).toBe(0); // Opacity is 0.0, layer skipped

    // Frame 15: Opacity reaches 1.0, star is now rendered
    spy.reset();
    spy.renderProjectAtFrame(introBadgeProject, 15);
    expect(spy.countCalls('drawStar')).toBe(1);
    const starCall15 = spy.getLastCall('drawStar');
    expect(starCall15?.opacity).toBeCloseTo(1.0, 4);
    expect(starCall15?.matrix.f).toBeGreaterThan(-100); // Has moved downward

    // Frame 25: Overshoot Peak
    // Scale must overshoot 1.0 (pop-in bounce dynamic)
    const transformAt25 = evaluateTransform(introBadgeProject.layers[0].transform, 25);
    expect(transformAt25.scale.x).toBeGreaterThan(1.0);
    expect(transformAt25.scale.y).toBeGreaterThan(1.0);
    // Y position must overshoot center 540
    expect(transformAt25.position.y).toBeGreaterThan(540);

    // Frame 60: Completely settled at screen center with exact final pose
    spy.reset();
    spy.renderProjectAtFrame(introBadgeProject, 60);
    const starCall60 = spy.getLastCall('drawStar');
    expect(starCall60).toBeDefined();
    expect(starCall60?.matrix.e).toBeCloseTo(540, 4);
    expect(starCall60?.matrix.f).toBeCloseTo(540, 4);
    expect(starCall60?.opacity).toBe(1.0);
  });

  it('Tier 4.2: Timeline scrubbing, reverse stepping, and deterministic state re-entry', () => {
    // Alight Motion users scrub back and forth constantly across keyframe curves.
    // The engine must be 100% deterministic: rendering frame X must be bitwise-identical
    // regardless of navigation history.
    const project = createDefaultProject();
    const controller = new PlaybackController(project);

    // Sample frame 45 on first visit
    controller.seek(45);
    spy.reset();
    spy.renderProjectAtFrame(project, controller.getCurrentFrame());
    const starMatrixVisit1 = spy.getLastCall('drawStar')?.matrix.clone();

    // Perform erratic user scrubbing sequence
    controller.seek(120);
    controller.stepBackward(30); // 90
    controller.seek(10);
    controller.stepForward(50);  // 60
    controller.seek(179);
    controller.seek(0);

    // Re-seek to frame 45
    controller.seek(45);
    spy.reset();
    spy.renderProjectAtFrame(project, controller.getCurrentFrame());
    const starMatrixVisit2 = spy.getLastCall('drawStar')?.matrix.clone();

    // Assert exact bitwise matrix parity
    expect(starMatrixVisit1).toBeDefined();
    expect(starMatrixVisit2).toBeDefined();
    if (starMatrixVisit1 && starMatrixVisit2) {
      expect(starMatrixVisit1.equals(starMatrixVisit2, 1e-9)).toBe(true);
    }
  });

  it('Tier 4.3: Full default project multi-layer simulation across 60-frame timeline sample', () => {
    // Verify that every frame across the default project executes cleanly without
    // any NaN matrix elements, invalid opacity, or broken save/restore balance.
    const project = createDefaultProject();

    for (let frame = 0; frame <= 180; frame += 30) {
      spy.reset();
      spy.renderProjectAtFrame(project, frame);

      // Verify clear call
      expect(spy.countCalls('clear')).toBe(1);

      // All 3 default shapes must be drawn
      expect(spy.countCalls('drawStar')).toBe(1);
      expect(spy.countCalls('drawCircle')).toBe(1);
      expect(spy.countCalls('drawRectangle')).toBe(1);

      // Verify all matrix elements are finite numbers
      for (const call of spy.calls) {
        for (const elem of call.matrix.elements) {
          expect(Number.isFinite(elem)).toBe(true);
          expect(Number.isNaN(elem)).toBe(false);
        }
        expect(call.opacity).toBeGreaterThanOrEqual(0.0);
        expect(call.opacity).toBeLessThanOrEqual(1.0);
      }
    }
  });
});
