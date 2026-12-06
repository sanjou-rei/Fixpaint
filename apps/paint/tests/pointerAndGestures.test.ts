import { describe, it, expect } from 'vitest';
import { Mat3 } from '@studio/core/math/mat3';
import { vec2, vec2Distance } from '@studio/core/math/vec2';
import { CubicBezierSolver, evaluateCubicBezier } from '@studio/core/math/bezier';
import type { StylusPoint, GestureAction } from '../src/types/inputAndCanvasTypes';
import {
  PALM_REJECTION_MS,
  PointerInputTracker,
  extractStylusPoints,
  mapPressureWithCurve,
  type PointerEventLike,
} from '../src/services/pointerInputService';
import {
  EYEDROPPER_HOLD_MS,
  TouchGestureTracker,
} from '../src/services/touchGestureService';

function makePointerEvent(
  overrides: Partial<PointerEventLike> & { pointerId?: number; pointerType?: string } = {}
): PointerEventLike {
  return {
    pointerId: 1,
    pointerType: 'pen',
    clientX: 100,
    clientY: 100,
    pressure: 0.5,
    tiltX: 0,
    tiltY: 0,
    timeStamp: 1000,
    ...overrides,
  };
}

function twoFingerPanAndTransform(
  tracker: TouchGestureTracker,
  start1: [number, number],
  start2: [number, number],
  end1: [number, number],
  end2: [number, number],
  t0 = 1000,
  dt = 80
): GestureAction[] {
  const actions: GestureAction[] = [];
  actions.push(
    ...tracker.handlePointerDown(
      makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: start1[0], clientY: start1[1], timeStamp: t0 }),
      false
    )
  );
  actions.push(
    ...tracker.handlePointerDown(
      makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: start2[0], clientY: start2[1], timeStamp: t0 + 5 }),
      false
    )
  );
  actions.push(
    ...tracker.handlePointerMove(
      makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: end1[0], clientY: end1[1], timeStamp: t0 + dt }),
      false
    )
  );
  actions.push(
    ...tracker.handlePointerMove(
      makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: end2[0], clientY: end2[1], timeStamp: t0 + dt + 5 }),
      false
    )
  );
  return actions;
}

