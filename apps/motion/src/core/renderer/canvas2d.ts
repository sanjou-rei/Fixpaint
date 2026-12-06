import { Mat3 } from '@studio/core/math/mat3';
import {
  StyleDefinition,
  ProjectDefinition,
  LayerDefinition,
  PathCommand,
  TextLayout,
} from '@studio/core/model/types';
import { evaluateTransform } from '@studio/core/animation/interpolator';
import { toCanvasCompositeOperation } from '@studio/core/blending/blend';
import { evaluateEffects } from '@studio/core/effects/evaluator';
import {
  buildCanvasFilterString,
  applyCanvasShadowEffects,
} from '@studio/core/effects/canvasEffects';
import { prepareRenderPipeline, resolveLayerRenderState } from './cameraPipeline';
import { layoutText } from '../text/layout';
import { evaluateTextAnimators } from '../text/animator';
import { convertLumaToAlpha } from '@studio/core/masking/compositor';
import { IRenderer } from './irenderer';

export class Canvas2DRenderer implements IRenderer {
  private ctx: CanvasRenderingContext2D;
  public width: number;
  public height: number;
  private targetOffscreen: { canvas: any; ctx: CanvasRenderingContext2D } | null = null;
  private matteOffscreen: { canvas: any; ctx: CanvasRenderingContext2D } | null = null;

