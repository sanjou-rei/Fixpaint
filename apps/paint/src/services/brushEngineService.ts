import { CubicBezierSolver, evaluateCubicBezier } from '@studio/core';
import { DEFAULT_BRUSH_PRESETS } from '../data/defaultBrushPresets';
import type { AbrBrushTip, BrushPreset } from '../types/brushEngineTypes';
import type { StylusPoint, WebGLStampBatchItem } from '../types/inputAndCanvasTypes';
import {
  applyStreamlinePoints,
  cloneOptionalExpertFields,
  computeDynamicDabColor,
  hasExpertOverrides,
  resolveExpertBrushConfig,
  seededRand,
} from './brushDynamicsService';

export { DEFAULT_BRUSH_PRESETS };

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function evalPressure(pressure: number, curve: [number, number, number, number]): number {
  const p = clamp(Number.isFinite(pressure) ? pressure : 0.5, 0, 1);
  if (curve[0] === curve[1] && curve[2] === curve[3]) return p;
  try {
    const solver = new CubicBezierSolver(clamp(curve[0], 0, 0.95), curve[1], clamp(curve[2], 0.05, 1), curve[3]);
    return clamp(solver.solve(p), 0, 1);
  } catch {
    return clamp(evaluateCubicBezier(curve, p), 0, 1);
  }
}

export function resolveBrushPreset(id: string, customPresets?: ReadonlyArray<BrushPreset>): BrushPreset {
  const custom = customPresets?.find((p) => p.id === id);
  if (custom) return custom;
  return DEFAULT_BRUSH_PRESETS.find((p) => p.id === id) ?? DEFAULT_BRUSH_PRESETS[0];
}

export function exportBrushPresetJson(preset: BrushPreset): string {
  return JSON.stringify(preset, null, 2);
}

export function importBrushPresetJson(json: string): BrushPreset {
  const parsed = JSON.parse(json) as Partial<BrushPreset>;
  if (!parsed || typeof parsed !== 'object' || typeof parsed.id !== 'string' || typeof parsed.name !== 'string') {
    throw new Error('Invalid brush preset JSON: missing id or name.');
  }
  const curve = Array.isArray(parsed.pressureCurve) && parsed.pressureCurve.length === 4 && parsed.pressureCurve.every(Number.isFinite)
    ? (parsed.pressureCurve as [number, number, number, number])
    : ([0, 0, 1, 1] as [number, number, number, number]);
  const stab = parsed.stabilizer ?? { level: 3, forceFadeStart: 0, forceFadeEnd: 0 };

  return {
    id: parsed.id.trim() || 'imported-brush',
    name: parsed.name.trim() || 'Imported Brush',
    category: parsed.category ?? 'imported',
    tipId: typeof parsed.tipId === 'string' ? parsed.tipId : undefined,
    dualTipId: typeof parsed.dualTipId === 'string' ? parsed.dualTipId : undefined,
    baseSize: clamp(Number(parsed.baseSize) || 16, 1, 1000),
    opacity: clamp(Number(parsed.opacity ?? 0.9), 0.01, 1),
    spacing: clamp(Number(parsed.spacing ?? 0.15), 0.01, 5.0),
    scatter: clamp(Number(parsed.scatter ?? 0), 0, 1),
    tiltShading: Boolean(parsed.tiltShading),
    wetMix: clamp(Number(parsed.wetMix ?? 0), 0, 1),
    pressureCurve: curve,
    stabilizer: {
      level: clamp(Number(stab.level ?? 0), 0, 10),
      forceFadeStart: clamp(Number(stab.forceFadeStart ?? 0), 0, 1),
      forceFadeEnd: clamp(Number(stab.forceFadeEnd ?? 0), 0, 1),
      method: stab.method,
      mode: stab.mode,
      shapeOfFade: stab.shapeOfFade,
    },
    ...cloneOptionalExpertFields(parsed),
  };
}

function resampleChord(points: ReadonlyArray<StylusPoint>, stepPx: number): StylusPoint[] {
  const resampled: StylusPoint[] = [{ ...points[0] }];
  let carryDist = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen <= 1e-6) continue;
    let dist = stepPx - carryDist;
    while (dist <= segLen) {
      const t = dist / segLen;
      resampled.push({
        x: a.x + dx * t,
        y: a.y + dy * t,
        pressure: a.pressure + (b.pressure - a.pressure) * t,
        tiltX: a.tiltX + (b.tiltX - a.tiltX) * t,
        tiltY: a.tiltY + (b.tiltY - a.tiltY) * t,
        timestamp: a.timestamp + (b.timestamp - a.timestamp) * t,
      });
      dist += stepPx;
    }
    carryDist = segLen - (dist - stepPx);
  }
  return resampled;
}

