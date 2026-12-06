import { Mat3 } from '@studio/core/math/mat3';
import {
  StyleDefinition,
  ProjectDefinition,
  LayerDefinition,
  PathCommand,
  TextLayout,
} from '@studio/core/model/types';

/**
 * Unified Abstract Renderer Interface
 * Supports both HTML5 Canvas 2D rasterization and headless test verification.
 */
export interface IRenderer {
  clear(color: string): void;
  save(): void;
  restore(): void;
  applyTransform(matrix: Mat3): void;
  setOpacity(opacity: number): void;
  drawRectangle(x: number, y: number, w: number, h: number, style: StyleDefinition, cornerRadius?: number): void;
  drawCircle(cx: number, cy: number, r: number, style: StyleDefinition): void;
  drawEllipse(cx: number, cy: number, rx: number, ry: number, style: StyleDefinition): void;
  drawStar(cx: number, cy: number, points: number, outerR: number, innerR: number, style: StyleDefinition): void;
  drawPolygon(cx: number, cy: number, points: number, radius: number, style: StyleDefinition): void;
  drawPath(commands: PathCommand[], style: StyleDefinition): void;
  drawText(layout: TextLayout, style: StyleDefinition): void;
  renderLayer(layer: LayerDefinition, frame: number, worldMatrix?: Mat3): void;
  renderProjectAtFrame(project: ProjectDefinition, frame: number): void;
}
