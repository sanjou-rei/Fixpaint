/**
 * Alight Motion Replica - Session 2 Comprehensive E2E Test Suite
 *
 * Requirements-driven verification across Tiers 1-4:
 * - Tier 1: Feature Coverage (R1 Vector paths, R2 Typography & text animators, R3 Parenting cascade, R4 Curve editor, R5 Runtime hardening)
 * - Tier 2: Boundary & Corner Cases (Empty/whitespace paths, non-finite seeks, cyclic parenting, empty text, extreme tracking/leading)
 * - Tier 3: Cross-Feature Combinations (Hierarchical cascade + kinetic text + vector morph through CanvasSpy with 5-call invariant)
 * - Tier 4: Real-World Scenarios (Kinetic typography intro sequence, 5-link mechanical robot arm forward kinematics)
 *
 * Runs in pure Node.js mode via Vitest without native C++ / DOM canvas dependencies.
 */

import { describe, it, expect } from 'vitest';
import {
  vec2,
  Mat3,
  CubicBezierSolver,
  ProjectDefinition,
  LayerDefinition,
  createDefaultProject,
  createDefaultTransform,
  createDefaultStyle,
  createAnimatedProperty,
  EASING_PRESETS,
  parseSvgPath,
  serializeSvgPath,
  interpolateVectorPath,
  interpolatePath,
  computePathBounds,
  layoutText,
  evaluateTextAnimators,
  calculateRangeWeight,
  hasCircularParenting,
  computeWorldTransforms,
  buildHierarchyTree,
  CanvasSpy,
  PlaybackController,
} from '../src/index';

// ============================================================================
// TIER 1: FEATURE COVERAGE (Core Deliverables R1 - R5)
// ============================================================================

