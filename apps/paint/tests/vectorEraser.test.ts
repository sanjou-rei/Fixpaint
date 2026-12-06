import { describe, it, expect } from 'vitest';
import { VectorLayer } from '../src/services/vectorLayerService';
import {
  correctLineWidth,
  eraseAt,
  intersectSegments2D,
} from '../src/services/vectorEraserService';

describe('VectorLayer and VectorEraserService', () => {
  it('computes 2D segment-segment intersection accurately and ignores parallel lines', () => {
    const hit = intersectSegments2D(0, 0, 100, 100, 0, 100, 100, 0);
    expect(hit).not.toBeNull();
    expect(hit!.x).toBeCloseTo(50, 5);
    expect(hit!.y).toBeCloseTo(50, 5);
    expect(hit!.tA).toBeCloseTo(0.5, 5);
    expect(hit!.tB).toBeCloseTo(0.5, 5);

    const parallel = intersectSegments2D(0, 0, 100, 0, 0, 20, 100, 20);
    expect(parallel).toBeNull();
  });

  it('intersection erase on one arm of an X removes only that arm up to exact crossing (±0.5px)', () => {
    const layer = new VectorLayer();
    const strokeA = layer.addStroke(
      [
        { x: 0, y: 0, pressure: 1 },
        { x: 100, y: 100, pressure: 1 },
      ],
      'gpen',
      '#111111',
      6,
    );
    const strokeB = layer.addStroke(
      [
        { x: 0, y: 100, pressure: 1 },
        { x: 100, y: 0, pressure: 1 },
      ],
      'gpen',
      '#222222',
      6,
    );

    // Erase top-left arm of strokeA at (20, 20)
    const res = eraseAt(layer, 20, 20, 10, 'intersection');
    expect(res.removedIds).toEqual([]);
    expect(res.modifiedIds.length).toBe(1);

    const strokes = layer.getStrokes();
    expect(strokes.length).toBe(2);

    // Intersecting strokeB is completely untouched
    const untouchedB = layer.getStroke(strokeB.id);
    expect(untouchedB).not.toBeNull();
    expect(untouchedB!.points).toEqual(strokeB.points);

    // Remaining arm of strokeA starts at exact crossing (50, 50) ±0.5px and ends at (100, 100)
    const remainingA = layer.getStroke(res.modifiedIds[0]);
    expect(remainingA).not.toBeNull();
    expect(remainingA!.id).not.toBe(strokeA.id);
    expect(remainingA!.points[0].x).toBeCloseTo(50, 1);
    expect(remainingA!.points[0].y).toBeCloseTo(50, 1);
    expect(Math.abs(remainingA!.points[0].x - 50)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(remainingA!.points[0].y - 50)).toBeLessThanOrEqual(0.5);
    const lastPt = remainingA!.points[remainingA!.points.length - 1];
    expect(lastPt.x).toBeCloseTo(100, 5);
    expect(lastPt.y).toBeCloseTo(100, 5);
  });

  it('intersection erase removes middle segment between two crossings and preserves both outer arms', () => {
    const layer = new VectorLayer();
    const main = layer.addStroke(
      [
        { x: 0, y: 50, pressure: 0.5 },
        { x: 120, y: 50, pressure: 1.5 },
      ],
      'ink',
      '#000000',
      10,
    );
    layer.addStroke(
      [
        { x: 40, y: 0, pressure: 1 },
        { x: 40, y: 100, pressure: 1 },
      ],
      'ink',
      '#000000',
      4,
    );
    layer.addStroke(
      [
        { x: 80, y: 0, pressure: 1 },
        { x: 80, y: 100, pressure: 1 },
      ],
      'ink',
      '#000000',
      4,
    );

    const res = eraseAt(layer, 60, 50, 6, 'intersection');
    expect(res.modifiedIds.length).toBe(2);
    expect(layer.getStroke(main.id)).toBeNull();

    const leftArm = layer.getStroke(res.modifiedIds[0])!;
    const rightArm = layer.getStroke(res.modifiedIds[1])!;
    expect(leftArm.points[0].x).toBeCloseTo(0, 4);
    expect(leftArm.points[leftArm.points.length - 1].x).toBeCloseTo(40, 2);
    expect(rightArm.points[0].x).toBeCloseTo(80, 2);
    expect(rightArm.points[rightArm.points.length - 1].x).toBeCloseTo(120, 4);
  });

  it('wholeStroke erase removes hit stroke completely while preserving others', () => {
    const layer = new VectorLayer();
    const s1 = layer.addStroke(
      [
        { x: 10, y: 10, pressure: 1 },
        { x: 90, y: 10, pressure: 1 },
      ],
      'pencil',
      '#111111',
      4,
    );
    const s2 = layer.addStroke(
      [
        { x: 10, y: 80, pressure: 1 },
        { x: 90, y: 80, pressure: 1 },
      ],
      'pencil',
      '#111111',
      4,
    );

    const res = eraseAt(layer, 50, 10, 8, 'wholeStroke');
    expect(res.removedIds).toEqual([s1.id]);
    expect(res.modifiedIds).toEqual([]);
    expect(layer.getStroke(s1.id)).toBeNull();
    expect(layer.getStroke(s2.id)).not.toBeNull();
  });

  it('segment erase removes points within radius and splits surviving runs >= 2 points', () => {
    const layer = new VectorLayer();
    const s = layer.addStroke(
      [
        { x: 0, y: 0, pressure: 1 },
        { x: 25, y: 0, pressure: 1 },
        { x: 50, y: 0, pressure: 1 },
        { x: 75, y: 0, pressure: 1 },
        { x: 100, y: 0, pressure: 1 },
      ],
      'marker',
      '#ff0000',
      4,
    );

    const res = eraseAt(layer, 50, 0, 10, 'segment');
    expect(res.removedIds).toEqual([]);
    expect(res.modifiedIds.length).toBe(2);
    expect(layer.getStroke(s.id)).toBeNull();

    const first = layer.getStroke(res.modifiedIds[0])!;
    const second = layer.getStroke(res.modifiedIds[1])!;
    expect(first.points.map((p) => p.x)).toEqual([0, 25]);
    expect(second.points.map((p) => p.x)).toEqual([75, 100]);
  });

  it('supports swapBrush, pressure-clamped addStroke, hitTest, and correctLineWidth', () => {
    const layer = new VectorLayer();
    const s = layer.addStroke(
      [
        { x: 0, y: 0, pressure: 0.01 }, // clamped to 0.05 -> width = max(0.5, 10 * 0.05) = 0.5
        { x: 50, y: 0, pressure: 1.0 }, // width = 10
        { x: 100, y: 0, pressure: 3.0 }, // clamped to 1.5 -> width = 15
      ],
      'round_pen',
      '#abcdef',
      10,
    );

    expect(s.points[0].width).toBeCloseTo(0.5, 5);
    expect(s.points[1].width).toBeCloseTo(10, 5);
    expect(s.points[2].width).toBeCloseTo(15, 5);

    expect(layer.hitTest(25, 2, 4)?.id).toBe(s.id);
    expect(layer.hitTest(25, 40, 4)).toBeNull();

    expect(layer.swapBrush(s.id, 'textured_charcoal')).toBe(true);
    expect(layer.getStroke(s.id)?.brushPresetId).toBe('textured_charcoal');

    // Scale widths near (50, 0) within radius 10 (only middle point hits)
    const count = correctLineWidth(layer, 50, 0, 10, 30);
    expect(count).toBe(1);
    // 10 * 30 = 300 -> clamped to 200
    expect(s.points[1].width).toBe(200);
    // Lower clamp check
    const countMin = correctLineWidth(layer, 0, 0, 5, 0.1);
    expect(countMin).toBe(1);
    expect(s.points[0].width).toBe(0.5);
  });
});