describe('Tier 1 — Happy Paths (F1–F4: M-Pencil Input & GoPaint Multi-Touch)', () => {
  describe('F1: Bezier Pressure Curve & Coalesced Stylus Extraction', () => {
    it('A-T1-01: linear curve [0, 0, 1, 1] maps pressure to identity', () => {
      const linear: [number, number, number, number] = [0, 0, 1, 1];
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        expect(mapPressureWithCurve(p, linear)).toBeCloseTo(p, 5);
      }
    });

    it('A-T1-02: ease-in heavy-touch curve [0.42, 0, 1, 1] lowers mid pressure', () => {
      const heavyCurve: [number, number, number, number] = [0.42, 0, 1, 1];
      const mapped = mapPressureWithCurve(0.5, heavyCurve);
      expect(mapped).toBeLessThan(0.5);
      expect(mapped).toBeCloseTo(evaluateCubicBezier(heavyCurve, 0.5), 5);
    });

    it('A-T1-03: ease-out light-touch curve [0, 0, 0.58, 1] boosts mid pressure', () => {
      const lightCurve: [number, number, number, number] = [0, 0, 0.58, 1];
      const mapped = mapPressureWithCurve(0.5, lightCurve);
      expect(mapped).toBeGreaterThan(0.5);
      expect(mapped).toBeCloseTo(evaluateCubicBezier(lightCurve, 0.5), 5);
    });

    it('A-T1-04: S-curve matches @studio/core CubicBezierSolver across samples', () => {
      const sCurve: [number, number, number, number] = [0.4, 0, 0.2, 1];
      const solver = new CubicBezierSolver(...sCurve);
      for (const p of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        expect(mapPressureWithCurve(p, sCurve)).toBeCloseTo(solver.solve(p), 5);
      }
    });

    it('A-T1-05: extractStylusPoints preserves 144Hz getCoalescedEvents order and tiltX/Y', () => {
      const coalesced = [
        makePointerEvent({ clientX: 10, clientY: 20, pressure: 0.2, tiltX: 15, tiltY: -10, timeStamp: 1000 }),
        makePointerEvent({ clientX: 14, clientY: 24, pressure: 0.4, tiltX: 25, tiltY: -20, timeStamp: 1007 }),
        makePointerEvent({ clientX: 18, clientY: 28, pressure: 0.6, tiltX: 35, tiltY: -42, timeStamp: 1014 }),
      ];
      const event = makePointerEvent({
        clientX: 18,
        clientY: 28,
        pressure: 0.6,
        tiltX: 35,
        tiltY: -42,
        timeStamp: 1014,
        getCoalescedEvents: () => coalesced,
      });

      const points = extractStylusPoints(event, [0, 0, 1, 1]);
      expect(points).toHaveLength(3);
      expect(points.map((pt) => pt.timestamp)).toEqual([1000, 1007, 1014]);
      expect(points[2].tiltX).toBe(35);
      expect(points[2].tiltY).toBe(-42);
      expect(points[2].pressure).toBeCloseTo(0.6, 5);
    });
  });

  describe('F2: 180ms Palm Rejection, Hover & Telemetry', () => {
    it('A-T1-06: defines authoritative PALM_REJECTION_MS = 180', () => {
      expect(PALM_REJECTION_MS).toBe(180);
    });

    it('A-T1-07: pen pointermove with pressure 0 reports hover cursor', () => {
      const tracker = new PointerInputTracker();
      const res = tracker.handlePointerMove(
        makePointerEvent({ pointerType: 'pen', pressure: 0, clientX: 320, clientY: 240, timeStamp: 500 })
      );
      expect(res.accepted).toBe(true);
      expect(res.isHover).toBe(true);
      expect(res.points).toHaveLength(1);
      expect(res.points[0].pressure).toBe(0);
    });

    it('A-T1-08: rejects touch while pen is active and increments palmRejectedCount', () => {
      const tracker = new PointerInputTracker();
      const penDown = tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 1000 }));
      expect(penDown.accepted).toBe(true);

      const palmDown = tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 600, clientY: 600, timeStamp: 1020 }));
      expect(palmDown.accepted).toBe(false);
      expect(palmDown.points).toEqual([]);
      expect(palmDown.rejectedReason).toBeTruthy();

      const telemetry = tracker.getTelemetry(1020);
      expect(telemetry.palmRejectedCount).toBe(1);
      expect(telemetry.status).toBe('touch-rejected');
    });

    it('A-T1-09: accepts touch after >= 180ms cooldown and sets pen-active telemetry', () => {
      const tracker = new PointerInputTracker();
      tracker.setPressureCurve([0.42, 0, 1, 1]);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 1000 }));
      tracker.handlePointerMove(
        makePointerEvent({
          pointerId: 1,
          pointerType: 'pen',
          pressure: 0.5,
          timeStamp: 1014,
          getCoalescedEvents: () => [
            makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 105, clientY: 105, pressure: 0.5, timeStamp: 1007 }),
            makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 110, clientY: 110, pressure: 0.5, timeStamp: 1014 }),
          ],
        })
      );
      const telemetry = tracker.getTelemetry(1014);
      expect(telemetry.status).toBe('pen-active');
      expect(telemetry.coalescedCount).toBe(2);
      expect(telemetry.sampleRateHz).toBeGreaterThanOrEqual(120);
      expect(telemetry.sampleRateHz).toBeLessThanOrEqual(160);
      expect(telemetry.latestPoint?.pressure).toBeLessThan(0.5);

      tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0, timeStamp: 1020 }));
      expect(tracker.isTouchSuppressed(1020 + 250)).toBe(false);
      const touchLater = tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', timeStamp: 1020 + 250 }));
      expect(touchLater.accepted).toBe(true);
    });

    it('A-T1-10: mouse events remain accepted even during active pen palm cooldown', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.6, timeStamp: 2000 }));
      tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0, timeStamp: 2020 }));

      expect(tracker.isTouchSuppressed(2050)).toBe(true);
      const mouseDown = tracker.handlePointerDown(makePointerEvent({ pointerId: 3, pointerType: 'mouse', pressure: 0.5, timeStamp: 2050 }));
      expect(mouseDown.accepted).toBe(true);
      expect(mouseDown.points).toHaveLength(1);
    });
  });

  describe('F3: Multi-Touch Tap Undo/Redo/Fullscreen & 400ms Eyedropper', () => {
    it('A-T1-11: defines authoritative EYEDROPPER_HOLD_MS = 400', () => {
      expect(EYEDROPPER_HOLD_MS).toBe(400);
    });

    it('A-T1-12: 2-finger quick tap emits undo', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 200, timeStamp: 100 }), false);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 260, clientY: 210, timeStamp: 110 }), false);
      const up1 = tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 201, clientY: 200, timeStamp: 170 }), false);
      const up2 = tracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 260, clientY: 211, timeStamp: 180 }), false);
      expect([...up1, ...up2]).toEqual([{ type: 'undo' }]);
    });

    it('A-T1-13: 3-finger quick tap emits redo', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 200, timeStamp: 100 }), false);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 250, clientY: 200, timeStamp: 105 }), false);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 3, pointerType: 'touch', clientX: 300, clientY: 200, timeStamp: 110 }), false);
      const emitted = [
        ...tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 200, timeStamp: 160 }), false),
        ...tracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 250, clientY: 200, timeStamp: 165 }), false),
        ...tracker.handlePointerUp(makePointerEvent({ pointerId: 3, pointerType: 'touch', clientX: 300, clientY: 200, timeStamp: 170 }), false),
      ];
      expect(emitted).toEqual([{ type: 'redo' }]);
    });

    it('A-T1-14: 4-finger quick tap emits toggleFullscreen', () => {
      const tracker = new TouchGestureTracker();
      for (let i = 1; i <= 4; i++) {
        tracker.handlePointerDown(
          makePointerEvent({ pointerId: i, pointerType: 'touch', clientX: 100 + i * 50, clientY: 300, timeStamp: 200 + i * 5 }),
          false
        );
      }
      const emitted: GestureAction[] = [];
      for (let i = 1; i <= 4; i++) {
        emitted.push(
          ...tracker.handlePointerUp(
            makePointerEvent({ pointerId: i, pointerType: 'touch', clientX: 100 + i * 50, clientY: 300, timeStamp: 260 + i * 5 }),
            false
          )
        );
      }
      expect(emitted).toEqual([{ type: 'toggleFullscreen' }]);
    });

    it('A-T1-15: 1-finger stationary hold >= 400ms emits eyedropper at pointer coordinates', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 412, clientY: 518, timeStamp: 1000 }), false);
      const actions = tracker.pollTimers(1000 + EYEDROPPER_HOLD_MS, false);
      expect(actions).toEqual([{ type: 'eyedropper', x: 412, y: 518 }]);
    });
  });

  describe('F4: 2-Finger Mat3 Pan, Zoom & Rotate Transforms', () => {
    it('A-T1-16: 2-finger synchronous drag translates Mat3 viewport by delta', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      const actions = twoFingerPanAndTransform(tracker, [100, 100], [200, 100], [160, 145], [260, 145]);
      const transformActions = actions.filter((a): a is Extract<GestureAction, { type: 'transform' }> => a.type === 'transform');
      expect(transformActions.length).toBeGreaterThan(0);

      const m = tracker.getViewportMatrix();
      const mapped = m.transformPoint(vec2(150, 100));
      expect(mapped.x).toBeCloseTo(210, 2);
      expect(mapped.y).toBeCloseTo(145, 2);
    });

    it('A-T1-17: 2-finger pinch-out doubles scale around midpoint pivot', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      twoFingerPanAndTransform(tracker, [150, 200], [250, 200], [100, 200], [300, 200]);

      const m = tracker.getViewportMatrix();
      const pivotMapped = m.transformPoint(vec2(200, 200));
      expect(pivotMapped.x).toBeCloseTo(200, 2);
      expect(pivotMapped.y).toBeCloseTo(200, 2);

      const p1Mapped = m.transformPoint(vec2(150, 200));
      const p2Mapped = m.transformPoint(vec2(250, 200));
      expect(vec2Distance(p1Mapped, p2Mapped)).toBeCloseTo(200, 2);
    });

    it('A-T1-18: 2-finger 90-degree rotation rotates Mat3 around midpoint pivot', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      // Start horizontal around pivot (300, 300), rotate 90deg clockwise in screen space (+y down)
      twoFingerPanAndTransform(tracker, [250, 300], [350, 300], [300, 250], [300, 350]);

      const m = tracker.getViewportMatrix();
      const pivotMapped = m.transformPoint(vec2(300, 300));
      expect(pivotMapped.x).toBeCloseTo(300, 2);
      expect(pivotMapped.y).toBeCloseTo(300, 2);

      const rightMapped = m.transformPoint(vec2(350, 300));
      expect(rightMapped.x).toBeCloseTo(300, 2);
      expect(rightMapped.y).toBeCloseTo(350, 2);
    });

    it('A-T1-19: setViewportMatrix and constructor initialMatrix compose cleanly with gestures', () => {
      const initial = Mat3.translation(50, -30);
      const tracker = new TouchGestureTracker(initial);
      expect(tracker.getViewportMatrix().equals(initial, 1e-6)).toBe(true);

      // 2-finger pan starting from non-identity constructor initialMatrix preserves prior translation
      twoFingerPanAndTransform(tracker, [100, 100], [200, 100], [120, 130], [220, 130], 100, 40);
      tracker.handlePointerUp(makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 120, clientY: 130, timeStamp: 150 }), false);
      tracker.handlePointerUp(makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 220, clientY: 130, timeStamp: 155 }), false);
      const afterPanOrigin = tracker.getViewportMatrix().transformPoint(vec2(0, 0));
      expect(afterPanOrigin.x).toBeCloseTo(70, 2);
      expect(afterPanOrigin.y).toBeCloseTo(0, 2);

      // 2-finger 2x zoom after setViewportMatrix(custom) preserves pivot and composes onto existing scale & rotation
      const custom = Mat3.compose(vec2(100, 50), Math.PI / 4, vec2(2, 2), vec2(0, 0));
      tracker.setViewportMatrix(custom);
      expect(tracker.getViewportMatrix().equals(custom, 1e-6)).toBe(true);

      const customInv = custom.invert()!;
      const canvasPivot = customInv.transformPoint(vec2(200, 200));
      const canvasOffset = customInv.transformPoint(vec2(250, 200));

      twoFingerPanAndTransform(tracker, [150, 200], [250, 200], [100, 200], [300, 200], 300, 40);
      const composed = tracker.getViewportMatrix();
      const mappedPivot = composed.transformPoint(canvasPivot);
      const mappedOffset = composed.transformPoint(canvasOffset);

      expect(mappedPivot.x).toBeCloseTo(200, 2);
      expect(mappedPivot.y).toBeCloseTo(200, 2);
      expect(mappedOffset.x).toBeCloseTo(300, 2);
      expect(mappedOffset.y).toBeCloseTo(200, 2);
    });

    it('A-T1-20: transform action matrix field matches getViewportMatrix().elements', () => {
      const tracker = new TouchGestureTracker();
      const actions = twoFingerPanAndTransform(tracker, [200, 200], [300, 200], [220, 240], [320, 240]);
      const lastTransform = [...actions].reverse().find((a): a is Extract<GestureAction, { type: 'transform' }> => a.type === 'transform');
      expect(lastTransform).toBeDefined();
      expect(lastTransform!.matrix).toHaveLength(9);
      const expected = tracker.getViewportMatrix().elements;
      for (let i = 0; i < 9; i++) {
        expect(lastTransform!.matrix[i]).toBeCloseTo(expected[i], 5);
      }
    });
  });
});

