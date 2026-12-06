import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BRUSH_PRESETS,
  exportBrushPresetJson,
  importBrushPresetJson,
} from '../src/services/brushEngineService';
import {
  computeHarmony,
  hexToOklab,
  hexToRgb,
  hsvToRgb,
  linearToSrgb,
  oklabToOklch,
  oklchToHex,
  pushRecentColor,
  rgbToHex,
  rgbToHsv,
  srgbToLinear,
} from '../src/services/colorHarmonyService';

const HEX_RE = /^#[0-9a-f]{6}$/;

function hueDeltaDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

describe('Color Harmony Service (HSV, sRGB/Linear, OKLab/OKLCH, Harmony, Recent)', () => {
  it('hexToRgb and rgbToHex normalize to lowercase #rrggbb and clamp channels', () => {
    expect(hexToRgb('#38BDF8')).toEqual([56, 189, 248]);
    expect(hexToRgb('#abc')).toEqual([170, 187, 204]);
    expect(rgbToHex(56, 189, 248)).toBe('#38bdf8');
    expect(rgbToHex(-10, 300, 15.6)).toBe('#00ff10');
    expect(() => hexToRgb('not-hex')).toThrow();
  });

  it('rgbToHsv and hsvToRgb use [0..360, 0..1, 0..1] and round-trip accurately', () => {
    expect(rgbToHsv(255, 0, 0)).toEqual([0, 1, 1]);
    expect(rgbToHsv(0, 255, 0)).toEqual([120, 1, 1]);
    expect(rgbToHsv(0, 0, 255)).toEqual([240, 1, 1]);
    expect(rgbToHsv(128, 128, 128)[1]).toBe(0);

    const samples: [number, number, number][] = [
      [56, 189, 248],
      [245, 158, 11],
      [16, 185, 129],
      [244, 63, 94],
      [0, 0, 0],
      [255, 255, 255],
    ];
    for (const [r, g, b] of samples) {
      const [h, s, v] = rgbToHsv(r, g, b);
      const [r2, g2, b2] = hsvToRgb(h, s, v);
      expect(Math.abs(r2 - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(g2 - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(b2 - b)).toBeLessThanOrEqual(1);
    }
  });

  it('srgbToLinear and linearToSrgb round-trip across [0, 1]', () => {
    for (const x of [0, 0.02, 0.04045, 0.2, 0.5, 0.85, 1]) {
      expect(linearToSrgb(srgbToLinear(x))).toBeCloseTo(x, 6);
    }
  });

  it('hexToOklab -> oklabToOklch -> oklchToHex round-trips within +-1 per RGB channel', () => {
    const swatches = [
      '#000000',
      '#ffffff',
      '#ff0000',
      '#00ff00',
      '#0000ff',
      '#38bdf8',
      '#f59e0b',
      '#10b981',
      '#f43f5e',
      '#7c6d5f',
    ];
    for (const hex of swatches) {
      const [r1, g1, b1] = hexToRgb(hex);
      const [L, a, b] = hexToOklab(hex);
      const [lchL, lchC, lchH] = oklabToOklch(L, a, b);
      const out = oklchToHex(lchL, lchC, lchH);
      expect(out).toMatch(HEX_RE);
      const [r2, g2, b2] = hexToRgb(out);
      expect(Math.abs(r2 - r1)).toBeLessThanOrEqual(1);
      expect(Math.abs(g2 - g1)).toBeLessThanOrEqual(1);
      expect(Math.abs(b2 - b1)).toBeLessThanOrEqual(1);
    }
  });

  it('oklchToHex binary-search chroma reduction keeps out-of-gamut colors valid #rrggbb', () => {
    const out1 = oklchToHex(0.7, 0.45, 145);
    const out2 = oklchToHex(0.65, 0.5, 25);
    const out3 = oklchToHex(0.5, 0.4, 310);
    expect(out1).toMatch(HEX_RE);
    expect(out2).toMatch(HEX_RE);
    expect(out3).toMatch(HEX_RE);
  });

  it('computeHarmony returns exact swatch counts and OKLCH hue offsets within +-2 degrees for vibrant in-gamut colors', () => {
    // Moderate-chroma vibrant color whose rotated hues remain well inside sRGB gamut
    const baseHex = '#4f8dc9';
    const [, , baseH] = oklabToOklch(...hexToOklab(baseHex));

    const comp = computeHarmony(baseHex, 'complementary');
    expect(comp).toHaveLength(2);
    expect(comp[0]).toBe(baseHex);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(comp[1]))[2], baseH + 180)).toBeLessThanOrEqual(2);

    const split = computeHarmony(baseHex, 'split');
    expect(split).toHaveLength(3);
    expect(split[0]).toBe(baseHex);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(split[1]))[2], baseH + 150)).toBeLessThanOrEqual(2);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(split[2]))[2], baseH - 150)).toBeLessThanOrEqual(2);

    const analogous = computeHarmony(baseHex, 'analogous');
    expect(analogous).toHaveLength(3);
    expect(analogous[1]).toBe(baseHex);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(analogous[0]))[2], baseH - 30)).toBeLessThanOrEqual(2);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(analogous[2]))[2], baseH + 30)).toBeLessThanOrEqual(2);

    const triadic = computeHarmony(baseHex, 'triadic');
    expect(triadic).toHaveLength(3);
    expect(triadic[0]).toBe(baseHex);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(triadic[1]))[2], baseH + 120)).toBeLessThanOrEqual(2);
    expect(hueDeltaDeg(oklabToOklch(...hexToOklab(triadic[2]))[2], baseH + 240)).toBeLessThanOrEqual(2);
  });

  it('computeHarmony produces valid #rrggbb strings for edge colors (black, white, saturated primaries)', () => {
    const edges = ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff'];
    for (const hex of edges) {
      for (const mode of ['complementary', 'split', 'analogous', 'triadic'] as const) {
        const swatches = computeHarmony(hex, mode);
        expect(swatches.length).toBeGreaterThanOrEqual(2);
        for (const s of swatches) {
          expect(s).toMatch(HEX_RE);
        }
      }
    }
  });

  it('pushRecentColor normalizes lowercase hex, deduplicates, prepends newest, and caps at max', () => {
    let list: string[] = [];
    list = pushRecentColor(list, '#AABBCC');
    list = pushRecentColor(list, '#112233');
    list = pushRecentColor(list, '#aabbcc');
    expect(list).toEqual(['#aabbcc', '#112233']);

    for (let i = 0; i < 15; i++) {
      list = pushRecentColor(list, rgbToHex(i * 15, 50, 100), 12);
    }
    expect(list).toHaveLength(12);
    expect(list[0]).toBe(rgbToHex(14 * 15, 50, 100));
  });
});

