import { CubicBezierSolver, evaluateCubicBezier } from '@studio/core';
import type { StylusPoint, StylusTelemetry } from '../types/inputAndCanvasTypes';

export const PALM_REJECTION_MS = 180;

const DEFAULT_CURVE: [number, number, number, number] = [0, 0, 1, 1];
const MAX_SAMPLE_INTERVALS = 20;
const MAX_VALID_INTERVAL_MS = 250;
const REJECTION_STATUS_WINDOW_MS = 1000;

export interface PointerEventLike {
  pointerId: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  timeStamp: number;
  getCoalescedEvents?: () => PointerEventLike[];
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function normalizePointerType(raw: string): 'pen' | 'touch' | 'mouse' {
  const lower = raw.toLowerCase();
  return lower === 'pen' || lower === 'touch' || lower === 'mouse' ? lower : 'mouse';
}

function sanitizeCurve(curve?: readonly [number, number, number, number]): [number, number, number, number] {
  if (!curve) return [...DEFAULT_CURVE];
  const [x1, y1, x2, y2] = curve;
  return [x1, y1, x2, y2].every(Number.isFinite) ? [x1, y1, x2, y2] : [...DEFAULT_CURVE];
}

function solveWithCurve(pressure: number, solver: CubicBezierSolver): number {
  const p = Number.isFinite(pressure) ? clamp(pressure, 0, 1) : 0;
  if (solver.x1 === solver.y1 && solver.x2 === solver.y2) return p;
  return clamp(solver.solve(p), 0, 1);
}

export function mapPressureWithCurve(pressure: number, curve: [number, number, number, number]): number {
  const p = Number.isFinite(pressure) ? clamp(pressure, 0, 1) : 0;
  const safe = sanitizeCurve(curve);
  const cx1 = clamp(safe[0], 0, 0.95);
  const cx2 = clamp(safe[2], 0.05, 1);
  if (cx1 === safe[1] && cx2 === safe[3]) return p;
  return clamp(evaluateCubicBezier(safe, p), 0, 1);
}

function buildStylusPoint(
  sample: PointerEventLike,
  fallback: PointerEventLike,
  curve?: [number, number, number, number],
  solver?: CubicBezierSolver,
  forceZeroPressure = false
): StylusPoint {
  const rawP = sample.pressure === undefined
    ? (forceZeroPressure ? 0 : 0.5)
    : Number.isFinite(sample.pressure) ? clamp(sample.pressure, 0, 1) : 0;
  const pressure = forceZeroPressure
    ? 0
    : solver ? solveWithCurve(rawP, solver) : curve ? mapPressureWithCurve(rawP, curve) : rawP;

  return {
    x: Number.isFinite(sample.clientX) ? sample.clientX : finiteOrZero(fallback.clientX),
    y: Number.isFinite(sample.clientY) ? sample.clientY : finiteOrZero(fallback.clientY),
    pressure,
    tiltX: sample.tiltX !== undefined && Number.isFinite(sample.tiltX) ? clamp(sample.tiltX, -90, 90) : 0,
    tiltY: sample.tiltY !== undefined && Number.isFinite(sample.tiltY) ? clamp(sample.tiltY, -90, 90) : 0,
    timestamp: Number.isFinite(sample.timeStamp) ? sample.timeStamp : finiteOrZero(fallback.timeStamp),
    pointerType: normalizePointerType(sample.pointerType || fallback.pointerType),
  };
}

export function extractStylusPoints(
  event: PointerEventLike,
  curve?: [number, number, number, number]
): StylusPoint[] {
  const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : null;
  const source = Array.isArray(coalesced) && coalesced.length > 0 ? coalesced : [event];
  return source.map((sample) => buildStylusPoint(sample, event, curve));
}

export class PointerInputTracker {
  private curve: [number, number, number, number];
  private solver: CubicBezierSolver;
  private activePenId: number | null = null;
  private activePointerId: number | null = null;
  private lastPenTimestamp: number | null = null;
  private lastRejectedTimestamp: number | null = null;
  private suppressedTouchIds = new Set<number>();
  private palmRejectedCount = 0;
  private latestPoint: StylusPoint | null = null;
  private coalescedCount = 0;
  private recentIntervalsMs: number[] = [];
  private lastSampleTimestamp: number | null = null;

  constructor(pressureCurve: [number, number, number, number] = DEFAULT_CURVE) {
    this.curve = sanitizeCurve(pressureCurve);
    this.solver = new CubicBezierSolver(...this.curve);
  }

  setPressureCurve(curve: [number, number, number, number]): void {
    this.curve = sanitizeCurve(curve);
    this.solver = new CubicBezierSolver(...this.curve);
  }

  isTouchSuppressed(nowMs: number): boolean {
    if (this.activePenId !== null) return true;
    if (this.lastPenTimestamp === null || !Number.isFinite(nowMs)) return false;
    return nowMs >= this.lastPenTimestamp && nowMs - this.lastPenTimestamp < PALM_REJECTION_MS;
  }

  handlePointerDown(event: PointerEventLike): { accepted: boolean; points: StylusPoint[]; rejectedReason?: string } {
    const pointerType = normalizePointerType(event.pointerType);
    if (pointerType === 'touch' && this.isTouchSuppressed(event.timeStamp)) {
      this.recordTouchRejection(event.pointerId, event.timeStamp);
      return { accepted: false, points: [], rejectedReason: 'palm-rejection' };
    }
    this.lastRejectedTimestamp = null;
    if (pointerType === 'pen') this.activePenId = event.pointerId;
    this.activePointerId = event.pointerId;
    return { accepted: true, points: this.processSamples(event, false, pointerType === 'pen') };
  }

