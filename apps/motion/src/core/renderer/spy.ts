import { Mat3 } from '@studio/core/math/mat3';
import { StyleDefinition, ProjectDefinition, LayerDefinition, PathCommand, TextLayout } from '@studio/core/model/types';
import { evaluateTransform } from '@studio/core/animation/interpolator';
import { layoutText } from '../text/layout';
import { evaluateTextAnimators } from '../text/animator';
import { IRenderer } from './irenderer';
import { evaluateEffects } from '@studio/core/effects/evaluator';
import { EffectDefinition, ResolvedEffect } from '@studio/core/effects/types';
import { prepareRenderPipeline, resolveLayerRenderState } from './cameraPipeline';

export interface RenderCall {
  method: string;
  args: Record<string, any>;
  matrix: Mat3;
  opacity: number;
}

/**
 * Headless CanvasSpy
 *
 * Emulates the rendering pipeline and records all transformation matrices,
 * draw primitives, style assignments, and state transitions for headless verification.
 * Zero DOM or native C++ dependencies required.
 */
export class CanvasSpy implements IRenderer {
  public calls: RenderCall[] = [];
  public pipelineCalls: RenderCall[] = [];
  public currentMatrix: Mat3 = Mat3.identity();
  public currentOpacity = 1.0;

  private matrixStack: Mat3[] = [];
  private opacityStack: number[] = [];

  reset(): void {
    this.calls = [];
    this.pipelineCalls = [];
    this.currentMatrix = Mat3.identity();
    this.currentOpacity = 1.0;
    this.matrixStack = [];
    this.opacityStack = [];
  }

  private record(method: string, args: Record<string, any>): void {
    this.calls.push({ method, args, matrix: this.currentMatrix.clone(), opacity: this.currentOpacity });
  }

  clear(color: string): void {
    this.record('clear', { color });
  }

  save(): void {
    this.matrixStack.push(this.currentMatrix.clone());
    this.opacityStack.push(this.currentOpacity);
    this.record('save', {});
  }

  restore(): void {
    this.currentMatrix = this.matrixStack.pop() ?? Mat3.identity();
    this.currentOpacity = this.opacityStack.pop() ?? 1.0;
    this.record('restore', {});
  }

  applyTransform(matrix: Mat3): void {
    this.currentMatrix = this.currentMatrix.multiply(matrix);
    this.record('applyTransform', { matrix: matrix.clone() });
  }

  setOpacity(opacity: number): void {
    this.currentOpacity = Math.max(0.0, Math.min(1.0, opacity));
    this.record('setOpacity', { opacity: this.currentOpacity });
  }

  setBlendMode(blendMode: string): void {
    this.pipelineCalls.push({ method: 'setBlendMode', args: { blendMode }, matrix: this.currentMatrix.clone(), opacity: this.currentOpacity });
  }

  setEffects(effects: EffectDefinition[], resolvedEffects: ResolvedEffect[]): void {
    this.pipelineCalls.push({ method: 'setEffects', args: { effects, resolvedEffects }, matrix: this.currentMatrix.clone(), opacity: this.currentOpacity });
  }

  setDepthOfField(blur: number): void {
    this.pipelineCalls.push({ method: 'setDepthOfField', args: { blur }, matrix: this.currentMatrix.clone(), opacity: this.currentOpacity });
  }

  drawRectangle(x: number, y: number, w: number, h: number, style: StyleDefinition, cornerRadius = 0): void {
    this.record('drawRectangle', { x, y, w, h, style: { ...style }, cornerRadius });
  }

  drawCircle(cx: number, cy: number, r: number, style: StyleDefinition): void {
    this.record('drawCircle', { cx, cy, r, style: { ...style } });
  }

  drawEllipse(cx: number, cy: number, rx: number, ry: number, style: StyleDefinition): void {
    this.record('drawEllipse', { cx, cy, rx, ry, style: { ...style } });
  }

  drawStar(cx: number, cy: number, points: number, outerR: number, innerR: number, style: StyleDefinition): void {
    this.record('drawStar', { cx, cy, points, outerR, innerR, style: { ...style } });
  }