  constructor(ctx: CanvasRenderingContext2D, width: number, height: number) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
  }

  private createOffscreen(width: number, height: number): { canvas: any; ctx: CanvasRenderingContext2D } | null {
    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
        if (ctx) return { canvas, ctx };
      } catch {
        // Fallback
      }
    }
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) return { canvas, ctx };
      } catch {
        // Fallback
      }
    }
    return null;
  }

  private getOrCreateOffscreenBuffers(width: number, height: number): {
    target: { canvas: any; ctx: CanvasRenderingContext2D } | null;
    matte: { canvas: any; ctx: CanvasRenderingContext2D } | null;
  } {
    if (!this.targetOffscreen || this.targetOffscreen.canvas.width !== width || this.targetOffscreen.canvas.height !== height) {
      this.targetOffscreen = this.createOffscreen(width, height);
    }
    if (!this.matteOffscreen || this.matteOffscreen.canvas.width !== width || this.matteOffscreen.canvas.height !== height) {
      this.matteOffscreen = this.createOffscreen(width, height);
    }
    return { target: this.targetOffscreen, matte: this.matteOffscreen };
  }

  setContext(ctx: CanvasRenderingContext2D, width?: number, height?: number): void {
    this.ctx = ctx;
    if (width !== undefined) this.width = width;
    if (height !== undefined) this.height = height;
  }

  clear(color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  save(): void {
    this.ctx.save();
  }

  restore(): void {
    this.ctx.restore();
  }

  applyTransform(matrix: Mat3): void {
    this.ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  }

  setOpacity(opacity: number): void {
    this.ctx.globalAlpha = Math.max(0.0, Math.min(1.0, opacity));
  }

  private applyStyle(style: StyleDefinition): void {
    const ctx = this.ctx;
    if (style.lineCap) ctx.lineCap = style.lineCap;
    if (style.lineJoin) ctx.lineJoin = style.lineJoin;
    if (style.miterLimit !== undefined) ctx.miterLimit = style.miterLimit;
    if (style.strokeWidth !== undefined) ctx.lineWidth = style.strokeWidth;

    if (style.dashArray !== undefined && typeof ctx.setLineDash === 'function') {
      ctx.setLineDash(style.dashArray);
    }
    if (style.dashOffset !== undefined) {
      ctx.lineDashOffset = style.dashOffset;
    }

    if (style.fill) {
      ctx.fillStyle = style.fill;
      ctx.fill();
    }
    if (style.stroke && style.strokeWidth > 0) {
      ctx.strokeStyle = style.stroke;
      ctx.stroke();
    }
  }

  drawRectangle(
    x: number,
    y: number,
    w: number,
    h: number,
    style: StyleDefinition,
    cornerRadius = 0
  ): void {
    const ctx = this.ctx;
    const halfW = w / 2;
    const halfH = h / 2;
    const left = x - halfW;
    const top = y - halfH;

    ctx.beginPath();
    if (cornerRadius > 0 && typeof ctx.roundRect === 'function') {
      ctx.roundRect(left, top, w, h, cornerRadius);
    } else if (cornerRadius > 0) {
      const r = Math.min(cornerRadius, halfW, halfH);
      ctx.moveTo(left + r, top);
      ctx.lineTo(left + w - r, top);
      ctx.arcTo(left + w, top, left + w, top + r, r);
      ctx.lineTo(left + w, top + h - r);
      ctx.arcTo(left + w, top + h, left + w - r, top + h, r);
      ctx.lineTo(left + r, top + h);
      ctx.arcTo(left, top + h, left, top + h - r, r);
      ctx.lineTo(left, top + r);
      ctx.arcTo(left, top, left + r, top, r);
      ctx.closePath();
    } else {
      ctx.rect(left, top, w, h);
    }
    this.applyStyle(style);
  }

  drawCircle(cx: number, cy: number, r: number, style: StyleDefinition): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2);
    ctx.closePath();
    this.applyStyle(style);
  }

  drawEllipse(cx: number, cy: number, rx: number, ry: number, style: StyleDefinition): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
    ctx.closePath();
    this.applyStyle(style);
  }

  drawStar(
    cx: number,
    cy: number,
    points: number,
    outerR: number,
    innerR: number,
    style: StyleDefinition
  ): void {
    const ctx = this.ctx;
    const safePoints = Number.isFinite(points) ? Math.max(3, Math.floor(points)) : 3;
    const totalVertices = safePoints * 2;
    const step = Math.PI / safePoints;

    ctx.beginPath();
    for (let i = 0; i < totalVertices; i++) {
      const radius = i % 2 === 0 ? outerR : innerR;
      const angle = -Math.PI / 2 + i * step;
      const vx = cx + radius * Math.cos(angle);
      const vy = cy + radius * Math.sin(angle);
      if (i === 0) {
        ctx.moveTo(vx, vy);
      } else {
        ctx.lineTo(vx, vy);
      }
    }
    ctx.closePath();
    this.applyStyle(style);
  }

  drawPolygon(cx: number, cy: number, points: number, radius: number, style: StyleDefinition): void {
    const ctx = this.ctx;
    const safePoints = Number.isFinite(points) ? Math.max(3, Math.floor(points)) : 3;
    const step = (Math.PI * 2) / safePoints;

    ctx.beginPath();
    for (let i = 0; i < safePoints; i++) {
      const angle = -Math.PI / 2 + i * step;
      const vx = cx + radius * Math.cos(angle);
      const vy = cy + radius * Math.sin(angle);
      if (i === 0) {
        ctx.moveTo(vx, vy);
      } else {
        ctx.lineTo(vx, vy);
      }
    }
    ctx.closePath();
    this.applyStyle(style);
  }

  drawPath(commands: PathCommand[], style: StyleDefinition): void {
    const ctx = this.ctx;
    ctx.beginPath();
    for (const cmd of commands) {
      switch (cmd.type) {
        case 'M':
          if (cmd.points && cmd.points.length > 0) {
            ctx.moveTo(cmd.points[0].x, cmd.points[0].y);
          } else if ((cmd as any).x !== undefined && (cmd as any).y !== undefined) {
            ctx.moveTo((cmd as any).x, (cmd as any).y);
          }
          break;
        case 'L':
          if (cmd.points && cmd.points.length > 0) {
            ctx.lineTo(cmd.points[0].x, cmd.points[0].y);
          } else if ((cmd as any).x !== undefined && (cmd as any).y !== undefined) {
            ctx.lineTo((cmd as any).x, (cmd as any).y);
          }
          break;
        case 'C':
          if (cmd.points && cmd.points.length >= 3) {
            ctx.bezierCurveTo(
              cmd.points[0].x,
              cmd.points[0].y,
              cmd.points[1].x,
              cmd.points[1].y,
              cmd.points[2].x,
              cmd.points[2].y
            );
          } else if ((cmd as any).cp1x !== undefined) {
            ctx.bezierCurveTo(
              (cmd as any).cp1x,
              (cmd as any).cp1y,
              (cmd as any).cp2x,
              (cmd as any).cp2y,
              (cmd as any).x,
              (cmd as any).y
            );
          }
          break;
        case 'Q':
          if (cmd.points && cmd.points.length >= 2) {
            ctx.quadraticCurveTo(
              cmd.points[0].x,
              cmd.points[0].y,
              cmd.points[1].x,
              cmd.points[1].y
            );
          } else if ((cmd as any).cpx !== undefined) {
            ctx.quadraticCurveTo(
              (cmd as any).cpx,
              (cmd as any).cpy,
              (cmd as any).x,
              (cmd as any).y
            );
          }
          break;
        case 'Z':
          ctx.closePath();
          break;
      }
    }
    this.applyStyle(style);
  }

  drawText(layout: TextLayout, style: StyleDefinition): void {
    const ctx = this.ctx;
    const fontStyle = (layout as any).fontStyle || 'normal';
    const fontWeight = (layout as any).fontWeight || 'normal';
    const fontSize = (layout as any).fontSize || 16;
    const fontFamily = (layout as any).fontFamily || 'sans-serif';
    ctx.font = (layout as any).font || `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;

    for (const glyph of layout.glyphs) {
      this.save();
      this.applyTransform(glyph.matrix);
      this.setOpacity(Math.max(0, Math.min(1, ctx.globalAlpha * glyph.opacity)));

      if (style.fill) {
        ctx.fillStyle = style.fill;
        ctx.fillText(glyph.char, glyph.basePosition.x, glyph.basePosition.y);
      }
      if (style.stroke && style.strokeWidth > 0) {
        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = style.strokeWidth;
        if (style.lineCap) ctx.lineCap = style.lineCap;
        if (style.lineJoin) ctx.lineJoin = style.lineJoin;
        if (style.miterLimit !== undefined) ctx.miterLimit = style.miterLimit;
        ctx.strokeText(glyph.char, glyph.basePosition.x, glyph.basePosition.y);
      }
      this.restore();
    }
  }

  renderLayer(layer: LayerDefinition, frame: number, worldMatrix?: Mat3, dofBlur?: number): void {
    if (layer.visible === false) return;
    const start = layer.startFrame ?? 0;
    const end = layer.endFrame ?? Infinity;
    if (frame < start || frame > end) return;

    const resolved = evaluateTransform(layer.transform, frame);
    if (resolved.opacity <= 0.0) return;

    this.save();
    const finalMatrix = worldMatrix ?? resolved.matrix;
    this.applyTransform(finalMatrix);
    this.setOpacity(resolved.opacity);

    if (layer.blendMode) {
      this.ctx.globalCompositeOperation = toCanvasCompositeOperation(layer.blendMode);
    }

    if (layer.effects && layer.effects.length > 0) {
      const resolvedEffects = evaluateEffects(layer.effects, frame);
      let filterStr = buildCanvasFilterString(resolvedEffects);
      if (dofBlur && dofBlur > 0) {
        filterStr = filterStr !== 'none'
          ? `blur(${dofBlur.toFixed(2)}px) ${filterStr}`
          : `blur(${dofBlur.toFixed(2)}px)`;
      }
      if (filterStr !== 'none') {
        this.ctx.filter = filterStr;
      }
      applyCanvasShadowEffects(this.ctx, resolvedEffects);
    } else if (dofBlur && dofBlur > 0) {
      this.ctx.filter = `blur(${dofBlur.toFixed(2)}px)`;
    }

    if (layer.shape) {
      switch (layer.shape.type) {
        case 'rectangle':
          this.drawRectangle(
            0,
            0,
            layer.shape.width,
            layer.shape.height,
            layer.style,
            layer.shape.cornerRadius
          );
          break;
        case 'circle':
          this.drawCircle(0, 0, layer.shape.radius, layer.style);
          break;
        case 'ellipse':
          this.drawEllipse(0, 0, layer.shape.radiusX, layer.shape.radiusY, layer.style);
          break;
        case 'star':
          this.drawStar(
            0,
            0,
            layer.shape.points,
            layer.shape.outerRadius,
            layer.shape.innerRadius,
            layer.style
          );
          break;
        case 'polygon':
          this.drawPolygon(0, 0, layer.shape.points, layer.shape.radius, layer.style);
          break;
        case 'path':
          this.drawPath(layer.shape.commands, layer.style);
          break;
      }
    } else if (layer.text || layer.type === 'text') {
      const textDef = layer.text;
      if (textDef) {
        const layout = layoutText(textDef);
        const animators = textDef.animators ?? textDef.rangeAnimators;
        const evaluatedGlyphs = animators && animators.length > 0
          ? evaluateTextAnimators(layout.glyphs, animators, frame)
          : layout.glyphs;
        this.drawText({ ...layout, glyphs: evaluatedGlyphs }, layer.style);
      }
    }

    this.restore();
  }

  renderProjectAtFrame(project: ProjectDefinition, frame: number): void {
    this.clear(project.backgroundColor);

    const { sortedLayers, consumedLayerIds, worldTransforms, camera } =
      prepareRenderPipeline(project, frame, this.width, this.height);

    const { target: targetBuffer, matte: matteBuffer } = this.getOrCreateOffscreenBuffers(
      this.width,
      this.height
    );

    for (let i = 0; i < sortedLayers.length; i++) {
      const layer = sortedLayers[i];
      if (consumedLayerIds.has(layer.id)) continue;

      const { matrix: effectiveMatrix, dofBlur } = resolveLayerRenderState(
        layer,
        camera,
        worldTransforms.get(layer.id),
        frame,
        this.width,
        this.height
      );

      // Check for matte masking
      if (layer.matte && layer.matte.type !== 'none' && targetBuffer && matteBuffer) {
        let sourceLayer: LayerDefinition | undefined;
        if (layer.matte.matteLayerId) {
          sourceLayer = project.layers.find((l) => l.id === layer.matte!.matteLayerId);
        } else if (i > 0) {
          sourceLayer = sortedLayers[i - 1];
        }

        const sourceState = sourceLayer
          ? resolveLayerRenderState(sourceLayer, camera, worldTransforms.get(sourceLayer.id), frame, this.width, this.height)
          : undefined;

        // Clear target offscreen buffer
        targetBuffer.ctx.save();
        targetBuffer.ctx.setTransform(1, 0, 0, 1, 0, 0);
        targetBuffer.ctx.clearRect(0, 0, this.width, this.height);
        targetBuffer.ctx.restore();

        // Clear matte offscreen buffer
        matteBuffer.ctx.save();
        matteBuffer.ctx.setTransform(1, 0, 0, 1, 0, 0);
        matteBuffer.ctx.clearRect(0, 0, this.width, this.height);
        matteBuffer.ctx.restore();

        // 1. Render target layer to target offscreen buffer
        const targetRenderer = new Canvas2DRenderer(targetBuffer.ctx, this.width, this.height);
        targetRenderer.renderLayer(layer, frame, effectiveMatrix);

        // 2. Render matte source layer to matte offscreen buffer
        if (sourceLayer && sourceState) {
          const matteRenderer = new Canvas2DRenderer(matteBuffer.ctx, this.width, this.height);
          matteRenderer.renderLayer(sourceLayer, frame, sourceState.matrix);
        }

        // 3. For luma modes, convert RGB luminance to alpha channel
        if (layer.matte.type === 'luma' || layer.matte.type === 'luma-inverted') {
          if (
            typeof matteBuffer.ctx.getImageData === 'function' &&
            typeof matteBuffer.ctx.putImageData === 'function'
          ) {
            try {
              const imgData = matteBuffer.ctx.getImageData(0, 0, this.width, this.height);
              convertLumaToAlpha(imgData.data, layer.matte.type === 'luma-inverted');
              matteBuffer.ctx.putImageData(imgData, 0, 0);
            } catch {
              // Ignore in environments where getImageData is restricted
            }
          }
        }

        // 4. Composite matte onto target buffer
        targetBuffer.ctx.save();
        targetBuffer.ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (layer.matte.type === 'alpha-inverted') {
          targetBuffer.ctx.globalCompositeOperation = 'destination-out';
        } else {
          // 'alpha', 'luma', 'luma-inverted'
          targetBuffer.ctx.globalCompositeOperation = 'destination-in';
        }
        targetBuffer.ctx.drawImage(matteBuffer.canvas, 0, 0);
        targetBuffer.ctx.restore();

        // 5. Composite target offscreen buffer onto main renderer context
        this.ctx.save();
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (layer.blendMode) {
          this.ctx.globalCompositeOperation = toCanvasCompositeOperation(layer.blendMode);
        }
        if (dofBlur > 0) {
          this.ctx.filter = `blur(${dofBlur.toFixed(2)}px)`;
        }
        this.ctx.drawImage(targetBuffer.canvas, 0, 0);
        this.ctx.restore();
      } else {
        // Standard layer rendering without matte
        this.renderLayer(layer, frame, effectiveMatrix, dofBlur);
      }
    }
  }
}
