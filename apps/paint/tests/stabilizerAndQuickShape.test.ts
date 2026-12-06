import { describe, it, expect } from 'vitest';
import type { StylusPoint } from '../src/types/inputAndCanvasTypes';
import type { AbrBrushTip, BrushPreset, QuickShapeResult, StabilizerConfig } from '../src/types/brushEngineTypes';
import {
  StrokeStabilizer,
  applyForceFade,
  stabilizeStrokePoints,
} from '../src/services/strokeStabilizerService';
import {
  DEFAULT_BRUSH_PRESETS,
  exportBrushPresetJson,
  generateStampBatch,
  importBrushPresetJson,
  resolveBrushPreset,
} from '../src/services/brushEngineService';
import {
  QUICKSHAPE_HOLD_MS,
  detectQuickShape,
  resampleQuickShape,
} from '../src/services/quickShapeService';

function pt(x: number, y: number, pressure = 0.8, timestamp = 0, tiltX = 0, tiltY = 0): StylusPoint {
  return { x, y, pressure, tiltX, tiltY, timestamp, pointerType: 'pen' };
}

function makeNoisyHorizontalStroke(count = 40, amplitude = 12): StylusPoint[] {
  return Array.from({ length: count }, (_, i) =>
    pt(i * 6, 100 + (i % 2 === 0 ? amplitude : -amplitude), 0.75, i * 8)
  );
}

function yStdDev(points: ReadonlyArray<StylusPoint>, meanY = 100): number {
  const sq = points.reduce((acc, p) => acc + (p.y - meanY) ** 2, 0);
  return Math.sqrt(sq / Math.max(1, points.length));
}

function makeLineStroke(n = 25, angleDeg = 18): StylusPoint[] {
  const rad = (angleDeg * Math.PI) / 180;
  return Array.from({ length: n }, (_, i) => {
    const d = i * 10;
    const jitter = (i % 3 === 0 ? 1 : -1) * 0.8;
    return pt(100 + Math.cos(rad) * d, 100 + Math.sin(rad) * d + jitter, 0.8, i * 10);
  });
}

function makeCircleOrEllipseStroke(n = 48, cx = 250, cy = 250, rx = 80, ry = 55): StylusPoint[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const theta = (i / n) * Math.PI * 2;
    return pt(cx + Math.cos(theta) * rx, cy + Math.sin(theta) * ry, 0.8, i * 10);
  });
}

function makePolygonStroke(corners: [number, number][], stepsPerEdge = 10): StylusPoint[] {
  const pts: StylusPoint[] = [];
  let t = 0;
  for (let e = 0; e < corners.length; e++) {
    const [x0, y0] = corners[e];
    const [x1, y1] = corners[(e + 1) % corners.length];
    for (let s = 0; s < stepsPerEdge; s++) {
      const u = s / stepsPerEdge;
      pts.push(pt(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.8, t));
      t += 10;
    }
  }
  pts.push(pt(corners[0][0], corners[0][1], 0.8, t));
  return pts;
}