describe('Tier 2 — Boundary, Corner & Negative Cases (F1–F4)', () => {
  describe('F1 Edge & Negative Cases', () => {
    it('A-T2-01: clamps negative and > 1 pressures strictly to [0, 1]', () => {
      expect(mapPressureWithCurve(-0.5, [0, 0, 1, 1])).toBe(0);
      expect(mapPressureWithCurve(1.8, [0, 0, 1, 1])).toBe(1);
    });

    it('A-T2-02: clamps overshoot Bezier curve [0.2, -0.8, 0.8, 1.8] outputs into [0, 1]', () => {
      const overshoot: [number, number, number, number] = [0.2, -0.8, 0.8, 1.8];
      for (let i = 0; i <= 20; i++) {
        const out = mapPressureWithCurve(i / 20, overshoot);
        expect(Number.isFinite(out)).toBe(true);
        expect(out).toBeGreaterThanOrEqual(0);
        expect(out).toBeLessThanOrEqual(1);
      }
    });

    it('A-T2-03: clamps out-of-range tiltX/tiltY to [-90, 90] and defaults missing tilts to 0', () => {
      const extreme = extractStylusPoints(
        makePointerEvent({ tiltX: -140, tiltY: 135, pressure: 0.5 })
      );
      expect(extreme[0].tiltX).toBe(-90);
      expect(extreme[0].tiltY).toBe(90);

      const omitted = extractStylusPoints({
        pointerId: 1,
        pointerType: 'pen',
        clientX: 10,
        clientY: 20,
        timeStamp: 100,
      });
      expect(omitted[0].tiltX).toBe(0);
      expect(omitted[0].tiltY).toBe(0);
      expect(omitted[0].pressure).toBeGreaterThanOrEqual(0);
      expect(omitted[0].pressure).toBeLessThanOrEqual(1);
    });

    it('A-T2-04: falls back to single main event when getCoalescedEvents is missing or returns []', () => {
      const emptyCoalesced = extractStylusPoints(
        makePointerEvent({ clientX: 77, clientY: 88, getCoalescedEvents: () => [] })
      );
      expect(emptyCoalesced).toHaveLength(1);
      expect(emptyCoalesced[0].x).toBe(77);
      expect(emptyCoalesced[0].y).toBe(88);
    });

    it('A-T2-05: sanitizes NaN pressure and NaN tilt without propagating NaN', () => {
      const pts: StylusPoint[] = extractStylusPoints(
        makePointerEvent({ pressure: Number.NaN, tiltX: Number.NaN, tiltY: Number.NaN })
      );
      expect(Number.isFinite(pts[0].pressure)).toBe(true);
      expect(pts[0].tiltX).toBe(0);
      expect(pts[0].tiltY).toBe(0);
      expect(pts[0].pressure).toBeGreaterThanOrEqual(0);
      expect(pts[0].pressure).toBeLessThanOrEqual(1);
    });
  });

  describe('F2 Edge & Negative Cases', () => {
    it('A-T2-06: enforces exact 180ms boundary (179ms suppressed vs 180ms accepted)', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.7, timeStamp: 1000 }));
      tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0, timeStamp: 1100 }));

      expect(tracker.isTouchSuppressed(1100 + 179)).toBe(true);
      expect(
        tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', timeStamp: 1100 + 179 })).accepted
      ).toBe(false);

      expect(tracker.isTouchSuppressed(1100 + 180)).toBe(false);
      expect(
        tracker.handlePointerDown(makePointerEvent({ pointerId: 3, pointerType: 'touch', timeStamp: 1100 + 180 })).accepted
      ).toBe(true);
    });

    it('A-T2-07: handlePointerCancel unlocks active pen so touch recovers after 180ms', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.6, timeStamp: 500 }));
      expect(tracker.isTouchSuppressed(510)).toBe(true);
      tracker.handlePointerCancel(makePointerEvent({ pointerId: 1, pointerType: 'pen', timeStamp: 520 }));
      expect(tracker.isTouchSuppressed(699)).toBe(true);
      expect(tracker.isTouchSuppressed(700)).toBe(false);
    });

    it('A-T2-08: out-of-order timestamp < lastPenTimestamp does not crash or falsely unlock active pen', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.8, timeStamp: 2000 }));
      expect(tracker.isTouchSuppressed(1500)).toBe(true);
    });

    it('A-T2-09: reset() restores waiting status and clears palmRejectedCount and suppression', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 1000 }));
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', timeStamp: 1010 }));
      expect(tracker.getTelemetry(1010).palmRejectedCount).toBe(1);

      tracker.reset();
      const t = tracker.getTelemetry();
      expect(t.status).toBe('waiting');
      expect(t.latestPoint).toBeNull();
      expect(t.palmRejectedCount).toBe(0);
      expect(t.coalescedCount).toBe(0);
      expect(tracker.isTouchSuppressed(1010)).toBe(false);
    });

    it('A-T2-10: touch pointermove during suppression returns accepted: false and empty points', () => {
      const tracker = new PointerInputTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 1000 }));
      const move = tracker.handlePointerMove(makePointerEvent({ pointerId: 2, pointerType: 'touch', timeStamp: 1020 }));
      expect(move.accepted).toBe(false);
      expect(move.points).toEqual([]);
    });
  });

  describe('F3 Edge & Negative Cases', () => {
    it('A-T2-11: eyedropper does NOT emit at 399ms and cancels when finger drags beyond slop', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 200, timeStamp: 1000 }), false);
      expect(tracker.pollTimers(1399, false)).toEqual([]);

      // Drag 35px before 400ms completes
      tracker.handlePointerMove(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 235, clientY: 200, timeStamp: 1410 }), false);
      expect(tracker.pollTimers(1500, false)).toEqual([]);
    });

    it('A-T2-12: repeated pollTimers calls during same hold emit eyedropper only once', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 150, timeStamp: 1000 }), false);
      expect(tracker.pollTimers(1400, false)).toEqual([{ type: 'eyedropper', x: 150, y: 150 }]);
      expect(tracker.pollTimers(1450, false)).toEqual([]);
      expect(tracker.pollTimers(1600, false)).toEqual([]);
    });

    it('A-T2-13: 2-finger pinch/drag beyond slop does NOT emit undo on pointerup', () => {
      const tracker = new TouchGestureTracker();
      twoFingerPanAndTransform(tracker, [100, 100], [200, 100], [180, 100], [280, 100], 100, 40);
      const up1 = tracker.handlePointerUp(makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 180, clientY: 100, timeStamp: 160 }), false);
      const up2 = tracker.handlePointerUp(makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 280, clientY: 100, timeStamp: 165 }), false);
      expect([...up1, ...up2].some((a) => a.type === 'undo')).toBe(false);
    });

    it('A-T2-14: slow 2-finger stationary hold (> 450ms) does NOT emit undo tap on release', () => {
      const tracker = new TouchGestureTracker();
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 100 }), false);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 160, clientY: 100, timeStamp: 105 }), false);
      const up1 = tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 700 }), false);
      const up2 = tracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 160, clientY: 100, timeStamp: 705 }), false);
      expect([...up1, ...up2].some((a) => a.type === 'undo')).toBe(false);
    });

    it('A-T2-15: palmSuppressed = true suppresses all tap and eyedropper actions', () => {
      const tracker = new TouchGestureTracker();
      expect(tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 100 }), true)).toEqual([]);
      expect(tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 160, clientY: 100, timeStamp: 105 }), true)).toEqual([]);
      expect(tracker.pollTimers(600, true)).toEqual([]);
      const up1 = tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 150 }), true);
      const up2 = tracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 160, clientY: 100, timeStamp: 155 }), true);
      expect([...up1, ...up2]).toEqual([]);
    });
  });

  describe('F4 Edge & Negative Cases', () => {
    it('A-T2-16: coincident 2-finger start (distance === 0) produces no NaN or Infinity in Mat3', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      twoFingerPanAndTransform(tracker, [100, 100], [100, 100], [80, 100], [120, 100]);
      for (const v of tracker.getViewportMatrix().elements) {
        expect(Number.isFinite(v)).toBe(true);
      }
    });

    it('A-T2-17: coincident 2-finger collapse (non-zero -> zero distance) guards against division by zero', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      twoFingerPanAndTransform(tracker, [100, 100], [200, 100], [150, 100], [150, 100]);
      for (const v of tracker.getViewportMatrix().elements) {
        expect(Number.isFinite(v)).toBe(true);
      }
    });

    it('A-T2-18: 2-finger transform is suppressed when palmSuppressed = true', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 10 }), true);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 200, clientY: 100, timeStamp: 15 }), true);
      const moves = tracker.handlePointerMove(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 100, timeStamp: 40 }), true);
      expect(moves).toEqual([]);
      expect(tracker.getViewportMatrix().equals(Mat3.identity(), 1e-6)).toBe(true);
    });

    it('A-T2-19: handlePointerCancel mid-transform clears active pointers cleanly without NaN', () => {
      const tracker = new TouchGestureTracker(Mat3.identity());
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 10 }), false);
      tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 200, clientY: 100, timeStamp: 15 }), false);
      tracker.handlePointerCancel(makePointerEvent({ pointerId: 2, pointerType: 'touch', timeStamp: 25 }));
      const actions = tracker.pollTimers(500, false);
      expect(actions.every((a) => a.type !== 'transform')).toBe(true);
      for (const v of tracker.getViewportMatrix().elements) {
        expect(Number.isFinite(v)).toBe(true);
      }
    });

    it('A-T2-20: reset() restores TouchGestureTracker viewport matrix to identity and clears pending timers', () => {
      const tracker = new TouchGestureTracker(Mat3.translation(250, 150));
      tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 10 }), false);
      tracker.reset();
      expect(tracker.getViewportMatrix().equals(Mat3.identity(), 1e-6)).toBe(true);
      expect(tracker.pollTimers(1000, false)).toEqual([]);
    });

    it('A-T2-21: TouchGestureTracker ignores pen and mouse events and preserves Mat3', () => {
      const initial = Mat3.translation(40, 25);
      const tracker = new TouchGestureTracker(initial);

      expect(tracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 100, clientY: 100, timeStamp: 100 }), false)).toEqual([]);
      expect(tracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'mouse', clientX: 200, clientY: 100, timeStamp: 105 }), false)).toEqual([]);
      expect(tracker.handlePointerMove(makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 160, clientY: 140, timeStamp: 130 }), false)).toEqual([]);
      expect(tracker.handlePointerMove(makePointerEvent({ pointerId: 2, pointerType: 'mouse', clientX: 280, clientY: 160, timeStamp: 135 }), false)).toEqual([]);
      expect(tracker.pollTimers(700, false)).toEqual([]);
      expect(tracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 160, clientY: 140, timeStamp: 150 }), false)).toEqual([]);
      expect(tracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'mouse', clientX: 280, clientY: 160, timeStamp: 155 }), false)).toEqual([]);
      expect(tracker.getViewportMatrix().equals(initial, 1e-6)).toBe(true);
    });
  });
});