describe('Default Brush Presets Catalog (>= 25 presets & JSON exchange)', () => {
  const VALID_CATEGORIES = new Set(['pen', 'pencil', 'watercolor', 'ink', 'airbrush', 'effect', 'imported']);

  it('has >= 25 unique presets and preserves the 5 legacy presets first in exact order', () => {
    expect(DEFAULT_BRUSH_PRESETS.length).toBeGreaterThanOrEqual(25);
    const ids = DEFAULT_BRUSH_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(DEFAULT_BRUSH_PRESETS.length);

    expect(ids.slice(0, 5)).toEqual([
      'round-pen',
      'csp-g-pen',
      'gopaint-pencil',
      'gopaint-wet-watercolor',
      'soft-airbrush',
    ]);
    expect(DEFAULT_BRUSH_PRESETS[0].baseSize).toBe(16);
    expect(DEFAULT_BRUSH_PRESETS[1].opacity).toBe(1);
    expect(DEFAULT_BRUSH_PRESETS[2].tiltShading).toBe(true);
    expect(DEFAULT_BRUSH_PRESETS[3].wetMix).toBe(0.58);
    expect(DEFAULT_BRUSH_PRESETS[4].baseSize).toBe(64);
  });

  it('validates all preset categories, ranges, and JSON export/import round-trips', () => {
    for (const preset of DEFAULT_BRUSH_PRESETS) {
      expect(VALID_CATEGORIES.has(preset.category)).toBe(true);
      expect(preset.baseSize).toBeGreaterThan(0);
      expect(preset.opacity).toBeGreaterThanOrEqual(0);
      expect(preset.opacity).toBeLessThanOrEqual(1);
      expect(preset.spacing).toBeGreaterThanOrEqual(0.01);
      expect(preset.spacing).toBeLessThanOrEqual(5);
      expect(preset.scatter).toBeGreaterThanOrEqual(0);
      expect(preset.scatter).toBeLessThanOrEqual(1);
      expect(preset.wetMix).toBeGreaterThanOrEqual(0);
      expect(preset.wetMix).toBeLessThanOrEqual(1);
      expect(preset.stabilizer.level).toBeGreaterThanOrEqual(0);
      expect(preset.stabilizer.level).toBeLessThanOrEqual(10);
      expect(preset.pressureCurve).toHaveLength(4);
      for (const c of preset.pressureCurve) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      }

      const roundTripped = importBrushPresetJson(exportBrushPresetJson(preset));
      expect(roundTripped).toEqual(preset);
    }
  });
});
