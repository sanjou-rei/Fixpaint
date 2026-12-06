import { hsvToRgb, rgbToHsv } from './colorHarmonyService';
import type {
  BrushAboutConfig,
  BrushColorDynamicsConfig,
  BrushDualExpertConfig,
  BrushGeneralExpertConfig,
  BrushGrainExpertConfig,
  BrushMPencilExpertConfig,
  BrushPreset,
  BrushRenderingExpertConfig,
  BrushShapeExpertConfig,
  BrushStrokeExpertConfig,
  BrushWetMixExpertConfig,
} from '../types/brushEngineTypes';
import type { StylusPoint } from '../types/inputAndCanvasTypes';

export interface ResolvedExpertBrushConfig {
  stroke: BrushStrokeExpertConfig;
  shape: BrushShapeExpertConfig;
  grain: BrushGrainExpertConfig;
  rendering: BrushRenderingExpertConfig;
  wetMixParams: BrushWetMixExpertConfig;
  colorDynamics: BrushColorDynamicsConfig;
  mPencil: BrushMPencilExpertConfig;
  dualBrush: BrushDualExpertConfig;
  general: BrushGeneralExpertConfig;
  about: BrushAboutConfig;
}

const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

export function seededRand(index: number, salt: number): number {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function hasExpertOverrides(preset: BrushPreset): boolean {
  return Boolean(
    preset.stroke || preset.shape || preset.grain || preset.rendering ||
    preset.wetMixParams || preset.colorDynamics || preset.mPencil ||
    preset.dualBrush || preset.general
  );
}

/**
 * Resolves full 10-tab expert parameters with category-authentic GoPaint defaults.
 */
export function resolveExpertBrushConfig(preset: BrushPreset): ResolvedExpertBrushConfig {
  const isWater = preset.category === 'watercolor';
  const isPencil = preset.category === 'pencil';
  const isAir = preset.category === 'airbrush';
  const isInk = preset.category === 'ink';

  return {
    stroke: {
      falloff: 0,
      streamlineAmount: clamp(preset.stabilizer.level / 12, 0, 1),
      streamlinePressure: 0,
      taperSize: preset.stabilizer.forceFadeStart + preset.stabilizer.forceFadeEnd,
      taperOpacity: isWater ? 0.25 : 0,
      taperPressure: 1,
      taperTip: isInk || preset.category === 'pen' ? 0.75 : 0.3,
      jitterSize: 0,
      jitterOpacity: 0,
      ...preset.stroke,
    },
    shape: {
      keepRgb: false,
      lockRotation: false,
      scatter: preset.scatter,
      rotationDeg: 0,
      randomRotation: isPencil || preset.category === 'effect',
      inputControl: preset.tiltShading ? 'azimuth' : 'off',
      roundness: 1,
      hardness: isAir ? 0.15 : isWater ? 0.35 : isPencil ? 0.55 : 0.85,
      ...preset.shape,
    },
    grain: {
      grainId: isPencil ? 'grain-charcoal-tooth' : isWater ? 'grain-cold-press' : isInk ? 'grain-sumi-rice' : 'grain-none',
      mode: isPencil || isWater ? 'texturized' : 'moving',
      adaptive: true,
      depth: isPencil ? 0.45 : isWater ? 0.28 : 0,
      scale: 0.25,
      brightness: 1,
      zoom: 1,
      ...preset.grain,
    },
    rendering: {
      mode: isWater ? 'glaze' : isAir ? 'layered' : 'uniform',
      flow: preset.opacity,
      wetEdges: isWater ? 0.55 : 0,
      burntEdges: 0,
      blendMode: 'normal',
      ...preset.rendering,
    },
    wetMixParams: {
      dilution: clamp(preset.wetMix * 0.8, 0, 1),
      charge: clamp(1 - preset.wetMix * 0.4, 0.1, 1),
      attack: clamp(preset.wetMix * 0.6, 0, 1),
      grade: 0.75,
      uniformity: 0.35,
      blur: isWater ? 0.3 : 0,
      blurJitter: 0,
      wetnessJitter: 0,
      ...preset.wetMixParams,
    },
    colorDynamics: {
      stampHue: 0, stampSaturation: 0, stampBrightness: 0, secondaryColorMix: 0,
      strokeHue: 0, strokeSaturation: 0, pressureHue: 0, pressureBrightness: 0,
      ...preset.colorDynamics,
    },
    mPencil: {
      pressureSize: 1,
      pressureOpacity: isAir || isWater || isPencil ? 0.65 : 0.15,
      pressureFlow: isWater ? 0.45 : 0,
      pressureBleed: isWater ? 0.25 : 0,
      tiltAngleDeg: 45,
      tiltSize: preset.tiltShading ? 0.65 : 0,
      tiltOpacity: preset.tiltShading ? 0.25 : 0,
      ...preset.mPencil,
    },
    dualBrush: {
      enabled: Boolean(preset.dualTipId),
      blendMode: 'multiply',
      sizeRatio: 0.75,
      spacing: 0.2,
      jitter: 0,
      ...preset.dualBrush,
    },
    general: {
      stampPreview: false,
      previewSizePct: 15,
      smudgeAmount: 75,
      smudgeMode: 'basic',
      maxSizePct: 100,
      minSizePct: 2,
      maxOpacityPct: 100,
      minOpacityPct: 0,
      screenOrientation: true,
      ...preset.general,
    },
    about: {
      creator: 'GoPaint',
      brushGroup: preset.category === 'pen' ? 'Line art' : preset.category === 'pencil' ? 'Sketsa' : preset.category === 'watercolor' ? 'Cat air' : preset.category === 'ink' ? 'Penintaan' : preset.category === 'airbrush' ? 'Airbrush' : 'Efek',
      ...preset.about,
    },
  };
}

/** Smooths stroke trajectory & pressure when Tab 1 Alur (StreamLine) > 0. */
export function applyStreamlinePoints(
  points: ReadonlyArray<StylusPoint>,
  amount: number,
  pressureSmooth: number
): StylusPoint[] {
  if (points.length <= 2 || (amount <= 0.01 && pressureSmooth <= 0.01)) return [...points];
  const posAlpha = clamp(1 - amount * 0.82, 0.12, 1);
  const prsAlpha = clamp(1 - pressureSmooth * 0.82, 0.12, 1);
  const out: StylusPoint[] = [{ ...points[0] }];
  for (let i = 1; i < points.length; i++) {
    const prev = out[i - 1];
    const curr = points[i];
    out.push({
      ...curr,
      x: prev.x + (curr.x - prev.x) * posAlpha,
      y: prev.y + (curr.y - prev.y) * posAlpha,
      pressure: prev.pressure + (curr.pressure - prev.pressure) * prsAlpha,
    });
  }
  return out;
}

/** Applies Tab 6 (Dinamika warna) HSV stamp, stroke, and pressure color modulation. */
export function computeDynamicDabColor(
  baseRgba: [number, number, number, number],
  dyn: BrushColorDynamicsConfig,
  dabIndex: number,
  strokeSeed: number,
  pFactor: number
): [number, number, number, number] {
  const active =
    dyn.stampHue + dyn.stampSaturation + dyn.stampBrightness +
    dyn.strokeHue + dyn.strokeSaturation + dyn.pressureHue + dyn.pressureBrightness;
  if (active <= 0.001) return baseRgba;

  const [h, s, v] = rgbToHsv(baseRgba[0] * 255, baseRgba[1] * 255, baseRgba[2] * 255);
  const dHue =
    seededRand(dabIndex, 11) * dyn.stampHue * 90 +
    seededRand(strokeSeed, 13) * dyn.strokeHue * 90 +
    (pFactor - 0.5) * dyn.pressureHue * 90;
  const dSat =
    seededRand(dabIndex, 17) * dyn.stampSaturation * 0.6 +
    seededRand(strokeSeed, 19) * dyn.strokeSaturation * 0.6;
  const dVal =
    seededRand(dabIndex, 23) * dyn.stampBrightness * 0.55 +
    (pFactor - 0.5) * dyn.pressureBrightness * 0.55;

  const nextH = ((h + dHue) % 360 + 360) % 360;
  const [r, g, b] = hsvToRgb(nextH, clamp(s + dSat, 0, 1), clamp(v + dVal, 0, 1));
  return [r / 255, g / 255, b / 255, baseRgba[3]];
}

/** Clones optional expert sub-configs on JSON import so export/import round-trips identically. */
export function cloneOptionalExpertFields(parsed: Partial<BrushPreset>): Partial<BrushPreset> {
  const out: Partial<BrushPreset> = {};
  if (parsed.stroke) out.stroke = { ...parsed.stroke };
  if (parsed.shape) out.shape = { ...parsed.shape };
  if (parsed.grain) out.grain = { ...parsed.grain };
  if (parsed.rendering) out.rendering = { ...parsed.rendering };
  if (parsed.wetMixParams) out.wetMixParams = { ...parsed.wetMixParams };
  if (parsed.colorDynamics) out.colorDynamics = { ...parsed.colorDynamics };
  if (parsed.mPencil) out.mPencil = { ...parsed.mPencil };
  if (parsed.dualBrush) out.dualBrush = { ...parsed.dualBrush };
  if (parsed.general) out.general = { ...parsed.general };
  if (parsed.about) out.about = { ...parsed.about };
  return out;
}
