import { ProjectDefinition } from '@studio/core/model/types';
import { Canvas2DRenderer } from '../renderer/canvas2d';
import { OfflineRenderOptions } from './types';
import { createExportCanvas } from './canvasFactory';

/**
 * Deterministic offline frame-by-frame renderer for Alight Motion Replica projects.
 *
 * Renders complete compositions at discrete frame intervals evaluating all
 * animated transforms, keyframes, effects, and masking without dropped frames.
 */
export class OfflineRenderer {
  private project: ProjectDefinition;

  constructor(project: ProjectDefinition) {
    if (!project) {
      throw new Error('ProjectDefinition must be provided to OfflineRenderer');
    }
    this.project = project;
  }

  /**
   * Deterministically renders a single frame at frameIndex.
   *
   * @param frameIndex Exact discrete frame index to evaluate and rasterize.
   * @param options Optional overrides for resolution (width/height) and fps.
   * @returns Rendered HTMLCanvasElement containing the composited frame.
   */
  public renderFrame(frameIndex: number, options?: OfflineRenderOptions): HTMLCanvasElement {
    const width = options?.width ?? this.project.width;
    const height = options?.height ?? this.project.height;

    const canvas = createExportCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context from export canvas');
    }

    const renderer = new Canvas2DRenderer(ctx as CanvasRenderingContext2D, width, height);

    // If export dimensions differ from project resolution, apply coordinate scale
    if (width !== this.project.width || height !== this.project.height) {
      ctx.save();
      const scaleX = width / this.project.width;
      const scaleY = height / this.project.height;
      ctx.scale(scaleX, scaleY);
      renderer.renderProjectAtFrame(this.project, frameIndex);
      ctx.restore();
    } else {
      renderer.renderProjectAtFrame(this.project, frameIndex);
    }

    return canvas;
  }

  /**
   * Steps through the project deterministically frame-by-frame from startFrame to endFrame,
   * reporting progress through options.onProgress.
   *
   * @param options Configuration for frame range, dimensions, and progress callback.
   * @returns Array of rendered HTMLCanvasElement frames in chronological order.
   */
  public async renderFrames(options?: OfflineRenderOptions): Promise<HTMLCanvasElement[]> {
    const startFrame = options?.startFrame ?? 0;
    const endFrame = options?.endFrame ?? (this.project.totalFrames > 0 ? this.project.totalFrames - 1 : 0);
    const totalFrames = Math.max(0, endFrame - startFrame + 1);
    const onProgress = options?.onProgress;

    const frames: HTMLCanvasElement[] = [];

    if (totalFrames === 0) {
      return frames;
    }

    // Initial progress notification
    if (onProgress) {
      onProgress({
        currentFrame: startFrame,
        totalFrames,
        percentage: 0,
        status: 'rendering',
      });
    }

    for (let f = startFrame; f <= endFrame; f++) {
      const frameCanvas = this.renderFrame(f, options);
      frames.push(frameCanvas);

      const frameNumber = f - startFrame + 1;
      const percentage = Math.min(100, Math.round((frameNumber / totalFrames) * 100));

      if (onProgress) {
        onProgress({
          currentFrame: f,
          totalFrames,
          percentage,
          status: f === endFrame ? 'completed' : 'rendering',
        });
      }

      // Asynchronous event loop yield to prevent blocking UI / allow progress dispatch
      if (typeof setImmediate === 'function') {
        await new Promise((resolve) => setImmediate(resolve));
      } else {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return frames;
  }
}
