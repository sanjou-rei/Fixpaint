import type { BrushPreset } from '../types/brushEngineTypes';

interface MybSettingEntry {
  base_value?: number;
  inputs?: Record<string, ReadonlyArray<readonly [number, number]>>;
}

interface RawMybFile {
  comment?: string;
  description?: string;
  notes?: string;
  parent_brush_name?: string;
  settings?: Record<string, MybSettingEntry>;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function baseVal(settings: Record<string, MybSettingEntry>, key: string, fallback: number): number {
  const raw = settings[key]?.base_value;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
}

function inputSpan(settings: Record<string, MybSettingEntry>, key: string, inputName: string): number {
  const pts = settings[key]?.inputs?.[inputName];
  if (!Array.isArray(pts) || pts.length < 2) return 0;
  const first = pts[0]?.[1] ?? 0;
  const last = pts[pts.length - 1]?.[1] ?? 0;
  return last - first;
}

function inferCategory(name: string, smudge: number, scatter: number): BrushPreset['category'] {
  const lower = name.toLowerCase();
  if (lower.includes('watercolor') || lower.includes('water') || smudge >= 0.35) return 'watercolor';
  if (lower.includes('pencil') || lower.includes('charcoal') || lower.includes('sketch')) return 'pencil';
  if (lower.includes('airbrush') || lower.includes('spray')) return 'airbrush';
  if (lower.includes('ink') || lower.includes('calligraphy') || lower.includes('kabura') || lower.includes('dry_brush')) return 'ink';
  if (scatter > 0.45) return 'effect';
  return 'pen';
}

function inferTipAndGrain(category: BrushPreset['category'], ratio: number, hardness: number): { tipId: string; grainId: string } {
  if (category === 'watercolor') return { tipId: 'watercolor-fringe', grainId: 'grain-cold-press' };
  if (ratio >= 2.5) return { tipId: 'calligraphy-nib', grainId: 'grain-sumi-rice' };
  if (category === 'pencil') return { tipId: 'charcoal-chunk', grainId: 'grain-charcoal-tooth' };
  if (category === 'ink') return { tipId: hardness < 0.5 ? 'dry-grain' : 'hard-round', grainId: 'grain-sumi-rice' };
  if (category === 'airbrush') return { tipId: 'soft-round', grainId: 'grain-none' };
  return { tipId: hardness > 0.65 ? 'hard-round' : 'soft-round', grainId: 'grain-none' };
}

/**
 * Parses an authentic open-source MyPaint (.myb v2/v3 JSON) brush definition
 * from libmypaint / mypaint-brushes (CC0) into a GoPaint BrushPreset.
 */
export function parseMybBrush(
  jsonString: string,
  options?: { id?: string; displayName?: string; creator?: string }
): BrushPreset {
  const raw = JSON.parse(jsonString) as RawMybFile;
  if (!raw || typeof raw !== 'object' || !raw.settings || typeof raw.settings !== 'object') {
    throw new Error('Invalid MyPaint .myb file: missing settings object.');
  }
  const s = raw.settings;
  const parentName = raw.parent_brush_name || options?.id || 'mypaint-brush';
  const cleanId = `myb-${(options?.id ?? parentName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const title = options?.displayName ?? parentName.split('/').pop()?.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) ?? 'MyPaint Brush';

  // libmypaint radius_logarithmic: pixel radius = exp(val), diameter = 2 * exp(val)
  const radLog = baseVal(s, 'radius_logarithmic', 1.2);
  const baseSize = Math.round(clamp(2 * Math.exp(radLog) * 2.2, 3, 240));
  const opaque = clamp(baseVal(s, 'opaque', 0.9), 0.05, 1);
  const dabsActual = Math.max(0, baseVal(s, 'dabs_per_actual_radius', 2));
  const dabsBasic = Math.max(0, baseVal(s, 'dabs_per_basic_radius', 0));
  const dabsTotal = Math.max(0.4, dabsActual + dabsBasic * 0.5);
  const spacing = Number(clamp(1 / (2 * dabsTotal), 0.03, 1.5).toFixed(3));

  const offsetRandom = clamp(baseVal(s, 'offset_by_random', 0) + Math.max(0, inputSpan(s, 'offset_by_random', 'pressure') * 0.4), 0, 1);
  const smudge = clamp(baseVal(s, 'smudge', 0) + Math.max(0, inputSpan(s, 'smudge', 'pressure') * 0.5), 0, 1);
  const smudgeLen = clamp(baseVal(s, 'smudge_length', 0.5), 0, 1);
  const ratio = clamp(baseVal(s, 'elliptical_dab_ratio', 1), 1, 10);
  const roundness = Number(clamp(1 / ratio, 0.12, 1).toFixed(2));
  const angleDeg = Math.round(clamp(baseVal(s, 'elliptical_dab_angle', 0), -180, 180));
  const hardness = Number(clamp(baseVal(s, 'hardness', 0.75), 0.05, 1).toFixed(2));
  const slowTrack = clamp(baseVal(s, 'slow_tracking', 0) + baseVal(s, 'slow_tracking_per_dab', 0) * 0.5, 0, 10);

  const pRadiusSpan = clamp(inputSpan(s, 'radius_logarithmic', 'pressure'), -2, 2);
  const pOpaqueSpan = clamp(inputSpan(s, 'opaque', 'pressure'), -1, 1);
  const hasTilt = Boolean(s.elliptical_dab_angle?.inputs?.xtilt || s.elliptical_dab_ratio?.inputs?.xtilt || ratio > 1.3);

  const category = inferCategory(parentName, smudge, offsetRandom);
  const { tipId, grainId } = inferTipAndGrain(category, ratio, hardness);
  const creator = options?.creator ?? (parentName.startsWith('deevad/') ? 'David Revoy (MyPaint CC0)' : parentName.startsWith('ramon/') ? 'Ramon Miranda (MyPaint CC0)' : 'MyPaint Classic (CC0)');

  return {
    id: cleanId,
    name: title,
    category,
    tipId,
    baseSize,
    opacity: Number(opaque.toFixed(2)),
    spacing,
    scatter: Number(offsetRandom.toFixed(2)),
    tiltShading: hasTilt,
    wetMix: Number(smudge.toFixed(2)),
    pressureCurve: pRadiusSpan > 0.6 ? [0.35, 0.06, 0.68, 0.95] : [0.22, 0.16, 0.78, 0.88],
    stabilizer: {
      level: Math.round(clamp(slowTrack * 1.4, 1, 9)),
      forceFadeStart: category === 'pen' || category === 'ink' ? 0.1 : 0.04,
      forceFadeEnd: category === 'pen' || category === 'ink' ? 0.14 : 0.06,
      method: 'real_time',
      mode: 'constant',
      shapeOfFade: 'smooth',
    },
    stroke: {
      falloff: 0,
      streamlineAmount: Number(clamp(slowTrack / 6, 0, 1).toFixed(2)),
      streamlinePressure: 0.15,
      taperSize: category === 'pen' || category === 'ink' ? 0.45 : 0.12,
      taperOpacity: category === 'watercolor' ? 0.35 : 0,
      taperPressure: 1,
      taperTip: hardness > 0.65 ? 0.85 : 0.35,
      jitterSize: Number(clamp(Math.abs(inputSpan(s, 'radius_by_random', 'random')) * 0.5, 0, 1).toFixed(2)),
      jitterOpacity: Number(clamp(Math.abs(inputSpan(s, 'opaque', 'random')) * 0.4, 0, 1).toFixed(2)),
    },
    shape: {
      keepRgb: false,
      lockRotation: false,
      scatter: Number(clamp(offsetRandom * 0.7, 0, 1).toFixed(2)),
      rotationDeg: angleDeg,
      randomRotation: Boolean(s.elliptical_dab_angle?.inputs?.random),
      inputControl: baseVal(s, 'direction_filter', 0) > 1 && ratio > 1.2 ? 'stroke' : hasTilt ? 'azimuth' : 'off',
      roundness,
      hardness,
    },
    grain: {
      grainId,
      mode: category === 'pencil' || category === 'watercolor' ? 'texturized' : 'moving',
      adaptive: true,
      depth: grainId === 'grain-none' ? 0 : category === 'pencil' ? 0.58 : 0.36,
      scale: 0.35,
      brightness: 1,
      zoom: 1,
    },
    rendering: {
      mode: smudge > 0.3 ? 'glaze' : opaque < 0.75 ? 'layered' : 'uniform',
      flow: Number(clamp(opaque, 0.15, 1).toFixed(2)),
      wetEdges: category === 'watercolor' ? 0.62 : 0,
      burntEdges: 0,
      blendMode: 'normal',
    },
    wetMixParams: {
      dilution: Number(clamp(smudge * 0.85, 0, 1).toFixed(2)),
      charge: Number(clamp(1 - smudgeLen * 0.5, 0.15, 1).toFixed(2)),
      attack: Number(clamp(smudge * 0.6, 0, 1).toFixed(2)),
      grade: 0.75,
      uniformity: 0.4,
      blur: category === 'watercolor' ? 0.35 : 0,
      blurJitter: 0,
      wetnessJitter: 0,
    },
    colorDynamics: {
      stampHue: Number(clamp(Math.abs(baseVal(s, 'change_color_h', 0)), 0, 1).toFixed(2)),
      stampSaturation: Number(clamp(Math.abs(baseVal(s, 'change_color_hsl_s', 0)), 0, 1).toFixed(2)),
      stampBrightness: Number(clamp(Math.abs(baseVal(s, 'change_color_v', 0)), 0, 1).toFixed(2)),
      secondaryColorMix: 0,
      strokeHue: 0,
      strokeSaturation: 0,
      pressureHue: 0,
      pressureBrightness: 0,
    },
    mPencil: {
      pressureSize: Number(clamp(0.45 + Math.max(0, pRadiusSpan) * 0.4, 0, 1).toFixed(2)),
      pressureOpacity: Number(clamp(Math.max(0, pOpaqueSpan), 0, 1).toFixed(2)),
      pressureFlow: Number(clamp(Math.max(0, pOpaqueSpan) * 0.6, 0, 1).toFixed(2)),
      pressureBleed: category === 'watercolor' ? 0.32 : 0,
      tiltAngleDeg: 42,
      tiltSize: hasTilt ? 0.55 : 0,
      tiltOpacity: hasTilt ? 0.25 : 0,
    },
    dualBrush: { enabled: false, blendMode: 'multiply', sizeRatio: 0.75, spacing: 0.2, jitter: 0 },
    general: {
      stampPreview: true, previewSizePct: 20, smudgeAmount: 75, smudgeMode: 'basic',
      maxSizePct: 200, minSizePct: 4, maxOpacityPct: 100, minOpacityPct: 0, screenOrientation: true,
    },
    about: {
      creator,
      brushGroup: category === 'pen' ? 'Line art' : category === 'pencil' ? 'Sketsa' : category === 'watercolor' ? 'Cat air' : 'Penintaan',
      sourceRepo: 'github.com/mypaint/mypaint-brushes',
      license: 'CC0-1.0 Public Domain',
    },
  };
}