  drawPolygon(cx: number, cy: number, points: number, radius: number, style: StyleDefinition): void {
    this.record('drawPolygon', { cx, cy, points, radius, style: { ...style } });
  }

  drawPath(commands: PathCommand[], style: StyleDefinition): void {
    this.record('drawPath', { commands: [...commands], style: { ...style } });
  }

  drawText(layout: TextLayout, style: StyleDefinition): void {
    this.record('drawText', { layout, style: { ...style } });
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
      this.setBlendMode(layer.blendMode);
    }

    if (layer.effects && layer.effects.length > 0) {
      const resolvedEffects = evaluateEffects(layer.effects, frame);
      this.setEffects(layer.effects, resolvedEffects);
    }

    if (dofBlur && dofBlur > 0) {
      this.setDepthOfField(dofBlur);
    }

    if (layer.matte && layer.matte.type !== 'none') {
      this.record('setMatte', {
        type: layer.matte.type,
        matteLayerId: layer.matte.matteLayerId,
        targetLayerId: layer.id,
      });
    }

    if (layer.shape) {
      switch (layer.shape.type) {
        case 'rectangle':
          this.drawRectangle(0, 0, layer.shape.width, layer.shape.height, layer.style, layer.shape.cornerRadius);
          break;
        case 'circle':
          this.drawCircle(0, 0, layer.shape.radius, layer.style);
          break;
        case 'ellipse':
          this.drawEllipse(0, 0, layer.shape.radiusX, layer.shape.radiusY, layer.style);
          break;
        case 'star':
          this.drawStar(0, 0, layer.shape.points, layer.shape.outerRadius, layer.shape.innerRadius, layer.style);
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
        const animators = (textDef.rangeAnimators ?? []) as any[];
        const evaluatedGlyphs = animators && animators.length > 0
          ? evaluateTextAnimators(layout.glyphs, animators, frame)
          : layout.glyphs;
        this.drawText({ ...layout, lines: layout.lines.map((l) => String(l.charCount)), glyphs: evaluatedGlyphs } as any, layer.style);
      }
    }

    this.restore();
  }

  renderProjectAtFrame(project: ProjectDefinition, frame: number): void {
    this.clear(project.backgroundColor);
    const { sortedLayers, consumedLayerIds, worldTransforms, camera } =
      prepareRenderPipeline(project, frame, 1920, 1080);

    for (let i = 0; i < sortedLayers.length; i++) {
      const layer = sortedLayers[i];
      if (consumedLayerIds.has(layer.id)) continue;

      const { matrix: effectiveMatrix, dofBlur } = resolveLayerRenderState(
        layer,
        camera,
        worldTransforms.get(layer.id),
        frame,
        1920,
        1080
      );

      if (layer.matte && layer.matte.type !== 'none') {
        let sourceLayer: LayerDefinition | undefined;
        if (layer.matte.matteLayerId) {
          sourceLayer = project.layers.find((l) => l.id === layer.matte!.matteLayerId);
        } else if (i > 0) {
          sourceLayer = sortedLayers[i - 1];
        }

        const sourceState = sourceLayer
          ? resolveLayerRenderState(sourceLayer, camera, worldTransforms.get(sourceLayer.id), frame, 1920, 1080)
          : undefined;

        this.record('applyMatte', {
          targetLayerId: layer.id,
          sourceLayerId: sourceLayer ? sourceLayer.id : undefined,
          matteLayerId: layer.matte.matteLayerId,
          matteType: layer.matte.type,
        });

        if (sourceLayer && sourceState) {
          this.renderLayer(sourceLayer, frame, sourceState.matrix);
        }
        this.renderLayer(layer, frame, effectiveMatrix, dofBlur);
      } else {
        this.renderLayer(layer, frame, effectiveMatrix, dofBlur);
      }
    }
  }

  getCalls(method?: string): RenderCall[] {
    if (!method) return this.calls;
    const all = [...this.calls, ...this.pipelineCalls];
    return all.filter((c) => c.method === method);
  }

  getLastCall(method?: string): RenderCall | undefined {
    const list = this.getCalls(method);
    return list[list.length - 1];
  }

  countCalls(method: string): number {
    return this.getCalls(method).length;
  }
}