describe('Tier 1 — Happy Paths (F7–F10: Stabilizer, Force Fade, Brush Engine & QuickShape)', () => {
  describe('F7: Real-Time & Post Stroke Stabilizer (0–10)', () => {
    it('C-T1-01: level = 0 passes stroke coordinates through unchanged', () => {
      const input = makeNoisyHorizontalStroke(12, 8);
      const out = stabilizeStrokePoints(input, { level: 0, forceFadeStart: 0, forceFadeEnd: 0 });
      expect(out).toHaveLength(input.length);
      for (let i = 0; i < input.length; i++) {
        expect(out[i].x).toBeCloseTo(input[i].x, 5);
        expect(out[i].y).toBeCloseTo(input[i].y, 5);
      }
    });

    it('C-T1-02: level = 8 reduces perpendicular zigzag jitter variance significantly', () => {
      const input = makeNoisyHorizontalStroke(40, 12);
      const out = stabilizeStrokePoints(input, {
        level: 8,
        forceFadeStart: 0,
        forceFadeEnd: 0,
        method: 'after',
      });
      expect(yStdDev(out)).toBeLessThan(0.5 * yStdDev(input));
    });

    it('C-T1-03: level = 10 smooths noisy stroke more aggressively than level = 2', () => {
      const input = makeNoisyHorizontalStroke(40, 14);
      const low = stabilizeStrokePoints(input, { level: 2, forceFadeStart: 0, forceFadeEnd: 0, method: 'after' });
      const high = stabilizeStrokePoints(input, { level: 10, forceFadeStart: 0, forceFadeEnd: 0, method: 'after' });
      expect(yStdDev(high)).toBeLessThan(yStdDev(low));
    });

    it('C-T1-04: StrokeStabilizer real_time emits incrementally on pushPoint and catches up on flush', () => {
      const input = [pt(0, 100, 0.8, 0), pt(30, 100, 0.8, 10), pt(60, 100, 0.8, 20), pt(90, 100, 0.8, 30)];
      const stabilizer = new StrokeStabilizer({
        level: 6,
        forceFadeStart: 0,
        forceFadeEnd: 0,
        method: 'real_time',
      });
      const streamed: StylusPoint[] = [];
      for (const p of input) {
        streamed.push(...stabilizer.pushPoint(p));
      }
      streamed.push(...stabilizer.flush());

      expect(streamed.length).toBeGreaterThanOrEqual(input.length);
      const last = streamed[streamed.length - 1];
      expect(last.x).toBeCloseTo(90, 1);
      expect(last.y).toBeCloseTo(100, 1);
    });

    it('C-T1-05: method = after preserves exact start and end anchors; fast_strokes vs constant differ on speed', () => {
      const input = makeNoisyHorizontalStroke(20, 10);
      const afterOut = stabilizeStrokePoints(input, {
        level: 7,
        forceFadeStart: 0,
        forceFadeEnd: 0,
        method: 'after',
      });
      expect(afterOut[0].x).toBeCloseTo(input[0].x, 4);
      expect(afterOut[0].y).toBeCloseTo(input[0].y, 4);
      expect(afterOut[afterOut.length - 1].x).toBeCloseTo(input[input.length - 1].x, 4);
      expect(afterOut[afterOut.length - 1].y).toBeCloseTo(input[input.length - 1].y, 4);

      const fastStroke = [
        pt(0, 100, 0.8, 0),
        pt(10, 120, 0.8, 10),
        pt(200, 80, 0.8, 15), // very fast jump
        pt(220, 120, 0.8, 40),
      ];
      const constOut = stabilizeStrokePoints(fastStroke, { level: 6, forceFadeStart: 0, forceFadeEnd: 0, mode: 'constant' });
      const fastOut = stabilizeStrokePoints(fastStroke, { level: 6, forceFadeStart: 0, forceFadeEnd: 0, mode: 'fast_strokes' });
      expect(constOut).toHaveLength(fastStroke.length);
      expect(fastOut).toHaveLength(fastStroke.length);
      const diff = fastOut.some((p, i) => Math.abs(p.x - constOut[i].x) > 1e-3 || Math.abs(p.y - constOut[i].y) > 1e-3);
      expect(diff).toBe(true);
    });
  });

  describe('F8: Start/End Force Fade Tapering', () => {
    const straight = Array.from({ length: 11 }, (_, i) => pt(i * 10, 50, 0.8, i * 10));

    it('C-T1-06: forceFadeStart = 0 and forceFadeEnd = 0 leave pressures unchanged', () => {
      const out = applyForceFade(straight, { level: 0, forceFadeStart: 0, forceFadeEnd: 0 });
      out.forEach((p, i) => expect(p.pressure).toBeCloseTo(straight[i].pressure, 6));
    });

    it('C-T1-07: forceFadeStart = 0.3 tapers start from ~0 to full input pressure by u >= 0.3', () => {
      const out = applyForceFade(straight, { level: 0, forceFadeStart: 0.3, forceFadeEnd: 0, shapeOfFade: 'linear' });
      expect(out[0].pressure).toBeCloseTo(0, 4);
      expect(out[1].pressure).toBeGreaterThan(0);
      expect(out[1].pressure).toBeLessThan(0.8);
      expect(out[4].pressure).toBeCloseTo(0.8, 5);
      expect(out[10].pressure).toBeCloseTo(0.8, 5);
    });

    it('C-T1-08: forceFadeEnd = 0.3 keeps start full and tapers end down to ~0', () => {
      const out = applyForceFade(straight, { level: 0, forceFadeStart: 0, forceFadeEnd: 0.3, shapeOfFade: 'linear' });
      expect(out[0].pressure).toBeCloseTo(0.8, 5);
      expect(out[5].pressure).toBeCloseTo(0.8, 5);
      expect(out[10].pressure).toBeCloseTo(0, 4);
    });

    it('C-T1-09: symmetric forceFadeStart = 0.25, forceFadeEnd = 0.25 preserves middle plateau', () => {
      const out = applyForceFade(straight, { level: 0, forceFadeStart: 0.25, forceFadeEnd: 0.25 });
      expect(out[0].pressure).toBeCloseTo(0, 4);
      expect(out[5].pressure).toBeCloseTo(0.8, 5);
      expect(out[10].pressure).toBeCloseTo(0, 4);
    });

    it('C-T1-10: shapeOfFade smooth vs linear both rise monotonically with smooth gentler at entry', () => {
      const dense = Array.from({ length: 101 }, (_, i) => pt(i, 0, 1.0, i));
      const linearOut = applyForceFade(dense, { level: 0, forceFadeStart: 0.5, forceFadeEnd: 0, shapeOfFade: 'linear' });
      const smoothOut = applyForceFade(dense, { level: 0, forceFadeStart: 0.5, forceFadeEnd: 0, shapeOfFade: 'smooth' });
      // At u = 0.05 (10% into 0.5 fade), smoothstep(0.1) = 0.028 < linear 0.1
      expect(smoothOut[5].pressure).toBeLessThan(linearOut[5].pressure);
      expect(smoothOut[25].pressure).toBeCloseTo(0.5, 2);
    });
  });

  describe('F9: Brush Engine & JSON Preset Exchange', () => {
    it('C-T1-11: DEFAULT_BRUSH_PRESETS contains multiple categories and emits valid stamp batches', () => {
      expect(DEFAULT_BRUSH_PRESETS.length).toBeGreaterThanOrEqual(4);
      const preset = DEFAULT_BRUSH_PRESETS[0];
      const stamps = generateStampBatch([pt(0, 0, 0.8, 0), pt(100, 0, 0.8, 20)], preset, [0.1, 0.2, 0.3, 1]);
      expect(stamps.length).toBeGreaterThan(1);
      for (const s of stamps) {
        expect(s.size).toBeGreaterThan(0);
        expect(s.opacity).toBeGreaterThanOrEqual(0);
        expect(s.opacity).toBeLessThanOrEqual(1);
        expect(s.colorRgba).toHaveLength(4);
      }
    });

    it('C-T1-12: spacing 0.25 produces ~4x as many stamps as spacing 1.0 on equal stroke', () => {
      const base: BrushPreset = {
        ...DEFAULT_BRUSH_PRESETS[0],
        baseSize: 20,
        spacing: 1.0,
        scatter: 0,
      };
      const line = [pt(0, 0, 1, 0), pt(200, 0, 1, 100)];
      const sparse = generateStampBatch(line, base, [1, 1, 1, 1]);
      const dense = generateStampBatch(line, { ...base, spacing: 0.25 }, [1, 1, 1, 1]);
      expect(dense.length).toBeGreaterThanOrEqual(sparse.length * 3);
      expect(dense.length).toBeLessThanOrEqual(sparse.length * 5);
    });

    it('C-T1-13: tiltShading modulates stamp geometry/opacity when stylus tilts', () => {
      const preset: BrushPreset = {
        ...DEFAULT_BRUSH_PRESETS[0],
        baseSize: 24,
        spacing: 0.5,
        scatter: 0,
        tiltShading: true,
      };
      const flat = generateStampBatch([pt(0, 0, 0.7, 0, 0, 0), pt(50, 0, 0.7, 10, 0, 0)], preset, [0, 0, 0, 1]);
      const tilted = generateStampBatch([pt(0, 0, 0.7, 0, 60, -25), pt(50, 0, 0.7, 10, 60, -25)], preset, [0, 0, 0, 1]);

      const changed = tilted.some(
        (s, idx) =>
          Math.abs(s.size - flat[idx].size) > 1e-3 ||
          Math.abs(s.opacity - flat[idx].opacity) > 1e-3 ||
          Math.abs(s.rotation - flat[idx].rotation) > 1e-3
      );
      expect(changed).toBe(true);
    });

    it('C-T1-14: tipId, dualTipId and wetMix bind AbrBrushTip textures and smudgeMix', () => {
      const tips = new Map<string, AbrBrushTip>([
        ['tip-a', { id: 'tip-a', name: 'Primary', width: 4, height: 4, alphaMask: new Uint8Array(16).fill(255) }],
        ['tip-b', { id: 'tip-b', name: 'Dual', width: 4, height: 4, alphaMask: new Uint8Array(16).fill(128) }],
      ]);
      const preset: BrushPreset = {
        ...DEFAULT_BRUSH_PRESETS[0],
        tipId: 'tip-a',
        dualTipId: 'tip-b',
        wetMix: 0.6,
        spacing: 0.5,
      };
      const stamps = generateStampBatch([pt(0, 0, 0.8, 0), pt(40, 0, 0.8, 20)], preset, [0.5, 0.5, 0.5, 1], tips);
      expect(stamps.length).toBeGreaterThan(0);
      expect(stamps[0].tipTextureId).toBe('tip-a');
      expect(stamps[0].smudgeMix).toBeCloseTo(0.6, 5);
    });

    it('C-T1-15: exportBrushPresetJson / importBrushPresetJson round-trip and resolveBrushPreset fallback', () => {
      const custom: BrushPreset = {
        id: 'custom-ink-99',
        name: 'Custom Ink',
        category: 'ink',
        tipId: 'tip-ink',
        baseSize: 18,
        opacity: 0.9,
        spacing: 0.15,
        scatter: 0.05,
        tiltShading: true,
        wetMix: 0.12,
        pressureCurve: [0.3, 0.1, 0.7, 0.95],
        stabilizer: { level: 6, forceFadeStart: 0.2, forceFadeEnd: 0.25, method: 'real_time', mode: 'fast_strokes', shapeOfFade: 'smooth' },
      };
      const json = exportBrushPresetJson(custom);
      const parsed = importBrushPresetJson(json);
      expect(parsed).toEqual(custom);

      const resolved = resolveBrushPreset('custom-ink-99', [custom]);
      expect(resolved.id).toBe('custom-ink-99');

      const fallback = resolveBrushPreset('does-not-exist-xyz');
      expect(fallback).toBeDefined();
      expect(fallback.baseSize).toBeGreaterThan(0);
    });
  });

  describe('F10: GoPaint QuickShape Hold-to-Snap & Constraints', () => {
    it('C-T1-16: defines QUICKSHAPE_HOLD_MS = 450 and snaps straight stroke to line', () => {
      expect(QUICKSHAPE_HOLD_MS).toBe(450);
      const line = makeLineStroke(25, 22);
      const res = detectQuickShape(line, QUICKSHAPE_HOLD_MS, false);
      expect(res).not.toBeNull();
      expect(res!.kind).toBe('line');
    });

    it('C-T1-17: detects open curved C-stroke as arc', () => {
      const arcPts = Array.from({ length: 30 }, (_, i) => {
        const theta = -Math.PI * 0.4 + (i / 29) * (Math.PI * 0.8);
        return pt(200 + Math.cos(theta) * 90, 200 + Math.sin(theta) * 90, 0.8, i * 10);
      });
      const res = detectQuickShape(arcPts, 500, false);
      expect(res).not.toBeNull();
      expect(res!.kind).toBe('arc');
    });

    it('C-T1-18: detects closed loop as ellipse', () => {
      const loop = makeCircleOrEllipseStroke(48, 250, 250, 100, 60);
      const res = detectQuickShape(loop, 500, false);
      expect(res).not.toBeNull();
      expect(res!.kind).toBe('ellipse');
      if (res?.kind === 'ellipse') {
        expect(res.cx).toBeCloseTo(250, -1);
        expect(res.cy).toBeCloseTo(250, -1);
        expect(res.rx).toBeGreaterThan(40);
        expect(res.ry).toBeGreaterThan(40);
      }
    });

    it('C-T1-19: detects closed 3-corner and 4-corner strokes as polygon', () => {
      const tri = makePolygonStroke([[100, 220], [200, 80], [300, 220]], 12);
      const triRes = detectQuickShape(tri, 500, false);
      expect(triRes?.kind).toBe('polygon');
      if (triRes?.kind === 'polygon') {
        expect(triRes.vertices).toHaveLength(3);
      }

      const quad = makePolygonStroke([[100, 100], [260, 100], [260, 220], [100, 220]], 10);
      const quadRes = detectQuickShape(quad, 500, false);
      expect(quadRes?.kind).toBe('polygon');
      if (quadRes?.kind === 'polygon') {
        expect(quadRes.vertices).toHaveLength(4);
      }
    });

    it('C-T1-20: constrained = true snaps line to 15-degree increments and ellipse to circle', () => {
      const line19Deg = makeLineStroke(25, 19);
      const snappedLine = detectQuickShape(line19Deg, 500, true);
      expect(snappedLine?.kind).toBe('line');
      if (snappedLine?.kind === 'line') {
        const angleDeg = (Math.atan2(snappedLine.end[1] - snappedLine.start[1], snappedLine.end[0] - snappedLine.start[0]) * 180) / Math.PI;
        const nearest15 = Math.round(angleDeg / 15) * 15;
        expect(Math.abs(angleDeg - nearest15)).toBeLessThanOrEqual(1);
      }

      const ellipse = makeCircleOrEllipseStroke(48, 250, 250, 100, 70);
      const circle = detectQuickShape(ellipse, 500, true);
      expect(circle?.kind).toBe('ellipse');
      if (circle?.kind === 'ellipse') {
        expect(Math.abs(circle.rx - circle.ry)).toBeLessThanOrEqual(1e-3 * Math.max(circle.rx, circle.ry));
      }
    });

    it('C-T1-21: resampleQuickShape emits StylusPoint[] matching snapped shape geometry', () => {
      const pts = resampleQuickShape({ kind: 'line', start: [10, 20], end: [110, 20] }, 11, 0.65);
      expect(pts).toHaveLength(11);
      expect(pts[0].x).toBeCloseTo(10, 4);
      expect(pts[10].x).toBeCloseTo(110, 4);
      expect(pts[5].y).toBeCloseTo(20, 4);
      expect(pts[5].pressure).toBeCloseTo(0.65, 4);
    });
  });
});