describe('Tier 3 — Cross-Feature Pairwise Combinations (F1–F4)', () => {
  it('A-T3-01 (F1 × F2): Bezier curve + coalesced pen stream + palm touch rejection keeps telemetry accurate', () => {
    const pointerTracker = new PointerInputTracker([0.42, 0, 1, 1]);
    pointerTracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 100 }));
    const palm = pointerTracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 800, clientY: 900, timeStamp: 120 }));
    expect(palm.accepted).toBe(false);

    const move = pointerTracker.handlePointerMove(
      makePointerEvent({
        pointerId: 1,
        pointerType: 'pen',
        pressure: 0.5,
        timeStamp: 134,
        getCoalescedEvents: () => [
          makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 120, clientY: 120, pressure: 0.5, timeStamp: 127 }),
          makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 130, clientY: 125, pressure: 0.5, timeStamp: 134 }),
        ],
      })
    );
    expect(move.accepted).toBe(true);
    expect(move.points).toHaveLength(2);
    expect(move.points[0].pressure).toBeLessThan(0.5);
    expect(pointerTracker.getTelemetry(134).palmRejectedCount).toBe(1);
  });

  it('A-T3-02 (F2 × F3): TouchGestureTracker obeys PointerInputTracker palm suppression across 179ms vs 180ms', () => {
    const pointerTracker = new PointerInputTracker();
    const gestureTracker = new TouchGestureTracker();

    pointerTracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.5, timeStamp: 1000 }));
    pointerTracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0, timeStamp: 1100 }));

    // At +179ms: palm suppressed -> 2-finger tap must not trigger undo
    const sup1 = pointerTracker.isTouchSuppressed(1279);
    expect(sup1).toBe(true);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 1250 }), true);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 3, pointerType: 'touch', clientX: 140, clientY: 100, timeStamp: 1255 }), true);
    const blockedUp = gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 1279 }), sup1);
    expect(blockedUp).toEqual([]);
    gestureTracker.reset();

    // At +180ms: palm released -> 2-finger tap triggers undo
    const sup2 = pointerTracker.isTouchSuppressed(1280);
    expect(sup2).toBe(false);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 4, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 1280 }), sup2);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 5, pointerType: 'touch', clientX: 140, clientY: 100, timeStamp: 1285 }), sup2);
    const emitted = [
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 4, pointerType: 'touch', clientX: 100, clientY: 100, timeStamp: 1320 }), false),
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 5, pointerType: 'touch', clientX: 140, clientY: 100, timeStamp: 1325 }), false),
    ];
    expect(emitted).toEqual([{ type: 'undo' }]);
  });

  it('A-T3-03 (F1 × F4): 2-finger zoom+pan Mat3 inverts accurately to map pen stylus point into canvas space', () => {
    const pointerTracker = new PointerInputTracker();
    const gestureTracker = new TouchGestureTracker(Mat3.identity());

    twoFingerPanAndTransform(gestureTracker, [200, 200], [300, 200], [250, 300], [450, 300], 100, 50);
    const viewMatrix = gestureTracker.getViewportMatrix();
    const inv = viewMatrix.invert();
    expect(inv).not.toBeNull();

    const penDown = pointerTracker.handlePointerDown(
      makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 350, clientY: 300, pressure: 0.7, timeStamp: 500 })
    );
    const canvasPt = inv!.transformPoint(vec2(penDown.points[0].x, penDown.points[0].y));
    expect(canvasPt.x).toBeCloseTo(250, 1);
    expect(canvasPt.y).toBeCloseTo(200, 1);
  });

  it('A-T3-04 (F3 × F4): 2-finger pan followed by 1-finger 400ms hold eyedropper emits after transform settles', () => {
    const tracker = new TouchGestureTracker(Mat3.identity());
    twoFingerPanAndTransform(tracker, [100, 100], [200, 100], [150, 120], [250, 120], 100, 60);
    tracker.handlePointerUp(makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 150, clientY: 120, timeStamp: 170 }), false);
    tracker.handlePointerUp(makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 250, clientY: 120, timeStamp: 175 }), false);

    tracker.handlePointerDown(makePointerEvent({ pointerId: 12, pointerType: 'touch', clientX: 500, clientY: 400, timeStamp: 300 }), false);
    expect(tracker.pollTimers(700, false)).toEqual([{ type: 'eyedropper', x: 500, y: 400 }]);
  });

  it('A-T3-05 (F2 × F4): palm-suppressed 2-finger pinch does not mutate Mat3 until 180ms cooldown expires', () => {
    const initial = Mat3.translation(30, -20);
    const pointerTracker = new PointerInputTracker();
    const gestureTracker = new TouchGestureTracker(initial);

    pointerTracker.handlePointerDown(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0.7, timeStamp: 1000 }));
    pointerTracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', pressure: 0, timeStamp: 1050 }));

    // During <180ms cooldown (t=1100..1180), palmSuppressed is true -> 2-finger pinch must not mutate Mat3
    expect(pointerTracker.isTouchSuppressed(1100)).toBe(true);
    expect(
      gestureTracker.handlePointerDown(
        makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 150, clientY: 200, timeStamp: 1100 }),
        pointerTracker.isTouchSuppressed(1100)
      )
    ).toEqual([]);
    expect(
      gestureTracker.handlePointerDown(
        makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 250, clientY: 200, timeStamp: 1105 }),
        pointerTracker.isTouchSuppressed(1105)
      )
    ).toEqual([]);
    expect(
      gestureTracker.handlePointerMove(
        makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 100, clientY: 200, timeStamp: 1140 }),
        pointerTracker.isTouchSuppressed(1140)
      )
    ).toEqual([]);
    expect(
      gestureTracker.handlePointerMove(
        makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 300, clientY: 200, timeStamp: 1145 }),
        pointerTracker.isTouchSuppressed(1145)
      )
    ).toEqual([]);
    gestureTracker.handlePointerUp(
      makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 100, clientY: 200, timeStamp: 1160 }),
      pointerTracker.isTouchSuppressed(1160)
    );
    gestureTracker.handlePointerUp(
      makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 300, clientY: 200, timeStamp: 1165 }),
      pointerTracker.isTouchSuppressed(1165)
    );
    expect(gestureTracker.getViewportMatrix().equals(initial, 1e-6)).toBe(true);

    // After >=180ms cooldown (1050 + 180 = 1230), 2-finger pinch mutates Mat3
    expect(pointerTracker.isTouchSuppressed(1230)).toBe(false);
    const actions = twoFingerPanAndTransform(gestureTracker, [150, 200], [250, 200], [100, 200], [300, 200], 1230, 40);
    expect(actions.some((a) => a.type === 'transform')).toBe(true);
    expect(gestureTracker.getViewportMatrix().equals(initial, 1e-6)).toBe(false);
  });
});