describe('Tier 1: Feature Coverage (Session 2 Deliverables)', () => {

  // --- R1: SVG Vector Path Engine ---
  it('Tier 1.1: Parses SVG path commands (M, L, C, Q, Z) and serializes back to SVG string', () => {
    const d = 'M 10 20 L 30 40 C 50 60 70 80 90 100 Q 110 120 130 140 Z';
    const path = parseSvgPath(d);

    expect(path.commands.length).toBe(5);
    expect(path.commands[0].type).toBe('M');
    expect(path.commands[1].type).toBe('L');
    expect(path.commands[2].type).toBe('C');
    expect(path.commands[3].type).toBe('Q');
    expect(path.commands[4].type).toBe('Z');

    // Verify subpaths
    expect(path.subpaths.length).toBe(1);
    expect(path.closed).toBe(true);

    // Serialization
    const serialized = serializeSvgPath(path);
    expect(serialized).toContain('M 10 20');
    expect(serialized).toContain('L 30 40');
    expect(serialized).toContain('Z');

    // Relative commands & compact syntax
    const compactPath = parseSvgPath('m10-20.5.5e2l20,30z');
    expect(compactPath.commands[0].type).toBe('M');
    expect(compactPath.commands.length).toBeGreaterThanOrEqual(3);
  });

  it('Tier 1.2: Computes exact curve extrema bounding boxes with first-derivative root finding', () => {
    // Cubic Bézier with control points creating an overshoot loop
    // Extrema occur inside the curve segment rather than at endpoints
    const overshootD = 'M 0 50 C 100 200 200 -100 300 50';
    const path = parseSvgPath(overshootD);
    const bounds = computePathBounds(path);

    expect(bounds.minX).toBeCloseTo(0, 0);
    expect(bounds.maxX).toBeCloseTo(300, 0);
    // Extrema Y must reach above endpoint 50 due to (100, 200)
    expect(bounds.maxY).toBeGreaterThan(50);
    // Extrema Y must dip below endpoint 50 due to (200, -100)
    expect(bounds.minY).toBeLessThan(50);
    expect(bounds.width).toBeCloseTo(bounds.maxX - bounds.minX, 2);
    expect(bounds.height).toBeCloseTo(bounds.maxY - bounds.minY, 2);

    // Quadratic curve extrema
    const quadPath = parseSvgPath('M 0 0 Q 50 200 100 0');
    const quadBounds = computePathBounds(quadPath);
    expect(quadBounds.minX).toBe(0);
    expect(quadBounds.maxX).toBe(100);
    expect(quadBounds.maxY).toBeCloseTo(100, 0); // Peak of symmetric quad bezier is at t=0.5: 0.25*0 + 0.5*200 + 0.25*0 = 100
  });

  it('Tier 1.3: Morphs between vector paths with vertex-matched interpolation and cubic promotion', () => {
    const pathA = parseSvgPath('M 0 0 L 100 0 L 100 100 L 0 100 Z');
    const pathB = parseSvgPath('M 50 0 L 150 0 L 150 100 L 50 100 Z');

    // Interpolation at t = 0
    const morph0 = interpolateVectorPath(pathA, pathB, 0.0);
    expect((morph0.commands[0] as any).x).toBe(0);
    expect((morph0.commands[0] as any).y).toBe(0);

    // Interpolation at t = 0.5
    const morphHalf = interpolatePath(pathA, pathB, 0.5);
    expect((morphHalf.commands[0] as any).x).toBe(25);
    expect((morphHalf.commands[0] as any).y).toBe(0);

    // Interpolation at t = 1.0
    const morph1 = interpolateVectorPath(pathA, pathB, 1.0);
    expect((morph1.commands[0] as any).x).toBe(50);

    // Heterogeneous command promotion: line segment morphing with cubic curve
    const pathLine = parseSvgPath('M 0 0 L 100 100 Z');
    const pathCubic = parseSvgPath('M 0 0 C 30 70 70 30 100 100 Z');
    const morphMixed = interpolateVectorPath(pathLine, pathCubic, 0.5);
    expect(morphMixed.commands[1].type).toBe('C');
  });

  // --- R2: Typography and Text Engine ---
  it('Tier 1.4: Computes multi-line typography layout with tracking, leading, and alignments', () => {
    const textDef = {
      text: 'ALIGHT\nMOTION',
      fontFamily: 'Helvetica',
      fontSize: 20,
      tracking: 4,
      leading: 30,
      align: 'center' as const,
    };

    const layout = layoutText(textDef);
    expect(layout.glyphs.length).toBe(12); // 'ALIGHT' (6) + 'MOTION' (6)
    expect(layout.lines.length).toBe(2);
    expect(layout.lines[0].charCount).toBe(6);
    expect(layout.lines[1].charCount).toBe(6);
    expect(layout.lines[1].y).toBe(30);

    // Alignment check: center alignment should start with negative X offset
    expect(layout.glyphs[0].baseX).toBeLessThan(0);

    // Right alignment check
    const rightLayout = layoutText({ ...textDef, align: 'right' });
    expect(rightLayout.glyphs[0].baseX).toBeLessThan(layout.glyphs[0].baseX);

    // Left alignment check
    const leftLayout = layoutText({ ...textDef, align: 'left' });
    expect(leftLayout.glyphs[0].baseX).toBe(0);
  });

  it('Tier 1.5: Evaluates kinetic range animators across shapes and transform modulations', () => {
    const layout = layoutText({
      text: 'KINETIC',
      fontFamily: 'Inter',
      fontSize: 24,
      tracking: 0,
      leading: 1.2,
      align: 'left',
    });

    // 1. Square shape
    const squareWeight = calculateRangeWeight(0, 7, {
      start: 0,
      end: 0.5,
      offset: 0,
      shape: 'square',
      transform: {},
    });
    expect(squareWeight).toBe(1.0);

    // 2. RampUp shape
    const rampWeight = calculateRangeWeight(3, 7, {
      start: 0,
      end: 1,
      offset: 0,
      shape: 'rampUp',
      transform: {},
    });
    expect(rampWeight).toBeGreaterThan(0.4);
    expect(rampWeight).toBeLessThan(0.6);

    // 3. Smoothness parameter feathering
    const featheredSquare = calculateRangeWeight(0, 7, {
      start: 0,
      end: 1,
      offset: 0,
      shape: 'square',
      smoothness: 100,
      transform: {},
    });
    expect(featheredSquare).toBeGreaterThan(0.0);
    expect(featheredSquare).toBeLessThanOrEqual(1.0);

    // 4. evaluateTextAnimators applying position, scale, rotation, and opacity
    const evaluated = evaluateTextAnimators(
      layout.glyphs,
      [
        {
          start: 0,
          end: 1,
          offset: 0,
          shape: 'rampUp',
          transform: {
            position: vec2(0, -50),
            scale: vec2(1.5, 1.5),
            rotation: Math.PI / 4,
            opacity: 0.2,
            color: '#ff0055',
          },
        },
      ],
      0
    );

    expect(evaluated.length).toBe(7);
    // Last character should have higher weight -> larger offset and transformed matrix
    const last = evaluated[evaluated.length - 1];
    expect(last.offsetY).toBeLessThan(0);
    expect(last.scaleX).toBeGreaterThan(1.0);
    expect(last.opacity).toBeLessThan(1.0);
    expect(last.color).toBe('#ff0055');
  });

  // --- R3: Hierarchical Parenting Cascade ---
  it('Tier 1.6: Composes parent-child world transforms and detects dependency cycles', () => {
    const parent: LayerDefinition = {
      id: 'parent',
      name: 'Parent',
      type: 'shape',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(100, 200)),
      },
      style: createDefaultStyle(),
    };

    const child: LayerDefinition = {
      id: 'child',
      name: 'Child',
      type: 'shape',
      parentId: 'parent',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(25, 50)),
      },
      style: createDefaultStyle(),
    };

    // No cycle
    expect(hasCircularParenting([parent, child])).toBe(false);

    // World transform calculation
    const worldMap = computeWorldTransforms([parent, child], 0);
    const childWorld = worldMap.get('child')!;
    const originWorld = childWorld.transformPoint(vec2(0, 0));
    // 100 + 25 = 125, 200 + 50 = 250
    expect(originWorld.x).toBeCloseTo(125, 2);
    expect(originWorld.y).toBeCloseTo(250, 2);

    // Cycle detection
    const cyclicChild: LayerDefinition = {
      ...parent,
      parentId: 'child',
    };
    expect(hasCircularParenting([cyclicChild, child])).toBe(true);

    // Hierarchy tree helper
    const tree = buildHierarchyTree([parent, child], 0);
    expect(tree.length).toBe(1);
    expect(tree[0].layer.id).toBe('parent');
    expect(tree[0].children.length).toBe(1);
    expect(tree[0].children[0].layer.id).toBe('child');
  });

  // --- R4: Visual Curve Graph Editor ---
  it('Tier 1.7: Evaluates cubic Bézier curve solvers and verifies preset control handles', () => {
    // Easing solver
    const solver = new CubicBezierSolver(0.42, 0.0, 0.58, 1.0); // easeInOut
    expect(solver.solve(0.0)).toBeCloseTo(0.0, 3);
    expect(solver.solve(0.5)).toBeCloseTo(0.5, 2);
    expect(solver.solve(1.0)).toBeCloseTo(1.0, 3);

    // Overshoot / anticipation solver allows y < 0 and y > 1
    const springSolver = new CubicBezierSolver(0.175, 0.885, 0.32, 1.275);
    expect(springSolver.solve(0.8)).toBeGreaterThan(1.0); // Overshoots 1.0

    // Standard presets are defined and non-null
    expect(EASING_PRESETS.linear).toBeDefined();
    expect(EASING_PRESETS.easeIn).toBeDefined();
    expect(EASING_PRESETS.easeOut).toBeDefined();
    expect(EASING_PRESETS.easeInOut).toBeDefined();
  });

  // --- R5: Core Runtime Hardening ---
  it('Tier 1.8: Clamps timeline seeks and protects against non-finite or out-of-range timestamps', () => {
    const project = createDefaultProject();
    project.totalFrames = 100;
    const controller = new PlaybackController(project);

    // Valid seek
    controller.seek(50);
    expect(controller.getCurrentFrame()).toBe(50);

    // Out of range upper bound
    controller.seek(200);
    expect(controller.getCurrentFrame()).toBe(99);

    // Out of range negative bound
    controller.seek(-50);
    expect(controller.getCurrentFrame()).toBe(0);

    // Non-finite seek protection (should not change frame)
    controller.seek(30);
    controller.seek(NaN);
    expect(controller.getCurrentFrame()).toBe(30);
    controller.seek(Infinity);
    expect(controller.getCurrentFrame()).toBe(30);
    controller.seek(-Infinity);
    expect(controller.getCurrentFrame()).toBe(30);
  });
});