describe('Tier 2 — Boundary, Corner & Negative Cases (F7–F10)', () => {
  describe('F7 Edge & Negative Cases', () => {
    it('C-T2-01: empty input [] returns [] across stabilizeStrokePoints and StrokeStabilizer', () => {
      const cfg: StabilizerConfig = { level: 5, forceFadeStart: 0, forceFadeEnd: 0 };
      expect(stabilizeStrokePoints([], cfg)).toEqual([]);
      const s = new StrokeStabilizer(cfg);
      expect(s.flush()).toEqual([]);
    });

    it('C-T2-02: single-point stroke returns 1 finite point without NaN', () => {
      const out = stabilizeStrokePoints([pt(42, 84, 0.7, 10)], { level: 10, forceFadeStart: 0, forceFadeEnd: 0 });
      expect(out).toHaveLength(1);
      expect(out[0].x).toBeCloseTo(42, 4);
      expect(out[0].y).toBeCloseTo(84, 4);
    });

    it('C-T2-03: out-of-bounds level (-5 and 99) clamps safely to [0, 10]', () => {
      const stroke = makeNoisyHorizontalStroke(15, 6);
      const negOut = stabilizeStrokePoints(stroke, { level: -5, forceFadeStart: 0, forceFadeEnd: 0 });
      expect(negOut[5].y).toBeCloseTo(stroke[5].y, 5);

      const overOut = stabilizeStrokePoints(stroke, { level: 99, forceFadeStart: 0, forceFadeEnd: 0, method: 'after' });
      expect(overOut.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      expect(yStdDev(overOut)).toBeLessThan(yStdDev(stroke));
    });

    it('C-T2-04: StrokeStabilizer.reset() isolates consecutive strokes', () => {
      const s = new StrokeStabilizer({ level: 8, forceFadeStart: 0, forceFadeEnd: 0, method: 'real_time' });
      s.pushPoint(pt(0, 0, 0.8, 0));
      s.pushPoint(pt(50, 0, 0.8, 10));
      s.flush();
      s.reset();

      const firstOfSecond = s.pushPoint(pt(1000, 1000, 0.8, 500));
      const allSecond = [...firstOfSecond, ...s.flush()];
      expect(allSecond.length).toBeGreaterThanOrEqual(1);
      expect(allSecond[0].x).toBeCloseTo(1000, 2);
      expect(allSecond[0].y).toBeCloseTo(1000, 2);
    });

    it('C-T2-05: StrokeStabilizer.updateConfig applies updated level dynamically', () => {
      const s = new StrokeStabilizer({ level: 9, forceFadeStart: 0, forceFadeEnd: 0, method: 'real_time' });
      s.updateConfig({ level: 0, forceFadeStart: 0, forceFadeEnd: 0, method: 'real_time' });
      const emitted = s.pushPoint(pt(333, 444, 0.5, 10));
      expect(emitted).toHaveLength(1);
      expect(emitted[0].x).toBeCloseTo(333, 5);
      expect(emitted[0].y).toBeCloseTo(444, 5);
    });
  });

  describe('F8 Edge & Negative Cases', () => {
    it('C-T2-06: overlap normalization when forceFadeStart + forceFadeEnd > 1 scales cleanly at midpoint', () => {
      const dense = Array.from({ length: 21 }, (_, i) => pt(i * 10, 0, 1.0, i));
      const out = applyForceFade(dense, { level: 0, forceFadeStart: 0.8, forceFadeEnd: 0.8, shapeOfFade: 'linear' });
      for (const p of out) {
        expect(Number.isFinite(p.pressure)).toBe(true);
        expect(p.pressure).toBeGreaterThanOrEqual(0);
        expect(p.pressure).toBeLessThanOrEqual(1);
      }
      // Midpoint at index 10 should be peak (1.0) and endpoints 0
      expect(out[0].pressure).toBeCloseTo(0, 4);
      expect(out[10].pressure).toBeCloseTo(1.0, 3);
      expect(out[20].pressure).toBeCloseTo(0, 4);
      expect(out[5].pressure).toBeCloseTo(out[15].pressure, 3);
    });

    it('C-T2-07: zero-length stroke (all identical coordinates) produces finite pressures with no NaN', () => {
      const zeroLen = [pt(100, 100, 0.8, 0), pt(100, 100, 0.8, 10), pt(100, 100, 0.8, 20)];
      const out = applyForceFade(zeroLen, { level: 0, forceFadeStart: 0.3, forceFadeEnd: 0.3 });
      expect(out).toHaveLength(3);
      for (const p of out) {
        expect(Number.isFinite(p.pressure)).toBe(true);
        expect(p.pressure).toBeGreaterThanOrEqual(0);
        expect(p.pressure).toBeLessThanOrEqual(1);
      }
    });

    it('C-T2-08: negative forceFadeStart / forceFadeEnd values clamp cleanly to >= 0', () => {
      const line = [pt(0, 0, 0.7, 0), pt(50, 0, 0.7, 10), pt(100, 0, 0.7, 20)];
      const out = applyForceFade(line, { level: 0, forceFadeStart: -0.4, forceFadeEnd: -0.2 });
      out.forEach((p) => expect(p.pressure).toBeCloseTo(0.7, 5));
    });

    it('C-T2-09: empty [] returns [] in applyForceFade', () => {
      expect(applyForceFade([], { level: 0, forceFadeStart: 0.3, forceFadeEnd: 0.3 })).toEqual([]);
    });

    it('C-T2-10: single point returns finite pressure in [0, 1]', () => {
      const out = applyForceFade([pt(50, 50, 0.9, 0)], { level: 0, forceFadeStart: 0.5, forceFadeEnd: 0.5 });
      expect(out).toHaveLength(1);
      expect(Number.isFinite(out[0].pressure)).toBe(true);
      expect(out[0].pressure).toBeGreaterThanOrEqual(0);
      expect(out[0].pressure).toBeLessThanOrEqual(1);
    });
  });

  describe('F9 Edge & Negative Cases', () => {
    it('C-T2-11: spacing <= 0 clamps safely so generateStampBatch never loops infinitely', () => {
      const preset: BrushPreset = { ...DEFAULT_BRUSH_PRESETS[0], baseSize: 20, spacing: 0 };
      const stamps = generateStampBatch([pt(0, 0, 0.8, 0), pt(20, 0, 0.8, 10)], preset, [1, 0, 0, 1]);
      expect(stamps.length).toBeGreaterThan(0);
      expect(stamps.length).toBeLessThan(1000);
    });

    it('C-T2-12: empty points [] returns [] and single active point emits 1 dab', () => {
      const preset = DEFAULT_BRUSH_PRESETS[0];
      expect(generateStampBatch([], preset, [1, 1, 1, 1])).toEqual([]);
      const single = generateStampBatch([pt(50, 60, 0.8, 0)], preset, [1, 1, 1, 1]);
      expect(single).toHaveLength(1);
      expect(single[0].x).toBeCloseTo(50, 4);
      expect(single[0].y).toBeCloseTo(60, 4);
    });

    it('C-T2-13: scatter = 0 places all stamps strictly along chord with zero perpendicular deviation', () => {
      const preset: BrushPreset = { ...DEFAULT_BRUSH_PRESETS[0], baseSize: 16, spacing: 0.25, scatter: 0 };
      const stamps = generateStampBatch([pt(0, 75, 0.8, 0), pt(120, 75, 0.8, 40)], preset, [0, 0, 0, 1]);
      expect(stamps.length).toBeGreaterThan(5);
      for (const s of stamps) {
        expect(s.y).toBeCloseTo(75, 4);
      }
    });

    it('C-T2-14: importBrushPresetJson throws descriptive Error on malformed or incomplete JSON', () => {
      expect(() => importBrushPresetJson('{not valid json')).toThrow();
      expect(() => importBrushPresetJson('{"bad": true}')).toThrow();
    });

    it('C-T2-15: missing tipId in tips Map falls back gracefully without throwing', () => {
      const preset: BrushPreset = { ...DEFAULT_BRUSH_PRESETS[0], tipId: 'nonexistent-tip', dualTipId: 'also-missing' };
      const emptyTips = new Map<string, AbrBrushTip>();
      const stamps = generateStampBatch([pt(0, 0, 0.8, 0), pt(40, 0, 0.8, 10)], preset, [1, 1, 1, 1], emptyTips);
      expect(stamps.length).toBeGreaterThan(0);
      expect(stamps[0].tipTextureId).toBeUndefined();
    });
  });

  describe('F10 Edge & Negative Cases', () => {
    it('C-T2-16: holdDurationMs = 449 (< QUICKSHAPE_HOLD_MS = 450) returns null even on perfect circle', () => {
      const circle = makeCircleOrEllipseStroke(40, 200, 200, 60, 60);
      expect(detectQuickShape(circle, QUICKSHAPE_HOLD_MS - 1, false)).toBeNull();
    });

    it('C-T2-17: fewer than 2 points returns null regardless of holdDurationMs', () => {
      expect(detectQuickShape([], 600)).toBeNull();
      expect(detectQuickShape([pt(100, 100, 0.8, 0)], 600)).toBeNull();
    });

    it('C-T2-18: zero-length tap (all identical coordinates) returns null', () => {
      const tap = [pt(100, 100, 0.8, 0), pt(100, 100, 0.8, 10), pt(100, 100, 0.8, 20)];
      expect(detectQuickShape(tap, 600)).toBeNull();
    });

    it('C-T2-19: chaotic squiggle does not throw or emit NaN coordinates', () => {
      const squiggle = Array.from({ length: 30 }, (_, i) =>
        pt(100 + Math.sin(i * 1.9) * 80, 100 + Math.cos(i * 2.7) * 70, 0.7, i * 10)
      );
      const res: QuickShapeResult = detectQuickShape(squiggle, 550);
      if (res !== null) {
        const pts = resampleQuickShape(res, 16);
        expect(pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      } else {
        expect(res).toBeNull();
      }
    });

    it('C-T2-20: resampleQuickShape handles sampleCount <= 1 safely without NaN', () => {
      const ptsZero = resampleQuickShape({ kind: 'line', start: [0, 0], end: [100, 0] }, 0);
      expect(ptsZero.length).toBeGreaterThanOrEqual(1);
      expect(ptsZero.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
    });
  });
});

describe('Tier 3 — Cross-Feature Pairwise Combinations (F7–F10)', () => {
  it('C-T3-01 (F7 × F8): Stabilizer + overlap-normalized Force Fade preserves finite tapered stroke', () => {
    const noisy = makeNoisyHorizontalStroke(30, 10);
    const stabilized = stabilizeStrokePoints(noisy, { level: 7, forceFadeStart: 0.7, forceFadeEnd: 0.7, method: 'after' });
    const faded = applyForceFade(stabilized, { level: 7, forceFadeStart: 0.7, forceFadeEnd: 0.7, shapeOfFade: 'smooth' });
    expect(yStdDev(faded)).toBeLessThan(0.5 * yStdDev(noisy));
    expect(faded[0].pressure).toBeCloseTo(0, 3);
    expect(faded[faded.length - 1].pressure).toBeCloseTo(0, 3);
    expect(faded.every((p) => Number.isFinite(p.pressure) && p.pressure >= 0 && p.pressure <= 1)).toBe(true);
  });

  it('C-T3-02 (F7 × F10): Stabilizer removes hand tremor before QuickShape detects line', () => {
    const jitteredLine = makeLineStroke(30, 15).map((p, i) => ({
      ...p,
      y: p.y + (i % 2 === 0 ? 4 : -4),
    }));
    const clean = stabilizeStrokePoints(jitteredLine, { level: 8, forceFadeStart: 0, forceFadeEnd: 0, method: 'after' });
    const shape = detectQuickShape(clean, 480, true);
    expect(shape?.kind).toBe('line');
  });

  it('C-T3-03 (F8 × F9): Force Fade taper modulates BrushEngine stamp opacities/sizes across stroke', () => {
    const line = Array.from({ length: 15 }, (_, i) => pt(i * 15, 100, 1.0, i * 10));
    const faded = applyForceFade(line, { level: 0, forceFadeStart: 0.35, forceFadeEnd: 0.35 });
    const preset: BrushPreset = { ...DEFAULT_BRUSH_PRESETS[0], baseSize: 20, spacing: 0.5, scatter: 0 };
    const stamps = generateStampBatch(faded, preset, [0, 0, 0, 1]);
    expect(stamps.length).toBeGreaterThan(5);
    const mid = stamps[Math.floor(stamps.length / 2)];
    expect(mid.size).toBeGreaterThan(stamps[0].size);
    expect(mid.size).toBeGreaterThan(stamps[stamps.length - 1].size);
  });

  it('C-T3-04 (F9 × F10): QuickShape ellipse resampled into BrushEngine produces evenly spaced closed stamp loop', () => {
    const rawEllipse = makeCircleOrEllipseStroke(40, 300, 300, 90, 50);
    const shape = detectQuickShape(rawEllipse, 500, false);
    expect(shape?.kind).toBe('ellipse');
    const resampled = resampleQuickShape(shape!, 48, 0.75);
    const stamps = generateStampBatch(resampled, DEFAULT_BRUSH_PRESETS[0], [0.2, 0.4, 0.8, 1]);
    expect(stamps.length).toBeGreaterThan(10);
    expect(stamps.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y) && s.size > 0)).toBe(true);
  });
});

describe('Tier 4 — Real-World Calligraphic Inking & QuickShape Diagramming Scenarios', () => {
  it('C-T4-01: Calligraphic Inking & Dual-Brush Watercolor Preset Round-Trip', () => {
    const tips = new Map<string, AbrBrushTip>([
      ['abr-foliage', { id: 'abr-foliage', name: 'Foliage', width: 8, height: 8, alphaMask: new Uint8Array(64).fill(210) }],
      ['abr-grain', { id: 'abr-grain', name: 'Paper Grain', width: 8, height: 8, alphaMask: new Uint8Array(64).fill(140) }],
    ]);
    const preset: BrushPreset = {
      id: 'watercolor-calligraphy',
      name: 'Watercolor Calligraphy',
      category: 'watercolor',
      tipId: 'abr-foliage',
      dualTipId: 'abr-grain',
      baseSize: 28,
      opacity: 0.88,
      spacing: 0.25,
      scatter: 0.08,
      tiltShading: true,
      wetMix: 0.45,
      pressureCurve: [0.3, 0, 0.2, 1],
      stabilizer: {
        level: 7,
        forceFadeStart: 0.6,
        forceFadeEnd: 0.6,
        method: 'real_time',
        mode: 'fast_strokes',
        shapeOfFade: 'smooth',
      },
    };

    const reimported = importBrushPresetJson(exportBrushPresetJson(preset));
    expect(reimported).toEqual(preset);

    const stabilizer = new StrokeStabilizer(reimported.stabilizer);
    const rawStroke = Array.from({ length: 24 }, (_, i) =>
      pt(50 + i * 12, 200 + Math.sin(i * 0.6) * 8, 0.65, i * 8, 28, -14)
    );
    const streamed: StylusPoint[] = [];
    for (const sample of rawStroke) {
      streamed.push(...stabilizer.pushPoint(sample));
    }
    streamed.push(...stabilizer.flush());

    const tapered = applyForceFade(streamed, reimported.stabilizer);
    const batch = generateStampBatch(tapered, reimported, [0.1, 0.5, 0.7, 1], tips);

    expect(batch.length).toBeGreaterThan(10);
    expect(batch[0].tipTextureId).toBe('abr-foliage');
    expect(batch[0].smudgeMix).toBeCloseTo(0.45, 5);
    expect(batch.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y) && s.size > 0 && s.opacity >= 0 && s.opacity <= 1)).toBe(true);
  });

  it('C-T4-02: Architectural QuickShape Diagramming Session (line, arc, constrained circle & square + Force Fade)', () => {
    const rawWall = makeLineStroke(25, 4); // slightly tilted near 0 deg
    const snappedWall = detectQuickShape(rawWall, 460, true);
    expect(snappedWall?.kind).toBe('line');

    const rawRing = makeCircleOrEllipseStroke(48, 400, 400, 110, 92);
    const snappedRing = detectQuickShape(rawRing, 500, true);
    expect(snappedRing?.kind).toBe('ellipse');
    if (snappedRing?.kind === 'ellipse') {
      expect(Math.abs(snappedRing.rx - snappedRing.ry)).toBeLessThanOrEqual(1e-3 * Math.max(snappedRing.rx, snappedRing.ry));
    }

    const rawBox = makePolygonStroke([[100, 100], [220, 104], [218, 220], [102, 218]], 10);
    const snappedBox = detectQuickShape(rawBox, 520, false);
    expect(snappedBox?.kind).toBe('polygon');

    const resampled = resampleQuickShape(snappedWall!, 24, 0.85);
    const faded = applyForceFade(resampled, { level: 0, forceFadeStart: 0.15, forceFadeEnd: 0.15, shapeOfFade: 'smooth' });
    const stamps = generateStampBatch(faded, DEFAULT_BRUSH_PRESETS[0], [0.9, 0.9, 0.95, 1]);
    expect(stamps.length).toBeGreaterThan(5);
    expect(stamps.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y))).toBe(true);
  });
});