describe('Tier 4 — MatePad 12 X Sketching & Multi-Touch Navigation Scenarios', () => {
  it('A-T4-01: MatePad 12 X Ink Sketching with Active Palm Resting', () => {
    const pointerTracker = new PointerInputTracker([0.25, 0.1, 0.25, 1]);
    const gestureTracker = new TouchGestureTracker(Mat3.identity());

    // 1. Hover reticle approach before nib touches glass
    const hover = pointerTracker.handlePointerMove(
      makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1400, clientY: 920, pressure: 0, tiltX: 18, tiltY: -12, timeStamp: 100 })
    );
    expect(hover.isHover).toBe(true);
    expect(hover.points[0].pressure).toBe(0);

    // 2. Pen stroke with 144Hz coalesced batch and resting palm touch rejection
    pointerTracker.handlePointerDown(
      makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1400, clientY: 920, pressure: 0.4, tiltX: 18, tiltY: -12, timeStamp: 110 })
    );
    const palmEvent = makePointerEvent({ pointerId: 99, pointerType: 'touch', clientX: 1700, clientY: 1400, timeStamp: 115 });
    const palmCheck = pointerTracker.handlePointerDown(palmEvent);
    expect(palmCheck.accepted).toBe(false);
    expect(gestureTracker.handlePointerDown(palmEvent, pointerTracker.isTouchSuppressed(115))).toEqual([]);

    const strokeMove = pointerTracker.handlePointerMove(
      makePointerEvent({
        pointerId: 1,
        pointerType: 'pen',
        clientX: 1424,
        clientY: 932,
        pressure: 0.72,
        tiltX: 22,
        tiltY: -15,
        timeStamp: 131,
        getCoalescedEvents: () => [
          makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1408, clientY: 924, pressure: 0.5, tiltX: 19, tiltY: -13, timeStamp: 117 }),
          makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1416, clientY: 928, pressure: 0.62, tiltX: 21, tiltY: -14, timeStamp: 124 }),
          makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1424, clientY: 932, pressure: 0.72, tiltX: 22, tiltY: -15, timeStamp: 131 }),
        ],
      })
    );
    expect(strokeMove.points).toHaveLength(3);
    const telemetry = pointerTracker.getTelemetry(131);
    expect(telemetry.coalescedCount).toBe(3);
    expect(telemetry.sampleRateHz).toBeGreaterThanOrEqual(120);
    expect(telemetry.sampleRateHz).toBeLessThanOrEqual(160);
    expect(telemetry.palmRejectedCount).toBe(1);

    pointerTracker.handlePointerUp(makePointerEvent({ pointerId: 1, pointerType: 'pen', clientX: 1424, clientY: 932, pressure: 0, timeStamp: 140 }));
    expect(pointerTracker.isTouchSuppressed(140 + PALM_REJECTION_MS - 1)).toBe(true);
    expect(pointerTracker.isTouchSuppressed(140 + PALM_REJECTION_MS)).toBe(false);
  });

  it('A-T4-02: Multi-Touch Canvas Navigation, Undo/Redo, Fullscreen & Eyedropper', () => {
    const gestureTracker = new TouchGestureTracker(Mat3.identity());

    // 1. 2-finger zoom & pan around canvas center
    const tNav = 400;
    twoFingerPanAndTransform(gestureTracker, [1200, 900], [1600, 900], [1100, 860], [1700, 860], tNav, 70);
    gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 10, pointerType: 'touch', clientX: 1100, clientY: 860, timeStamp: tNav + 90 }), false);
    gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 11, pointerType: 'touch', clientX: 1700, clientY: 860, timeStamp: tNav + 95 }), false);
    expect(gestureTracker.getViewportMatrix().equals(Mat3.identity(), 1e-6)).toBe(false);

    // 2. 2-finger tap Undo (exact array equality)
    const tUndo = tNav + 150;
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 20, pointerType: 'touch', clientX: 900, clientY: 900, timeStamp: tUndo }), false);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 21, pointerType: 'touch', clientX: 960, clientY: 900, timeStamp: tUndo + 5 }), false);
    const undoActions = [
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 20, pointerType: 'touch', clientX: 900, clientY: 900, timeStamp: tUndo + 50 }), false),
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 21, pointerType: 'touch', clientX: 960, clientY: 900, timeStamp: tUndo + 55 }), false),
    ];
    expect(undoActions).toEqual([{ type: 'undo' }]);

    // 3. 3-finger tap Redo (exact array equality)
    const tRedo = tUndo + 150;
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 30, pointerType: 'touch', clientX: 850, clientY: 900, timeStamp: tRedo }), false);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 31, pointerType: 'touch', clientX: 900, clientY: 900, timeStamp: tRedo + 5 }), false);
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 32, pointerType: 'touch', clientX: 950, clientY: 900, timeStamp: tRedo + 10 }), false);
    const redoActions = [
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 30, pointerType: 'touch', clientX: 850, clientY: 900, timeStamp: tRedo + 50 }), false),
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 31, pointerType: 'touch', clientX: 900, clientY: 900, timeStamp: tRedo + 55 }), false),
      ...gestureTracker.handlePointerUp(makePointerEvent({ pointerId: 32, pointerType: 'touch', clientX: 950, clientY: 900, timeStamp: tRedo + 60 }), false),
    ];
    expect(redoActions).toEqual([{ type: 'redo' }]);

    // 4. 4-finger tap Fullscreen toggle (exact array equality)
    const tFull = tRedo + 150;
    for (let i = 0; i < 4; i++) {
      gestureTracker.handlePointerDown(
        makePointerEvent({ pointerId: 40 + i, pointerType: 'touch', clientX: 800 + i * 50, clientY: 900, timeStamp: tFull + i * 5 }),
        false
      );
    }
    const fullscreenActions: GestureAction[] = [];
    for (let i = 0; i < 4; i++) {
      fullscreenActions.push(
        ...gestureTracker.handlePointerUp(
          makePointerEvent({ pointerId: 40 + i, pointerType: 'touch', clientX: 800 + i * 50, clientY: 900, timeStamp: tFull + 50 + i * 5 }),
          false
        )
      );
    }
    expect(fullscreenActions).toEqual([{ type: 'toggleFullscreen' }]);

    // 5. 1-finger 400ms stationary hold Eyedropper
    const tDrop = tFull + 150;
    gestureTracker.handlePointerDown(makePointerEvent({ pointerId: 50, pointerType: 'touch', clientX: 1416, clientY: 928, timeStamp: tDrop }), false);
    expect(gestureTracker.pollTimers(tDrop + EYEDROPPER_HOLD_MS, false)).toEqual([
      { type: 'eyedropper', x: 1416, y: 928 },
    ]);
  });
});
