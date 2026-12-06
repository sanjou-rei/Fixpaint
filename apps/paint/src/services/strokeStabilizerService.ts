import type { StabilizerConfig } from '../types/brushEngineTypes';
import type { StylusPoint } from '../types/inputAndCanvasTypes';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function applyForceFade(
  points: ReadonlyArray<StylusPoint>,
  config: StabilizerConfig
): StylusPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const p = points[0];
    return [{ ...p, pressure: clamp(finiteOr(p.pressure, 0), 0, 1) }];
  }

  let startFrac = clamp(finiteOr(config.forceFadeStart, 0), 0, 1);
  let endFrac = clamp(finiteOr(config.forceFadeEnd, 0), 0, 1);
  if (startFrac + endFrac > 1) {
    const sum = startFrac + endFrac;
    startFrac /= sum;
    endFrac /= sum;
  }

  const cumDist = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const seg = Math.hypot(dx, dy);
    cumDist[i] = cumDist[i - 1] + (Number.isFinite(seg) ? seg : 0);
  }
  const totalLen = cumDist[points.length - 1];
  const isLinear = config.shapeOfFade === 'linear';

  return points.map((pt, idx) => {
    const baseP = clamp(finiteOr(pt.pressure, 0.5), 0, 1);
    if (totalLen <= 1e-6 || (startFrac <= 0 && endFrac <= 0)) {
      return { ...pt, pressure: baseP };
    }
    const u = cumDist[idx] / totalLen;
    let fade = 1;
    if (startFrac > 0 && u < startFrac) {
      const t = u / startFrac;
      fade = Math.min(fade, isLinear ? t : smoothstep01(t));
    }
    if (endFrac > 0 && 1 - u < endFrac) {
      const t = (1 - u) / endFrac;
      fade = Math.min(fade, isLinear ? t : smoothstep01(t));
    }
    return { ...pt, pressure: clamp(baseP * fade, 0, 1) };
  });
}

function smoothRealTimeWindow(points: ReadonlyArray<StylusPoint>, config: StabilizerConfig): StylusPoint[] {
  const level = clamp(finiteOr(config.level, 0), 0, 10);
  if (level <= 0 || points.length <= 2) return points.map((p) => ({ ...p }));

  const passes = Math.max(1, Math.round(level * 2));
  let cur = points.map((p) => ({ ...p }));

  for (let pass = 0; pass < passes; pass++) {
    const next = cur.map((p) => ({ ...p }));
    for (let i = 1; i < cur.length - 1; i++) {
      let blend = 1;
      if (config.mode === 'fast_strokes') {
        const dt = Math.max(1, cur[i].timestamp - cur[i - 1].timestamp);
        const speed = Math.hypot(cur[i].x - cur[i - 1].x, cur[i].y - cur[i - 1].y) / dt;
        blend = clamp(1 / (1 + speed * 0.25), 0.3, 1);
      }
      const avgX = cur[i - 1].x * 0.25 + cur[i].x * 0.5 + cur[i + 1].x * 0.25;
      const avgY = cur[i - 1].y * 0.25 + cur[i].y * 0.5 + cur[i + 1].y * 0.25;
      const avgP = cur[i - 1].pressure * 0.25 + cur[i].pressure * 0.5 + cur[i + 1].pressure * 0.25;
      next[i].x = cur[i].x + (avgX - cur[i].x) * blend;
      next[i].y = cur[i].y + (avgY - cur[i].y) * blend;
      next[i].pressure = cur[i].pressure + (avgP - cur[i].pressure) * blend;
    }
    cur = next;
  }
  return cur;
}

function smoothAfter(points: ReadonlyArray<StylusPoint>, config: StabilizerConfig): StylusPoint[] {
  const level = clamp(finiteOr(config.level, 0), 0, 10);
  if (level <= 0 || points.length <= 2) return points.map((p) => ({ ...p }));

  const alpha = clamp(level / 10, 0.1, 1);
  const passes = 2;
  let cur = points.map((p) => ({ ...p }));

  for (let pass = 0; pass < passes; pass++) {
    const next = cur.map((p) => ({ ...p }));
    for (let i = 1; i < cur.length - 1; i++) {
      const avgX = cur[i - 1].x * 0.25 + cur[i].x * 0.5 + cur[i + 1].x * 0.25;
      const avgY = cur[i - 1].y * 0.25 + cur[i].y * 0.5 + cur[i + 1].y * 0.25;
      next[i].x = cur[i].x + (avgX - cur[i].x) * alpha;
      next[i].y = cur[i].y + (avgY - cur[i].y) * alpha;
    }
    cur = next;
  }
  return cur;
}

export function stabilizeStrokePoints(
  points: ReadonlyArray<StylusPoint>,
  config: StabilizerConfig
): StylusPoint[] {
  if (points.length === 0) return [];
  const smoothed =
    config.method === 'after' ? smoothAfter(points, config) : smoothRealTimeWindow(points, config);
  return applyForceFade(smoothed, config);
}

export class StrokeStabilizer {
  private config: StabilizerConfig;
  private rawPoints: StylusPoint[] = [];
  private sx = 0;
  private sy = 0;
  private sp = 0;
  private hasState = false;

  constructor(config: StabilizerConfig) {
    this.config = { ...config };
  }

  updateConfig(config: StabilizerConfig): void {
    this.config = { ...config };
  }

  reset(): void {
    this.rawPoints = [];
    this.hasState = false;
  }

  pushPoint(point: StylusPoint): StylusPoint[] {
    this.rawPoints.push({ ...point });
    const level = clamp(finiteOr(this.config.level, 0), 0, 10);
    if (level <= 0 || this.config.method === 'after') {
      return [{ ...point }];
    }
    if (!this.hasState) {
      this.sx = point.x;
      this.sy = point.y;
      this.sp = point.pressure;
      this.hasState = true;
      return [{ ...point }];
    }
    const alpha = 1 - (level / 10) * 0.84;
    this.sx += (point.x - this.sx) * alpha;
    this.sy += (point.y - this.sy) * alpha;
    this.sp += (point.pressure - this.sp) * Math.max(alpha, 0.35);
    return [{ ...point, x: this.sx, y: this.sy, pressure: this.sp }];
  }

  flush(): StylusPoint[] {
    if (this.rawPoints.length === 0) return [];
    const last = this.rawPoints[this.rawPoints.length - 1];
    let result: StylusPoint[];
    if (this.config.method === 'after') {
      result = stabilizeStrokePoints(this.rawPoints, this.config);
    } else {
      const catchUp: StylusPoint[] = [];
      const steps = 4;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        catchUp.push({
          ...last,
          x: this.sx + (last.x - this.sx) * t,
          y: this.sy + (last.y - this.sy) * t,
          pressure: this.sp + (last.pressure - this.sp) * t,
        });
      }
      result = applyForceFade(catchUp, this.config);
    }
    this.reset();
    return result;
  }
}