const DUAL_MODE_INDEX = { multiply: 0, subtract: 1, screen: 2, lighten: 3 } as const;

export function generateStampBatch(
  points: ReadonlyArray<StylusPoint>,
  preset: BrushPreset,
  colorRgba: [number, number, number, number],
  tips?: ReadonlyMap<string, AbrBrushTip>
): WebGLStampBatchItem[] {
  if (points.length === 0) return [];
  const spacingRatio = clamp(Number.isFinite(preset.spacing) ? preset.spacing : 0.15, 0.01, 5.0);
  const stepPx = Math.max(0.5, preset.baseSize * spacingRatio);
  const activeTipId = preset.tipId && (!tips || tips.size === 0 ? false : tips.has(preset.tipId)) ? preset.tipId : undefined;
  const dualTipId = preset.dualTipId && (!tips || tips.size === 0 ? false : tips.has(preset.dualTipId)) ? preset.dualTipId : undefined;

  const useExpert = hasExpertOverrides(preset);
  const exp = useExpert ? resolveExpertBrushConfig(preset) : null;
  const srcPoints = exp ? applyStreamlinePoints(points, exp.stroke.streamlineAmount, exp.stroke.streamlinePressure) : points;
  const resampled = resampleChord(srcPoints, stepPx);
  const total = Math.max(1, resampled.length - 1);
  const strokeSeed = Math.round((points[0].x + points[0].y) * 10);

  const batch: WebGLStampBatchItem[] = [];
  for (let i = 0; i < resampled.length; i++) {
    const pt = resampled[i];
    const pFactor = Math.max(0.05, evalPressure(pt.pressure, preset.pressureCurve));
    const tiltDeg = Math.hypot(pt.tiltX, pt.tiltY);
    const tiltMag = preset.tiltShading ? tiltDeg / 90 : 0;

    if (!exp) {
      const tiltWidthBoost = 1 + clamp(tiltMag, 0, 1) * 0.85;
      const tiltOpacityScale = preset.tiltShading ? 1 - clamp(tiltMag, 0, 1) * 0.25 : 1;
      const size = Math.max(0.5, preset.baseSize * pFactor * tiltWidthBoost);
      const scatterRadius = preset.scatter * preset.baseSize;
      const jx = scatterRadius > 0 ? seededRand(i, 1) * scatterRadius : 0;
      const jy = scatterRadius > 0 ? seededRand(i, 2) * scatterRadius : 0;
      const rotation = preset.tiltShading ? Math.atan2(pt.tiltY, pt.tiltX) : 0;

      batch.push({
        x: pt.x + jx, y: pt.y + jy, size,
        opacity: clamp(preset.opacity * pFactor * tiltOpacityScale, 0.01, 1),
        rotation, colorRgba, tipTextureId: activeTipId, smudgeMix: preset.wetMix,
      });
      if (dualTipId) {
        batch.push({
          x: pt.x - jx * 0.5, y: pt.y - jy * 0.5, size: Math.max(0.5, size * 0.72),
          opacity: clamp(preset.opacity * pFactor * 0.45, 0.01, 1),
          rotation: rotation + 0.785, colorRgba, tipTextureId: dualTipId, smudgeMix: preset.wetMix * 0.5,
        });
      }
      continue;
    }

    const u = resampled.length > 1 ? i / total : 0.5;
    const falloffMul = exp.stroke.falloff > 0 ? Math.max(0.02, 1 - u * exp.stroke.falloff) : 1;
    const edgeDist = Math.min(u, 1 - u) * 2;
    const taperEnv = edgeDist < exp.stroke.taperSize ? clamp(edgeDist / Math.max(0.02, exp.stroke.taperSize), 1 - exp.stroke.taperTip, 1) : 1;
    const taperOpEnv = edgeDist < exp.stroke.taperOpacity ? clamp(edgeDist / Math.max(0.02, exp.stroke.taperOpacity), 0.05, 1) : 1;

    const pSizeScale = 1 - exp.mPencil.pressureSize + exp.mPencil.pressureSize * pFactor;
    const pOpScale = 1 - exp.mPencil.pressureOpacity + exp.mPencil.pressureOpacity * pFactor;
    const pFlowScale = 1 - exp.mPencil.pressureFlow + exp.mPencil.pressureFlow * pFactor;
    const activeTilt = preset.tiltShading && tiltDeg >= exp.mPencil.tiltAngleDeg * 0.25 ? clamp(tiltDeg / 90, 0, 1) : 0;
    const tiltSizeBoost = 1 + activeTilt * exp.mPencil.tiltSize * 1.1;
    const tiltOpMul = 1 - activeTilt * exp.mPencil.tiltOpacity * 0.45;

    const sizeJitter = 1 + seededRand(i, 3) * exp.stroke.jitterSize * 0.75;
    const opJitter = 1 - Math.abs(seededRand(i, 4)) * exp.stroke.jitterOpacity * 0.85;
    const rawSize = preset.baseSize * pSizeScale * tiltSizeBoost * taperEnv * sizeJitter;
    const minPx = Math.max(0.5, preset.baseSize * (exp.general.minSizePct / 100));
    const maxPx = Math.max(minPx, preset.baseSize * Math.max(1, exp.general.maxSizePct / 100));
    const size = clamp(rawSize, minPx, maxPx);

    const scatterAmt = Math.max(preset.scatter, exp.shape.scatter * 0.8);
    const jx = scatterAmt > 0 ? seededRand(i, 1) * scatterAmt * preset.baseSize : 0;
    const jy = scatterAmt > 0 ? seededRand(i, 2) * scatterAmt * preset.baseSize : 0;

    let rotRad = (exp.shape.rotationDeg * Math.PI) / 180;
    if (!exp.shape.lockRotation) {
      if (exp.shape.inputControl === 'stroke' && i > 0) {
        rotRad += Math.atan2(pt.y - resampled[i - 1].y, pt.x - resampled[i - 1].x);
      } else if (exp.shape.inputControl === 'azimuth' || preset.tiltShading) {
        rotRad += Math.atan2(pt.tiltY, pt.tiltX);
      }
      if (exp.shape.randomRotation) rotRad += seededRand(i, 5) * Math.PI;
    }

    const glazeFactor = exp.rendering.mode === 'glaze' ? 0.45 : exp.rendering.mode === 'layered' ? 0.75 : 1;
    const rawOp = preset.opacity * exp.rendering.flow * pOpScale * pFlowScale * tiltOpMul * falloffMul * taperOpEnv * opJitter * glazeFactor;
    const opacity = clamp(rawOp, Math.max(0.005, exp.general.minOpacityPct / 100), Math.max(0.02, exp.general.maxOpacityPct / 100));

    const grainTexId = exp.grain.grainId !== 'grain-none' && tips?.has(exp.grain.grainId) ? exp.grain.grainId : undefined;
    const dualCandidates = dualTipId ?? (exp.dualBrush.enabled && tips?.has('bristle-secondary') ? 'bristle-secondary' : undefined);
    const wetSmudge = clamp(
      Math.max(preset.wetMix, exp.wetMixParams.dilution * 0.65 + exp.wetMixParams.attack * 0.35) +
        seededRand(i, 7) * exp.wetMixParams.wetnessJitter * 0.25,
      0, 1
    );

    batch.push({
      x: pt.x + jx,
      y: pt.y + jy,
      size,
      opacity,
      rotation: rotRad,
      colorRgba: computeDynamicDabColor(colorRgba, exp.colorDynamics, i, strokeSeed, pFactor),
      tipTextureId: activeTipId,
      smudgeMix: wetSmudge,
      roundness: clamp(exp.shape.roundness, 0.1, 1),
      hardness: clamp(exp.shape.hardness, 0.02, 1),
      grainTextureId: grainTexId,
      grainScale: clamp(exp.grain.scale * exp.grain.zoom, 0.05, 4),
      grainDepth: exp.grain.adaptive ? clamp(exp.grain.depth * (1.15 - pFactor * 0.35), 0, 1) : clamp(exp.grain.depth, 0, 1),
      grainMoving: exp.grain.mode === 'moving',
      dualTextureId: exp.dualBrush.enabled ? dualCandidates : undefined,
      dualMode: DUAL_MODE_INDEX[exp.dualBrush.blendMode],
      dualScale: clamp(exp.dualBrush.sizeRatio, 0.1, 2),
      wetEdges: clamp(exp.rendering.wetEdges + exp.mPencil.pressureBleed * pFactor * 0.4, 0, 1),
      burntEdges: clamp(exp.rendering.burntEdges, 0, 1),
    });
  }
  return batch;
}