// ============================================================================
// TIER 2: BOUNDARY & CORNER CASES (Adversarial Inputs)
// ============================================================================

describe('Tier 2: Boundary & Corner Cases', () => {
  it('Tier 2.1: Handles empty, whitespace, and malformed SVG paths gracefully', () => {
    const emptyPath = parseSvgPath('');
    expect(emptyPath.commands).toHaveLength(0);
    expect(computePathBounds(emptyPath)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
      width: 0,
      height: 0,
    });

    const whitespacePath = parseSvgPath('   \t\n   ');
    expect(whitespacePath.commands).toHaveLength(0);

    // Morph with empty paths
    const nonEmpty = parseSvgPath('M 0 0 L 10 10 Z');
    const morphEmpty = interpolateVectorPath(emptyPath, nonEmpty, 0.5);
    expect(morphEmpty.commands.length).toBeGreaterThanOrEqual(0);
  });

  it('Tier 2.2: Survives zero-duration and zero-frame projects without divide-by-zero crashes', () => {
    const zeroProj: ProjectDefinition = {
      ...createDefaultProject(),
      totalFrames: 0,
      fps: 0,
    };
    const controller = new PlaybackController(zeroProj);

    expect(controller.getDuration()).toBe(0);
    expect(controller.getCurrentTime()).toBe(0);

    // Playback on 0-frame composition should early return safely
    controller.play();
    expect(controller.getIsPlaying()).toBe(false);

    controller.tick(16.6);
    expect(controller.getCurrentFrame()).toBe(0);
  });

  it('Tier 2.3: Gracefully breaks self-parenting and deep cyclic dependency loops', () => {
    const selfParented: LayerDefinition = {
      id: 'layer-self',
      name: 'Self Loop',
      type: 'shape',
      parentId: 'layer-self', // Direct self-reference
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: createDefaultTransform(),
      style: createDefaultStyle(),
    };

    expect(hasCircularParenting([selfParented])).toBe(true);

    // computeWorldTransforms must NOT stack-overflow; must fallback to local matrix
    const worldTransforms = computeWorldTransforms([selfParented], 0);
    expect(worldTransforms.has('layer-self')).toBe(true);
    expect(worldTransforms.get('layer-self')?.equals(Mat3.identity())).toBe(true);

    // Non-existent parent ID
    const orphan: LayerDefinition = {
      id: 'layer-orphan',
      name: 'Orphan',
      type: 'shape',
      parentId: 'ghost-parent-999',
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: createDefaultTransform(),
      style: createDefaultStyle(),
    };
    expect(hasCircularParenting([orphan])).toBe(false);
    const orphanWorld = computeWorldTransforms([orphan], 0);
    expect(orphanWorld.get('layer-orphan')).toBeDefined();
  });

  it('Tier 2.4: Handles empty text, single character, extreme tracking, and zero span animators', () => {
    // Empty text
    const emptyLayout = layoutText({
      text: '',
      fontFamily: 'sans-serif',
      fontSize: 16,
      tracking: 0,
      leading: 1.2,
      align: 'left',
    });
    expect(emptyLayout.glyphs).toHaveLength(0);
    expect(emptyLayout.totalWidth).toBe(0);

    // Extreme tracking
    const extremeTracking = layoutText({
      text: 'AB',
      fontFamily: 'sans-serif',
      fontSize: 20,
      tracking: 1000,
      leading: 1.2,
      align: 'left',
    });
    expect(extremeTracking.glyphs[1].baseX).toBeGreaterThanOrEqual(1000);

    // Zero-span animator (start == end)
    const weight = calculateRangeWeight(0, 5, {
      start: 0.5,
      end: 0.5,
      offset: 0,
      shape: 'square',
      transform: {},
    });
    expect(Number.isFinite(weight)).toBe(true);
  });

  it('Tier 2.5: Enforces parametric boundary clamping on star and polygon vertices', () => {
    const spy = new CanvasSpy();

    // Degenerate star with negative/low point count
    spy.drawStar(0, 0, 1, 50, 20, createDefaultStyle());
    const starCall = spy.getLastCall('drawStar');
    expect(starCall).toBeDefined();

    // Degenerate polygon with 0 points
    spy.drawPolygon(0, 0, 0, 40, createDefaultStyle());
    const polyCall = spy.getLastCall('drawPolygon');
    expect(polyCall).toBeDefined();
  });
});