  handlePointerMove(event: PointerEventLike): { accepted: boolean; isHover: boolean; points: StylusPoint[] } {
    const pointerType = normalizePointerType(event.pointerType);
    if (
      pointerType === 'touch' &&
      (this.suppressedTouchIds.has(event.pointerId) || this.isTouchSuppressed(event.timeStamp))
    ) {
      this.recordTouchRejection(event.pointerId, event.timeStamp);
      return { accepted: false, isHover: false, points: [] };
    }
    const isPressed = pointerType === 'pen' ? this.activePenId === event.pointerId : this.activePointerId === event.pointerId;
    const isHover = !isPressed && (event.pressure === undefined || event.pressure <= 0);
    if (pointerType !== 'pen' || !isHover) this.lastRejectedTimestamp = null;
    return { accepted: true, isHover, points: this.processSamples(event, isHover, pointerType === 'pen' && !isHover) };
  }

  handlePointerUp(event: PointerEventLike): { accepted: boolean; points: StylusPoint[] } {
    const pointerType = normalizePointerType(event.pointerType);
    if (pointerType === 'touch') {
      const wasSuppressed = this.suppressedTouchIds.delete(event.pointerId);
      if (wasSuppressed || this.isTouchSuppressed(event.timeStamp)) {
        this.recordTouchRejection(event.pointerId, event.timeStamp, false);
        return { accepted: false, points: [] };
      }
    }
    this.lastRejectedTimestamp = null;
    if (pointerType === 'pen' && this.activePenId === event.pointerId) this.activePenId = null;
    if (this.activePointerId === event.pointerId) this.activePointerId = null;
    return { accepted: true, points: this.processSamples(event, event.pressure === undefined, pointerType === 'pen') };
  }

  handlePointerCancel(event: PointerEventLike): void {
    const pointerType = normalizePointerType(event.pointerType);
    this.suppressedTouchIds.delete(event.pointerId);
    if (pointerType === 'pen' && this.activePenId === event.pointerId) {
      this.activePenId = null;
      if (Number.isFinite(event.timeStamp)) this.lastPenTimestamp = event.timeStamp;
    }
    if (this.activePointerId === event.pointerId) this.activePointerId = null;
  }

  getTelemetry(nowMs?: number): StylusTelemetry {
    const refTime = nowMs ?? this.lastRejectedTimestamp ?? this.lastPenTimestamp ?? 0;
    const rejDelta = this.lastRejectedTimestamp !== null ? refTime - this.lastRejectedTimestamp : -1;
    let status: StylusTelemetry['status'] = 'waiting';
    if (
      this.lastRejectedTimestamp !== null &&
      (this.lastPenTimestamp === null || this.lastRejectedTimestamp >= this.lastPenTimestamp) &&
      0 <= rejDelta && rejDelta <= REJECTION_STATUS_WINDOW_MS
    ) {
      status = 'touch-rejected';
    } else if (this.activePenId !== null || (nowMs !== undefined && this.isTouchSuppressed(nowMs))) {
      status = 'pen-active';
    }

    return {
      latestPoint: this.latestPoint ? { ...this.latestPoint } : null,
      coalescedCount: this.coalescedCount,
      sampleRateHz: this.computeSampleRateHz(),
      palmRejectedCount: this.palmRejectedCount,
      status,
    };
  }

  reset(): void {
    this.activePenId = null;
    this.activePointerId = null;
    this.lastPenTimestamp = null;
    this.lastRejectedTimestamp = null;
    this.suppressedTouchIds.clear();
    this.palmRejectedCount = 0;
    this.latestPoint = null;
    this.coalescedCount = 0;
    this.recentIntervalsMs = [];
    this.lastSampleTimestamp = null;
  }

  private recordTouchRejection(pointerId: number, timeStamp: number, trackId = true): void {
    this.palmRejectedCount += 1;
    if (trackId) this.suppressedTouchIds.add(pointerId);
    if (Number.isFinite(timeStamp)) this.lastRejectedTimestamp = timeStamp;
  }

  private processSamples(event: PointerEventLike, forceZeroPressure: boolean, updatePenTimestamp: boolean): StylusPoint[] {
    const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : null;
    const source = Array.isArray(coalesced) && coalesced.length > 0 ? coalesced : [event];
    const points = source.map((s) => buildStylusPoint(s, event, this.curve, this.solver, forceZeroPressure));
    this.coalescedCount = points.length;
    let latestFinite = false;
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const finiteTs = Number.isFinite(source[i].timeStamp) || Number.isFinite(event.timeStamp);
      if (finiteTs && this.lastSampleTimestamp !== null) {
        const dt = point.timestamp - this.lastSampleTimestamp;
        if (dt > 0 && dt <= MAX_VALID_INTERVAL_MS) {
          this.recentIntervalsMs.push(dt);
          if (this.recentIntervalsMs.length > MAX_SAMPLE_INTERVALS) this.recentIntervalsMs.shift();
        }
      }
      if (finiteTs) this.lastSampleTimestamp = point.timestamp;
      this.latestPoint = point;
      latestFinite = finiteTs;
    }
    const latest = points[points.length - 1];
    if (updatePenTimestamp && latestFinite && Number.isFinite(latest.timestamp)) {
      this.lastPenTimestamp = latest.timestamp;
    }
    return points;
  }

  private computeSampleRateHz(): number {
    if (this.recentIntervalsMs.length === 0) return 0;
    let sum = 0;
    for (const dt of this.recentIntervalsMs) sum += dt;
    const avg = sum / this.recentIntervalsMs.length;
    return avg > 0 ? Math.round(1000 / avg) : 0;
  }
}
