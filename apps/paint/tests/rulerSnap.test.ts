import { describe, it, expect } from 'vitest';
import type { RulerConfig } from '../src/types/vectorAndRulerTypes';
import { expandSymmetryPoints, snapToPerspective } from '../src/services/rulerSnapService';

function makeConfig(overrides: Partial<RulerConfig> = {}): RulerConfig {
  return {
    mode: 'none',
    divisions: 6,
    vanishingPoints: [
      [500, 300],
      [100, 300],
      [300, 50],
    ],
    symmetryAxis: { x1: 300, y1: 0, x2: 300, y2: 600 },
    ...overrides,
  };
}

describe('rulerSnapService', () => {
  it('returns original point/current in none mode', () => {
    const cfg = makeConfig({ mode: 'none' });
    const pt = { x: 123, y: 456 };
    expect(expandSymmetryPoints(pt, cfg, [300, 300])).toEqual([pt]);
    expect(snapToPerspective({ x: 10, y: 10 }, pt, cfg)).toEqual(pt);
  });

  it('mirrors accurately across vertical and diagonal symmetry axes', () => {
    const verticalCfg = makeConfig({
      mode: 'symmetry',
      symmetryAxis: { x1: 300, y1: 0, x2: 300, y2: 600 },
    });
    const mirroredV = expandSymmetryPoints({ x: 220, y: 150 }, verticalCfg, [300, 300]);
    expect(mirroredV).toHaveLength(2);
    expect(mirroredV[0]).toEqual({ x: 220, y: 150 });
    expect(mirroredV[1].x).toBeCloseTo(380, 5);
    expect(mirroredV[1].y).toBeCloseTo(150, 5);

    // Diagonal line y = x
    const diagCfg = makeConfig({
      mode: 'symmetry',
      symmetryAxis: { x1: 0, y1: 0, x2: 100, y2: 100 },
    });
    const mirroredD = expandSymmetryPoints({ x: 40, y: 10 }, diagCfg, [50, 50]);
    expect(mirroredD[1].x).toBeCloseTo(10, 5);
    expect(mirroredD[1].y).toBeCloseTo(40, 5);
  });

  it('produces 6-fold radial points spaced 60 degrees apart around center', () => {
    const cfg = makeConfig({ mode: 'radial', divisions: 6 });
    const center: [number, number] = [300, 300];
    const pts = expandSymmetryPoints({ x: 400, y: 300 }, cfg, center);

    expect(pts).toHaveLength(6);
    for (let k = 0; k < 6; k++) {
      const expectedAngle = (k * Math.PI) / 3;
      const dx = pts[k].x - center[0];
      const dy = pts[k].y - center[1];
      expect(Math.hypot(dx, dy)).toBeCloseTo(100, 5);
      expect(dx).toBeCloseTo(100 * Math.cos(expectedAngle), 5);
      expect(dy).toBeCloseTo(100 * Math.sin(expectedAngle), 5);
    }
  });

  it('produces 2N points in kaleidoscope mode', () => {
    const cfg5 = makeConfig({ mode: 'kaleidoscope', divisions: 5 });
    const pts5 = expandSymmetryPoints({ x: 350, y: 270 }, cfg5, [300, 300]);
    expect(pts5).toHaveLength(10);

    const cfg6 = makeConfig({ mode: 'kaleidoscope', divisions: 6 });
    const pts6 = expandSymmetryPoints({ x: 360, y: 280 }, cfg6, [300, 300]);
    expect(pts6).toHaveLength(12);
    // All points preserve exact radial distance from center
    const r0 = Math.hypot(360 - 300, 280 - 300);
    for (const p of pts6) {
      expect(Math.hypot(p.x - 300, p.y - 300)).toBeCloseTo(r0, 5);
    }
  });

  it('snaps onto vanishing point, horizontal, or vertical axes in perspective1', () => {
    const cfg = makeConfig({
      mode: 'perspective1',
      vanishingPoints: [[500, 300]],
    });

    // Near horizontal drag from (100, 100)
    const snappedH = snapToPerspective({ x: 100, y: 100 }, { x: 220, y: 106 }, cfg);
    expect(snappedH.x).toBeCloseTo(220, 5);
    expect(snappedH.y).toBeCloseTo(100, 5);

    // Near vertical drag from (100, 100)
    const snappedV = snapToPerspective({ x: 100, y: 100 }, { x: 104, y: 240 }, cfg);
    expect(snappedV.x).toBeCloseTo(100, 5);
    expect(snappedV.y).toBeCloseTo(240, 5);

    // Drag aligned toward VP (500, 300) from (100, 100): direction = (400, 200) -> slope 0.5
    const snappedVP = snapToPerspective({ x: 100, y: 100 }, { x: 182, y: 138 }, cfg);
    // Projected point must lie exactly on line through (100,100) and (500,300): (y-100)/(x-100) = 0.5
    expect((snappedVP.y - 100) / (snappedVP.x - 100)).toBeCloseTo(0.5, 5);
  });

  it('snaps onto VP1, VP2, or vertical axis in perspective2', () => {
    const cfg = makeConfig({
      mode: 'perspective2',
      vanishingPoints: [
        [600, 200],
        [0, 200],
      ],
    });
    const start = { x: 300, y: 400 };
    // Direction toward VP2 (0, 200) is (-300, -200), normalized (-3/sqrt(13), -2/sqrt(13))
    const snappedVP2 = snapToPerspective(start, { x: 152, y: 298 }, cfg);
    expect((snappedVP2.y - start.y) / (snappedVP2.x - start.x)).toBeCloseTo(2 / 3, 5);

    // Vertical drag snaps strictly to vertical axis
    const snappedVert = snapToPerspective(start, { x: 303, y: 250 }, cfg);
    expect(snappedVert.x).toBeCloseTo(300, 5);
    expect(snappedVert.y).toBeCloseTo(250, 5);
  });

  it('snaps onto VP3 in perspective3 and handles zero-length drag', () => {
    const cfg = makeConfig({
      mode: 'perspective3',
      vanishingPoints: [
        [600, 300],
        [0, 300],
        [300, 0],
      ],
    });
    const start = { x: 200, y: 400 };
    // Direction toward VP3 (300, 0) is (100, -400) -> dx/dy = -0.25
    const snappedVP3 = snapToPerspective(start, { x: 226, y: 302 }, cfg);
    expect((snappedVP3.x - start.x) / (snappedVP3.y - start.y)).toBeCloseTo(-0.25, 5);

    expect(snapToPerspective(start, start, cfg)).toEqual(start);
  });
});