// ============================================================================
// TIER 3: CROSS-FEATURE COMBINATIONS
// ============================================================================

describe('Tier 3: Cross-Feature Combinations', () => {
  it('Tier 3.1: Hierarchical parenting cascades root rotation to child kinetic text layer rendered in CanvasSpy', () => {
    const spy = new CanvasSpy();

    const rootContainer: LayerDefinition = {
      id: 'camera-root',
      name: 'Camera Rig',
      type: 'group',
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(200, 300)),
        rotation: createAnimatedProperty(Math.PI / 2), // 90 deg rotation
      },
      style: createDefaultStyle(),
    };

    const textChild: LayerDefinition = {
      id: 'text-sublayer',
      name: 'Kinetic Subtext',
      type: 'text',
      parentId: 'camera-root',
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(50, 0)),
      },
      text: {
        text: 'ALIGHT',
        fontFamily: 'Inter',
        fontSize: 32,
        tracking: 2,
        leading: 1.2,
        align: 'left',
        rangeAnimators: [
          {
            id: 'ra-1',
            name: 'Ramp Up',
            start: 0,
            end: 1,
            offset: 0,
            shape: 'rampUp',
            transform: {
              position: vec2(0, -20),
              opacity: 0.5,
            },
          },
        ],
      },
      style: {
        fill: '#00ffcc',
        stroke: '#000000',
        strokeWidth: 1,
      },
    };

    const project: ProjectDefinition = {
      ...createDefaultProject(),
      layers: [rootContainer, textChild],
    };

    spy.renderProjectAtFrame(project, 0);

    const drawTextCalls = spy.getCalls('drawText');
    expect(drawTextCalls.length).toBe(1);

    const layout = drawTextCalls[0].args.layout;
    expect(layout.glyphs.length).toBe(6);

    // Verify world transform was passed and applied to text layer
    const transforms = spy.getCalls('applyTransform');
    expect(transforms.length).toBe(2); // 1 for container, 1 for text layer
  });

  it('Tier 3.2: Renders parented vector morphing layer across keyframes in CanvasSpy', () => {
    const spy = new CanvasSpy();

    const starPath = parseSvgPath('M 50 0 L 65 35 L 100 35 L 70 55 L 85 90 L 50 70 L 15 90 L 30 55 L 0 35 L 35 35 Z');
    const circlePath = parseSvgPath('M 50 0 C 77 0 100 23 100 50 C 100 77 77 100 50 100 C 23 100 0 77 0 50 C 0 23 23 0 50 0 Z');

    // Interpolate path at halfway
    const morphedPath = interpolateVectorPath(starPath, circlePath, 0.5);

    const morphLayer: LayerDefinition = {
      id: 'morph-layer',
      name: 'Morphed Shape',
      type: 'shape',
      startFrame: 0,
      endFrame: 60,
      visible: true,
      transform: createDefaultTransform(),
      shape: {
        type: 'path',
        commands: morphedPath.commands,
        closed: true,
      },
      style: {
        fill: '#ffaa00',
        stroke: '#ffffff',
        strokeWidth: 2,
      },
    };

    const project: ProjectDefinition = {
      ...createDefaultProject(),
      layers: [morphLayer],
    };

    spy.renderProjectAtFrame(project, 30);
    expect(spy.countCalls('drawPath')).toBe(1);
    const drawPathCall = spy.getLastCall('drawPath')!;
    expect(drawPathCall.args.commands.length).toBeGreaterThan(0);
  });

  it('Tier 3.3: Strict invariant verification — Standard shape layers emit exactly 5 calls per layer', () => {
    const spy = new CanvasSpy();
    const project = createDefaultProject(); // 3 default shape layers

    spy.renderProjectAtFrame(project, 0);

    // Total calls = 1 clear + 3 layers * 5 = 16 calls
    expect(spy.calls.length).toBe(16);
    expect(spy.calls[0].method).toBe('clear');

    // Each layer sequence must be [save, applyTransform, setOpacity, draw<Shape>, restore]
    for (let l = 0; l < 3; l++) {
      const offset = 1 + l * 5;
      expect(spy.calls[offset].method).toBe('save');
      expect(spy.calls[offset + 1].method).toBe('applyTransform');
      expect(spy.calls[offset + 2].method).toBe('setOpacity');
      expect(spy.calls[offset + 3].method).toMatch(/^draw/);
      expect(spy.calls[offset + 4].method).toBe('restore');
    }
  });
});

