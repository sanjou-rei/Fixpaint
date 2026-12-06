/**
 * High-precision timeline clock for animation synchronization
 */
export class TimelineClock {
  private lastTime = 0;
  private running = false;
  private rafId: number | null = null;
  private onTick: (deltaTimeSeconds: number) => void;

  constructor(onTick: (deltaTimeSeconds: number) => void) {
    this.onTick = onTick;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const loop = (now: number) => {
      if (!this.running) return;
      const deltaMs = now - this.lastTime;
      this.lastTime = now;
      const deltaSec = Math.min(0.2, deltaMs / 1000.0); // clamp max delta to prevent spiral

      this.onTick(deltaSec);

      if (typeof requestAnimationFrame !== 'undefined') {
        this.rafId = requestAnimationFrame(loop);
      }
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(loop);
    }
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }
}
