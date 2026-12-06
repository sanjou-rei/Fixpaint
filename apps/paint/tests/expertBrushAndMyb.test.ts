import { describe, expect, it } from 'vitest';
import { BUILTIN_BRUSH_TIPS, BUILTIN_GRAIN_TEXTURES } from '../src/data/brushTipAssets';
import { OPEN_SOURCE_MYB_PRESETS, SAMPLE_MYB_RAW_JSON } from '../src/data/openSourceMybPresets';
import {
  DEFAULT_BRUSH_PRESETS,
  exportBrushPresetJson,
  generateStampBatch,
  importBrushPresetJson,
} from '../src/services/brushEngineService';
import { parseMybBrush } from '../src/services/mybParserService';
import type { AbrBrushTip, BrushPreset } from '../src/types/brushEngineTypes';
import type { StylusPoint } from '../src/types/inputAndCanvasTypes';

function pt(x: number, y: number, pressure = 0.75, tiltX = 20, tiltY = -10, timestamp = 0): StylusPoint {
  return { x, y, pressure, tiltX, tiltY, timestamp, pointerType: 'pen' };
}

describe('Open-Source MyPaint (.myb CC0) Importer & Built-in Tip/Grain Bitmaps', () => {
  it('bundles 14 non-empty 64x64 brush tips and 7 tileable grain textures', () => {
    expect(BUILTIN_BRUSH_TIPS.length).toBeGreaterThanOrEqual(14);
    expect(BUILTIN_GRAIN_TEXTURES.length).toBeGreaterThanOrEqual(7);
    for (const tip of [...BUILTIN_BRUSH_TIPS, ...BUILTIN_GRAIN_TEXTURES]) {
      expect(tip.width).toBe(64);
      expect(tip.height).toBe(64);
      expect(tip.alphaMask).toHaveLength(64 * 64);
      expect(tip.alphaMask.some((v) => v > 0)).toBe(true);
    }
  });

  it('parses authentic CC0 MyPaint .myb JSON into full 10-tab GoPaint BrushPreset', () => {
    const parsed = parseMybBrush(SAMPLE_MYB_RAW_JSON, { id: 'test-water', displayName: 'Deevad Water' });
    expect(parsed.id).toBe('myb-test-water');
    expect(parsed.category).toBe('watercolor');
    expect(parsed.wetMix).toBeGreaterThan(0.4);
    expect(parsed.shape?.roundness).toBeLessThan(0.6);
    expect(parsed.grain?.grainId).toBe('grain-cold-press');
    expect(parsed.rendering?.wetEdges).toBeGreaterThan(0.5);
    expect(parsed.about?.license).toContain('CC0');

    expect(OPEN_SOURCE_MYB_PRESETS.length).toBeGreaterThanOrEqual(9);
    const calligraphy = OPEN_SOURCE_MYB_PRESETS.find((p) => p.id.includes('calligraphy'));
    expect(calligraphy).toBeDefined();
    expect(calligraphy!.shape!.roundness).toBeLessThan(0.25);
    expect(calligraphy!.shape!.rotationDeg).toBeGreaterThan(40);
  });

  it('throws descriptive error on invalid .myb input', () => {
    expect(() => parseMybBrush('{}')).toThrow(/missing settings/);
  });
});

describe('10-Tab GoPaint Expert Brush Dynamics Engine', () => {
  const tipMap = new Map<string, AbrBrushTip>(
    [...BUILTIN_BRUSH_TIPS, ...BUILTIN_GRAIN_TEXTURES].map((t) => [t.id, t])
  );
  const stroke = Array.from({ length: 12 }, (_, i) => pt(i * 20, i * 10, 0.8, 30, -15, i * 8));

  it('applies Tab 1 (Penurunan falloff & Jitter), Tab 2 (Roundness & Stroke Angle), and Tab 3 (Grain)', () => {
    const preset: BrushPreset = {
      ...DEFAULT_BRUSH_PRESETS[0],
      baseSize: 24,
      spacing: 0.25,
      stroke: {
        falloff: 0.8, streamlineAmount: 0.5, streamlinePressure: 0.2,
        taperSize: 0.2, taperOpacity: 0.1, taperPressure: 1, taperTip: 0.8,
        jitterSize: 0.2, jitterOpacity: 0.1,
      },
      shape: {
        keepRgb: false, lockRotation: false, scatter: 0.1, rotationDeg: 15,
        randomRotation: false, inputControl: 'stroke', roundness: 0.35, hardness: 0.7,
      },
      grain: {
        grainId: 'grain-cold-press', mode: 'texturized', adaptive: true,
        depth: 0.6, scale: 0.4, brightness: 1, zoom: 1,
      },
    };
    const dabs = generateStampBatch(stroke, preset, [0.2, 0.4, 0.8, 1], tipMap);
    expect(dabs.length).toBeGreaterThan(6);
    expect(dabs[dabs.length - 1].opacity).toBeLessThan(dabs[1].opacity);
    expect(dabs[2].roundness).toBeCloseTo(0.35, 3);
    expect(dabs[2].grainTextureId).toBe('grain-cold-press');
    expect(dabs[2].grainMoving).toBe(false);
  });

  it('applies Tab 4 (Wet Edges), Tab 6 (Color Dynamics HSV), Tab 8 (Dual Brush), and Tab 9 (Min/Max Limits)', () => {
    const preset: BrushPreset = {
      ...DEFAULT_BRUSH_PRESETS[0],
      dualTipId: 'bristle-secondary',
      rendering: { mode: 'glaze', flow: 0.8, wetEdges: 0.7, burntEdges: 0.2, blendMode: 'normal' },
      colorDynamics: {
        stampHue: 0.6, stampSaturation: 0.3, stampBrightness: 0.2, secondaryColorMix: 0,
        strokeHue: 0.1, strokeSaturation: 0.1, pressureHue: 0.2, pressureBrightness: 0.1,
      },
      dualBrush: { enabled: true, blendMode: 'subtract', sizeRatio: 0.8, spacing: 0.2, jitter: 0.1 },
      general: {
        stampPreview: true, previewSizePct: 20, smudgeAmount: 75, smudgeMode: 'basic',
        maxSizePct: 120, minSizePct: 50, maxOpacityPct: 90, minOpacityPct: 10, screenOrientation: true,
      },
    };
    const baseColor: [number, number, number, number] = [0.8, 0.2, 0.2, 1];
    const dabs = generateStampBatch(stroke, preset, baseColor, tipMap);
    expect(dabs.length).toBeGreaterThan(4);
    expect(dabs[0].dualTextureId).toBe('bristle-secondary');
    expect(dabs[0].dualMode).toBe(1);
    expect(dabs[0].wetEdges).toBeGreaterThanOrEqual(0.7);
    expect(dabs.some((d) => Math.abs(d.colorRgba[1] - baseColor[1]) > 0.02)).toBe(true);
    for (const d of dabs) {
      expect(d.size).toBeGreaterThanOrEqual(preset.baseSize * 0.5 - 1e-3);
      expect(d.opacity).toBeLessThanOrEqual(0.9 + 1e-3);
    }

    const roundTripped = importBrushPresetJson(exportBrushPresetJson(preset));
    expect(roundTripped).toEqual(preset);
  });
});
