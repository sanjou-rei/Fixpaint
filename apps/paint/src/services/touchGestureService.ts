import {
  Mat3, Vec2, vec2, vec2Add, vec2Cross, vec2Distance, vec2Dot, vec2Length, vec2Scale, vec2Sub,
} from '@studio/core';
import type { GestureAction } from '../types/inputAndCanvasTypes';
import type { PointerEventLike } from './pointerInputService';

export const EYEDROPPER_HOLD_MS = 400;
const MAX_TAP_DURATION_MS = 300;
const MAX_TAP_MOVE_PX = 15;
const MAX_EYEDROPPER_MOVE_PX = 12;
const COINCIDENT_DIST_PX = 1e-4;
const MIN_VIEWPORT_SCALE = 0.05;
const MAX_VIEWPORT_SCALE = 32;

interface ActiveTouch { id: number; startX: number; startY: number; x: number; y: number; downTime: number; }
interface PairSnapshot { idA: number; idB: number; pA: Vec2; pB: Vec2; }

function isTouchEvent(event: PointerEventLike): boolean {
  return event.pointerType.toLowerCase() === 'touch';
}

function finiteOrZero(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

export class TouchGestureTracker {
  private viewportMatrix: Mat3;
  private activeTouches = new Map<number, ActiveTouch>();
  private maxFingerCount = 0;
  private episodeStartTime = 0;
  private tapDisqualified = false;
  private eyedropperTriggered = false;
  private eyedropperCancelled = false;
  private pairSnapshot: PairSnapshot | null = null;

  constructor(initialMatrix?: Mat3) {
    this.viewportMatrix = initialMatrix ? initialMatrix.clone() : Mat3.identity();
  }

  handlePointerDown(event: PointerEventLike, palmSuppressed: boolean): GestureAction[] {
    if (!isTouchEvent(event)) return [];
    if (palmSuppressed) { this.disqualifyEpisode(); return []; }

    const time = finiteOrZero(event.timeStamp);
    const x = finiteOrZero(event.clientX);
    const y = finiteOrZero(event.clientY);

    if (this.activeTouches.size === 0) {
      this.episodeStartTime = time;
      this.maxFingerCount = 0;
      this.tapDisqualified = false;
      this.eyedropperTriggered = false;
      this.eyedropperCancelled = false;
    }

    this.activeTouches.set(event.pointerId, { id: event.pointerId, startX: x, startY: y, x, y, downTime: time });
    this.maxFingerCount = Math.max(this.maxFingerCount, this.activeTouches.size);
    if (this.activeTouches.size > 1) {
      this.eyedropperCancelled = true;
      this.eyedropperTriggered = false;
    }
    if (this.activeTouches.size > 4) this.tapDisqualified = true;
    this.pairSnapshot = this.activeTouches.size === 2 && this.maxFingerCount === 2 ? this.buildPairSnapshot() : null;
    return [];
  }

  handlePointerMove(event: PointerEventLike, palmSuppressed: boolean): GestureAction[] {
    if (!isTouchEvent(event)) return [];
    const touch = this.activeTouches.get(event.pointerId);
    if (!touch) return [];

    touch.x = finiteOrZero(event.clientX);
    touch.y = finiteOrZero(event.clientY);
    if (palmSuppressed) { this.disqualifyEpisode(); this.pairSnapshot = null; return []; }

    const moveDist = vec2Distance(vec2(touch.startX, touch.startY), vec2(touch.x, touch.y));
    if (moveDist > MAX_TAP_MOVE_PX) this.tapDisqualified = true;
    if (!this.eyedropperTriggered && moveDist > MAX_EYEDROPPER_MOVE_PX) this.eyedropperCancelled = true;

    if (this.eyedropperTriggered && !this.eyedropperCancelled && this.activeTouches.size === 1) {
      return [{ type: 'eyedropper', x: touch.x, y: touch.y }];
    }
    if (this.activeTouches.size === 2 && this.maxFingerCount === 2) {
      if (!this.pairSnapshot) { this.pairSnapshot = this.buildPairSnapshot(); return []; }
      if (this.applyTwoFingerTransform()) {
        this.tapDisqualified = true;
        return [{ type: 'transform', matrix: [...this.viewportMatrix.elements] }];
      }
    }
    return [];
  }

  handlePointerUp(event: PointerEventLike, palmSuppressed: boolean): GestureAction[] {
    if (!isTouchEvent(event) || !this.activeTouches.has(event.pointerId)) return [];
    this.activeTouches.delete(event.pointerId);
    this.pairSnapshot = this.activeTouches.size === 2 && this.maxFingerCount === 2 ? this.buildPairSnapshot() : null;

    if (palmSuppressed) {
      this.disqualifyEpisode();
      if (this.activeTouches.size === 0) this.resetEpisode();
      return [];
    }

    const actions: GestureAction[] = [];
    if (this.activeTouches.size === 0) {
      const duration = finiteOrZero(event.timeStamp) - this.episodeStartTime;
      if (!this.tapDisqualified && duration >= 0 && duration <= MAX_TAP_DURATION_MS) {
        if (this.maxFingerCount === 2) actions.push({ type: 'undo' });
        else if (this.maxFingerCount === 3) actions.push({ type: 'redo' });
        else if (this.maxFingerCount === 4) actions.push({ type: 'toggleFullscreen' });
      }
      this.resetEpisode();
    }
    return actions;
  }

  handlePointerCancel(event: PointerEventLike): void {
    if (!isTouchEvent(event)) return;
    this.activeTouches.delete(event.pointerId);
    this.disqualifyEpisode();
    this.pairSnapshot = this.activeTouches.size === 2 && this.maxFingerCount === 2 ? this.buildPairSnapshot() : null;
    if (this.activeTouches.size === 0) this.resetEpisode();
  }

  pollTimers(nowMs: number, palmSuppressed: boolean): GestureAction[] {
    if (palmSuppressed) { this.disqualifyEpisode(); return []; }
    if (
      this.activeTouches.size === 1 &&
      this.maxFingerCount === 1 &&
      !this.eyedropperCancelled &&
      !this.eyedropperTriggered &&
      Number.isFinite(nowMs)
    ) {
      const touch = this.activeTouches.values().next().value as ActiveTouch | undefined;
      if (touch && nowMs - touch.downTime >= EYEDROPPER_HOLD_MS) {
        this.eyedropperTriggered = true;
        this.tapDisqualified = true;
        return [{ type: 'eyedropper', x: touch.x, y: touch.y }];
      }
    }
    return [];
  }

  getViewportMatrix(): Mat3 {
    return this.viewportMatrix.clone();
  }

  setViewportMatrix(matrix: Mat3): void {
    if (matrix.elements.every(Number.isFinite) && matrix.invert() !== null) {
      this.viewportMatrix = matrix.clone();
    }
  }

  reset(): void {
    this.viewportMatrix = Mat3.identity();
    this.activeTouches.clear();
    this.pairSnapshot = null;
    this.resetEpisode();
  }

  private disqualifyEpisode(): void {
    this.tapDisqualified = true;
    this.eyedropperCancelled = true;
    this.eyedropperTriggered = false;
  }

  private resetEpisode(): void {
    this.maxFingerCount = 0;
    this.episodeStartTime = 0;
    this.tapDisqualified = false;
    this.eyedropperTriggered = false;
    this.eyedropperCancelled = false;
  }

  private buildPairSnapshot(): PairSnapshot | null {
    if (this.activeTouches.size !== 2) return null;
    const [a, b] = Array.from(this.activeTouches.values());
    return { idA: a.id, idB: b.id, pA: vec2(a.x, a.y), pB: vec2(b.x, b.y) };
  }

  private applyTwoFingerTransform(): boolean {
    const snap = this.pairSnapshot;
    if (!snap) return false;
    const tA = this.activeTouches.get(snap.idA);
    const tB = this.activeTouches.get(snap.idB);
    if (!tA || !tB) { this.pairSnapshot = this.buildPairSnapshot(); return false; }

    const currA = vec2(tA.x, tA.y);
    const currB = vec2(tB.x, tB.y);
    const prevMid = vec2Scale(vec2Add(snap.pA, snap.pB), 0.5);
    const currMid = vec2Scale(vec2Add(currA, currB), 0.5);
    const prevVec = vec2Sub(snap.pB, snap.pA);
    const currVec = vec2Sub(currB, currA);
    const prevDist = vec2Length(prevVec);
    const currDist = vec2Length(currVec);

    let deltaMat: Mat3;
    if (prevDist < COINCIDENT_DIST_PX || currDist < COINCIDENT_DIST_PX) {
      const delta = vec2Sub(currMid, prevMid);
      deltaMat = Mat3.translation(delta.x, delta.y);
    } else {
      const rawScale = currDist / prevDist;
      const sx = Math.hypot(this.viewportMatrix.a, this.viewportMatrix.b);
      const sy = Math.hypot(this.viewportMatrix.c, this.viewportMatrix.d);
      const maxAxisScale = Math.max(sx, sy);
      const minAxisScale = Math.min(sx, sy);
      let ds = rawScale;
      if (rawScale < 1 && (minAxisScale > 1e-6 || maxAxisScale > 1e-6)) {
        ds = Math.max(ds, Math.min(1, MIN_VIEWPORT_SCALE / (minAxisScale > 1e-6 ? minAxisScale : maxAxisScale)));
      }
      if (maxAxisScale > 1e-6) ds = Math.min(ds, MAX_VIEWPORT_SCALE / maxAxisScale);
      const dAngle = Math.atan2(vec2Cross(prevVec, currVec), vec2Dot(prevVec, currVec));
      deltaMat = Mat3.compose(currMid, dAngle, { x: ds, y: ds }, prevMid);
    }

    this.pairSnapshot = { idA: snap.idA, idB: snap.idB, pA: currA, pB: currB };
    const nextMat = deltaMat.multiply(this.viewportMatrix);
    if (!nextMat.elements.every(Number.isFinite) || nextMat.invert() === null || deltaMat.equals(Mat3.identity(), 1e-7)) {
      return false;
    }
    this.viewportMatrix = nextMat;
    return true;
  }
}
