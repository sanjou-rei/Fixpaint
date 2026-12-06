import type { BrushPreset, StabilizerConfig } from '../types/brushEngineTypes';
import { OPEN_SOURCE_MYB_PRESETS } from './openSourceMybPresets';

type Category = BrushPreset['category'];

const BASE_STAB: StabilizerConfig = {
  level: 4,
  forceFadeStart: 0.08,
  forceFadeEnd: 0.12,
  method: 'real_time',
  mode: 'constant',
  shapeOfFade: 'smooth',
};

function mk(
  id: string,
  name: string,
  category: Category,
  overrides: Partial<Omit<BrushPreset, 'id' | 'name' | 'category' | 'stabilizer'>> & {
    stabilizer?: Partial<StabilizerConfig>;
  } = {}
): BrushPreset {
  const { stabilizer, ...rest } = overrides;
  return {
    id,
    name,
    category,
    baseSize: 16,
    opacity: 0.9,
    spacing: 0.12,
    scatter: 0,
    tiltShading: false,
    wetMix: 0,
    pressureCurve: [0.25, 0.1, 0.75, 0.9],
    ...rest,
    stabilizer: { ...BASE_STAB, ...stabilizer },
  };
}

export const DEFAULT_BRUSH_PRESETS: ReadonlyArray<BrushPreset> = [
  // Preserved 5 legacy presets first in exact original order and values
  mk('round-pen', 'GoPaint Round Pen', 'pen', {
    baseSize: 16, opacity: 0.95, spacing: 0.12, pressureCurve: [0.25, 0.1, 0.75, 0.9],
    stabilizer: { level: 4, forceFadeStart: 0.08, forceFadeEnd: 0.12, method: 'real_time', mode: 'constant', shapeOfFade: 'smooth' },
  }),
  mk('csp-g-pen', 'CSP G-Pen Ink', 'pen', {
    baseSize: 18, opacity: 1, spacing: 0.08, pressureCurve: [0.35, 0.05, 0.65, 0.95],
    stabilizer: { level: 6, forceFadeStart: 0.15, forceFadeEnd: 0.18, method: 'real_time', mode: 'fast_strokes', shapeOfFade: 'smooth' },
  }),
  mk('gopaint-pencil', 'NearLink Tilt Pencil', 'pencil', {
    baseSize: 14, opacity: 0.85, spacing: 0.15, scatter: 0.08, tiltShading: true, pressureCurve: [0.2, 0.2, 0.8, 0.8],
    stabilizer: { level: 3, forceFadeStart: 0.05, forceFadeEnd: 0.05, method: 'real_time', mode: 'constant', shapeOfFade: 'linear' },
  }),
  mk('gopaint-wet-watercolor', 'GoPaint Wet Watercolor', 'watercolor', {
    baseSize: 38, opacity: 0.72, spacing: 0.14, scatter: 0.04, tiltShading: true, wetMix: 0.58, pressureCurve: [0.2, 0.15, 0.8, 0.85],
    stabilizer: { level: 5, forceFadeStart: 0.06, forceFadeEnd: 0.1, method: 'real_time', mode: 'constant', shapeOfFade: 'smooth' },
  }),
  mk('soft-airbrush', 'ibis Soft Airbrush', 'airbrush', {
    baseSize: 64, opacity: 0.45, spacing: 0.1, scatter: 0.05, pressureCurve: [0, 0, 1, 1],
    stabilizer: { level: 2, forceFadeStart: 0, forceFadeEnd: 0, method: 'real_time', mode: 'constant', shapeOfFade: 'smooth' },
  }),

  // Pen & Marker variants
  mk('g-pen-tapered', 'G-Pen Sharp Taper', 'pen', {
    baseSize: 14, opacity: 1, spacing: 0.07, pressureCurve: [0.4, 0.04, 0.6, 0.96],
    stabilizer: { level: 7, forceFadeStart: 0.22, forceFadeEnd: 0.24, mode: 'fast_strokes' },
  }),
  mk('mapping-pen', 'Maru Mapping Pen', 'pen', {
    baseSize: 9, opacity: 0.98, spacing: 0.06, pressureCurve: [0.3, 0.05, 0.72, 0.92],
    stabilizer: { level: 6, forceFadeStart: 0.12, forceFadeEnd: 0.14 },
  }),
  mk('technical-liner', 'Technical Fineliner', 'pen', {
    baseSize: 6, opacity: 1, spacing: 0.05, pressureCurve: [0.05, 0.05, 0.95, 0.95],
    stabilizer: { level: 8, forceFadeStart: 0, forceFadeEnd: 0 },
  }),
  mk('studio-marker', 'Alcohol Studio Marker', 'pen', {
    baseSize: 28, opacity: 0.78, spacing: 0.1, tiltShading: true, wetMix: 0.15, pressureCurve: [0.15, 0.25, 0.85, 0.75],
    stabilizer: { level: 4, forceFadeStart: 0.02, forceFadeEnd: 0.02 },
  }),
  mk('chisel-marker', 'Broad Chisel Marker', 'pen', {
    baseSize: 34, opacity: 0.86, spacing: 0.09, tiltShading: true, pressureCurve: [0.1, 0.2, 0.9, 0.85],
    stabilizer: { level: 5, forceFadeStart: 0.03, forceFadeEnd: 0.04 },
  }),

  // Pencil & Charcoal variants
  mk('graphite-hb', 'Graphite HB Sketch', 'pencil', {
    baseSize: 10, opacity: 0.76, spacing: 0.14, scatter: 0.06, tiltShading: true, pressureCurve: [0.22, 0.18, 0.78, 0.82],
    stabilizer: { level: 2, forceFadeStart: 0.04, forceFadeEnd: 0.06, shapeOfFade: 'linear' },
  }),
  mk('graphite-2b', 'Graphite 2B Soft', 'pencil', {
    baseSize: 15, opacity: 0.88, spacing: 0.13, scatter: 0.09, tiltShading: true, pressureCurve: [0.18, 0.25, 0.82, 0.9],
    stabilizer: { level: 3, forceFadeStart: 0.05, forceFadeEnd: 0.05, shapeOfFade: 'linear' },
  }),
  mk('graphite-6b', 'Graphite 6B Shading', 'pencil', {
    baseSize: 24, opacity: 0.92, spacing: 0.16, scatter: 0.14, tiltShading: true, pressureCurve: [0.15, 0.3, 0.85, 0.92],
    stabilizer: { level: 2, forceFadeStart: 0.03, forceFadeEnd: 0.03, shapeOfFade: 'linear' },
  }),
  mk('charcoal-stick', 'Willow Charcoal Tilt', 'pencil', {
    baseSize: 30, opacity: 0.82, spacing: 0.18, scatter: 0.2, tiltShading: true, wetMix: 0.12, pressureCurve: [0.2, 0.28, 0.78, 0.88],
    stabilizer: { level: 2, forceFadeStart: 0.04, forceFadeEnd: 0.06 },
  }),
  mk('colored-pencil', 'Wax Colored Pencil', 'pencil', {
    baseSize: 13, opacity: 0.8, spacing: 0.15, scatter: 0.1, tiltShading: true, pressureCurve: [0.25, 0.15, 0.75, 0.85],
    stabilizer: { level: 3, forceFadeStart: 0.04, forceFadeEnd: 0.04 },
  }),

  // Watercolor & Dual-Brush variants
  mk('watercolor-wash', 'Flat Watercolor Wash', 'watercolor', {
    baseSize: 52, opacity: 0.56, spacing: 0.12, scatter: 0.03, tiltShading: true, wetMix: 0.74, pressureCurve: [0.15, 0.2, 0.85, 0.82],
    stabilizer: { level: 4, forceFadeStart: 0.04, forceFadeEnd: 0.08 },
  }),
  mk('watercolor-bloom', 'Wet Edge Bloom', 'watercolor', {
    baseSize: 44, opacity: 0.62, spacing: 0.18, scatter: 0.12, tiltShading: true, wetMix: 0.82, dualTipId: 'paper-grain-tip',
    pressureCurve: [0.25, 0.15, 0.75, 0.88], stabilizer: { level: 3, forceFadeStart: 0.05, forceFadeEnd: 0.08 },
  }),
  mk('gouache-round', 'Opaque Gouache Round', 'watercolor', {
    baseSize: 28, opacity: 0.92, spacing: 0.11, tiltShading: true, wetMix: 0.42, pressureCurve: [0.2, 0.12, 0.8, 0.9],
    stabilizer: { level: 4, forceFadeStart: 0.06, forceFadeEnd: 0.08 },
  }),
  mk('impasto-bristle', 'Dual Bristle Gouache', 'watercolor', {
    baseSize: 36, opacity: 0.88, spacing: 0.14, scatter: 0.06, tiltShading: true, wetMix: 0.5, tipId: 'bristle-primary',
    dualTipId: 'bristle-secondary', pressureCurve: [0.22, 0.18, 0.78, 0.88], stabilizer: { level: 4, forceFadeStart: 0.05, forceFadeEnd: 0.07 },
  }),

  // Ink & Sumi variants
  mk('sumi-wash', 'Sumi Ink Wash', 'ink', {
    baseSize: 32, opacity: 0.78, spacing: 0.1, tiltShading: true, wetMix: 0.48, pressureCurve: [0.28, 0.12, 0.7, 0.92],
    stabilizer: { level: 5, forceFadeStart: 0.1, forceFadeEnd: 0.14 },
  }),
  mk('fude-brush-pen', 'Fude Calligraphy Ink', 'ink', {
    baseSize: 24, opacity: 1, spacing: 0.07, tiltShading: true, pressureCurve: [0.38, 0.04, 0.58, 0.96],
    stabilizer: { level: 7, forceFadeStart: 0.16, forceFadeEnd: 0.22, mode: 'fast_strokes' },
  }),
  mk('dry-brush-ink', 'Dry Bristle Ink', 'ink', {
    baseSize: 26, opacity: 0.9, spacing: 0.16, scatter: 0.14, tiltShading: true, dualTipId: 'dry-grain',
    pressureCurve: [0.3, 0.1, 0.7, 0.9], stabilizer: { level: 4, forceFadeStart: 0.1, forceFadeEnd: 0.15 },
  }),
  mk('comic-india-ink', 'Comic India Ink', 'ink', {
    baseSize: 16, opacity: 1, spacing: 0.08, pressureCurve: [0.32, 0.08, 0.68, 0.94],
    stabilizer: { level: 8, forceFadeStart: 0.14, forceFadeEnd: 0.16, mode: 'fast_strokes' },
  }),

  // Airbrush & Spray variants
  mk('hard-airbrush', 'Hard Focus Airbrush', 'airbrush', {
    baseSize: 42, opacity: 0.65, spacing: 0.08, scatter: 0.02, pressureCurve: [0.1, 0.1, 0.9, 0.9],
    stabilizer: { level: 3, forceFadeStart: 0, forceFadeEnd: 0 },
  }),
  mk('soft-spray-mist', 'Fine Mist Spray', 'airbrush', {
    baseSize: 72, opacity: 0.35, spacing: 0.18, scatter: 0.45, pressureCurve: [0.15, 0.1, 0.85, 0.9],
    stabilizer: { level: 1, forceFadeStart: 0, forceFadeEnd: 0 },
  }),
  mk('spatter-spray', 'Coarse Paint Spatter', 'airbrush', {
    baseSize: 56, opacity: 0.72, spacing: 0.26, scatter: 0.68, pressureCurve: [0.2, 0.1, 0.8, 0.9],
    stabilizer: { level: 1, forceFadeStart: 0, forceFadeEnd: 0 },
  }),

  // Effect brushes
  mk('cloud-puff', 'Cumulus Cloud Scatter', 'effect', {
    baseSize: 68, opacity: 0.55, spacing: 0.38, scatter: 0.52, tiltShading: true, wetMix: 0.18,
    pressureCurve: [0.18, 0.22, 0.82, 0.85], stabilizer: { level: 2, forceFadeStart: 0.04, forceFadeEnd: 0.04 },
  }),
  mk('star-dust', 'Starlight Sparkle', 'effect', {
    baseSize: 28, opacity: 0.88, spacing: 0.55, scatter: 0.78, pressureCurve: [0.1, 0.1, 0.9, 0.9],
    stabilizer: { level: 0, forceFadeStart: 0, forceFadeEnd: 0 },
  }),
  mk('stipple-halftone', 'Stipple Dot Scatter', 'effect', {
    baseSize: 18, opacity: 0.9, spacing: 0.42, scatter: 0.62, pressureCurve: [0.2, 0.1, 0.8, 0.9],
    stabilizer: { level: 1, forceFadeStart: 0, forceFadeEnd: 0 },
  }),
  mk('foliage-cluster', 'Dual Foliage Cluster', 'effect', {
    baseSize: 40, opacity: 0.85, spacing: 0.46, scatter: 0.58, tiltShading: true, tipId: 'leaf-cluster', dualTipId: 'leaf-shadow',
    pressureCurve: [0.2, 0.15, 0.8, 0.88], stabilizer: { level: 2, forceFadeStart: 0.02, forceFadeEnd: 0.02 },
  }),

  // Real CC0 Open-Source MyPaint (.myb) artist brushes
  ...OPEN_SOURCE_MYB_PRESETS,
];