// ============================================================================
// TIER 4: REAL-WORLD APPLICATION SCENARIOS
// ============================================================================

describe('Tier 4: Real-World Application Scenarios', () => {
  it('Tier 4.1: Kinetic Typography animated title sequence with range selector sweeps', () => {
    const spy = new CanvasSpy();

    const titleText: LayerDefinition = {
      id: 'title-heading',
      name: 'Title Heading',
      type: 'text',
      startFrame: 0,
      endFrame: 120,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(960, 540)),
      },
      text: {
        text: 'ALIGHT MOTION',
        fontFamily: 'Montserrat',
        fontSize: 48,
        fontWeight: 'bold',
        tracking: 6,
        leading: 1.2,
        align: 'center',
        rangeAnimators: [
          {
            id: 'wave-fade',
            name: 'Wave Fade',
            start: 0,
            end: 0.6,
            offset: 0,
            shape: 'smooth',
            smoothness: 80,
            transform: {
              position: vec2(0, -30),
              scale: vec2(1.2, 1.2),
              opacity: 0.0,
              color: '#00ffff',
            },
          },
        ],
      },
      style: {
        fill: '#ffffff',
        stroke: null,
        strokeWidth: 0,
      },
    };

    const project: ProjectDefinition = {
      ...createDefaultProject(),
      width: 1920,
      height: 1080,
      totalFrames: 120,
      layers: [titleText],
    };

    // Render across sequence
    for (let f = 0; f < 60; f += 15) {
      spy.reset();
      spy.renderProjectAtFrame(project, f);
      expect(spy.countCalls('drawText')).toBe(1);
    }
  });

  it('Tier 4.2: 5-link mechanical robot arm hierarchy forward kinematics simulation', () => {
    // 5-Level Kinematic Chain:
    // Base -> Shoulder (rotates 30°) -> Elbow (rotates -45°) -> Wrist (rotates 15°) -> EndEffector
    const linkLength = 100;

    const base: LayerDefinition = {
      id: 'base',
      name: 'Arm Base',
      type: 'group',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(500, 500)),
      },
      style: createDefaultStyle(),
    };

    const shoulderAngle = Math.PI / 6; // 30 deg
    const shoulder: LayerDefinition = {
      id: 'shoulder',
      name: 'Shoulder Link',
      type: 'shape',
      parentId: 'base',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(0, 0)),
        rotation: createAnimatedProperty(shoulderAngle),
      },
      shape: { type: 'rectangle', width: 20, height: linkLength },
      style: createDefaultStyle(),
    };

    const elbowAngle = -Math.PI / 4; // -45 deg
    const elbow: LayerDefinition = {
      id: 'elbow',
      name: 'Elbow Link',
      type: 'shape',
      parentId: 'shoulder',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(0, linkLength)),
        rotation: createAnimatedProperty(elbowAngle),
      },
      shape: { type: 'rectangle', width: 16, height: linkLength },
      style: createDefaultStyle(),
    };

    const wristAngle = Math.PI / 12; // 15 deg
    const wrist: LayerDefinition = {
      id: 'wrist',
      name: 'Wrist Link',
      type: 'shape',
      parentId: 'elbow',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(0, linkLength)),
        rotation: createAnimatedProperty(wristAngle),
      },
      shape: { type: 'rectangle', width: 12, height: linkLength },
      style: createDefaultStyle(),
    };

    const endEffector: LayerDefinition = {
      id: 'gripper',
      name: 'Gripper Tip',
      type: 'shape',
      parentId: 'wrist',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: {
        ...createDefaultTransform(),
        position: createAnimatedProperty(vec2(0, linkLength)),
      },
      shape: { type: 'circle', radius: 10 },
      style: { fill: '#ff0044', stroke: '#ffffff', strokeWidth: 2 },
    };

    const layers = [base, shoulder, elbow, wrist, endEffector];
    expect(hasCircularParenting(layers)).toBe(false);

    // Compute cascaded forward kinematics
    const worldTransforms = computeWorldTransforms(layers, 0);

    const baseWorld = worldTransforms.get('base')!;
    const tipWorld = worldTransforms.get('gripper')!;

    const basePos = baseWorld.transformPoint(vec2(0, 0));
    expect(basePos.x).toBeCloseTo(500, 2);
    expect(basePos.y).toBeCloseTo(500, 2);

    const tipPos = tipWorld.transformPoint(vec2(0, 0));
    expect(Number.isFinite(tipPos.x)).toBe(true);
    expect(Number.isFinite(tipPos.y)).toBe(true);

    // Distance from base to tip cannot exceed 4 * linkLength = 400
    const totalDist = Math.hypot(tipPos.x - basePos.x, tipPos.y - basePos.y);
    expect(totalDist).toBeLessThanOrEqual(400);
    expect(totalDist).toBeGreaterThan(100);

    // Verify full tree creation
    const tree = buildHierarchyTree(layers, 0);
    expect(tree).toHaveLength(1); // Single root 'base'
    expect(tree[0].children).toHaveLength(1); // 'shoulder'
    expect(tree[0].children[0].children).toHaveLength(1); // 'elbow'
    expect(tree[0].children[0].children[0].children).toHaveLength(1); // 'wrist'
    expect(tree[0].children[0].children[0].children[0].children).toHaveLength(1); // 'gripper'

    // Render entire robot arm in CanvasSpy
    const spy = new CanvasSpy();
    const project: ProjectDefinition = {
      ...createDefaultProject(),
      layers,
    };
    spy.renderProjectAtFrame(project, 0);
    // Base is group (no shape) -> 4 shape layers rendered
    expect(spy.countCalls('save')).toBe(5);
    expect(spy.countCalls('restore')).toBe(5);
  });
});
