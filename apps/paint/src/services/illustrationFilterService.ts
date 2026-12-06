import { evaluateEffects, buildCanvasFilterString, type EffectDefinition } from '@studio/core';
import type { FilterKind, FilterParams } from '../types/threeDAndFilterTypes';

const clampByte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function parseHexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '').trim();
  const full = c.length === 3 ? c[0] + c[0] + c[1] + c[1] + c[2] + c[2] : c.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function buildCoreEffectDefinition(
  kind: FilterKind, params: FilterParams = {}
): EffectDefinition | null {
  const radius = Math.max(0, params.radius ?? 4);
  const strength = Math.max(0, params.strength ?? 0.8);
  const angleRad = ((params.angleDeg ?? 0) * Math.PI) / 180;
  const color = params.colorHex ?? '#000000';

  switch (kind) {
    case 'gaussianBlur':
      return { type: 'gaussianBlur', radius: { value: radius } };
    case 'directionalBlur':
      return { type: 'directionalBlur', distance: { value: radius }, angle: { value: angleRad } };
    case 'glow':
      return { type: 'glow', color: { value: color }, radius: { value: radius }, intensity: { value: strength } };
    case 'dropShadow':
      return {
        type: 'dropShadow',
        color: { value: color },
        blur: { value: radius },
        offset: { value: { x: Math.cos(angleRad) * Math.max(2, radius), y: Math.sin(angleRad) * Math.max(2, radius) } },
        opacity: { value: Math.min(1, strength) },
      };
    case 'colorAdjust':
      return {
        type: 'colorAdjustment',
        brightness: { value: params.brightness ?? 0 },
        contrast: { value: params.contrast ?? 0 },
        saturation: { value: params.saturation ?? 0 },
        hueShift: { value: 0 },
      };
    default:
      return null;
  }
}

export function getCoreCanvasFilterCss(kind: FilterKind, params: FilterParams = {}): string {
  const def = buildCoreEffectDefinition(kind, params);
  return def ? buildCanvasFilterString(evaluateEffects([def], 0)) : 'none';
}

function boxBlurPass(src: Uint8ClampedArray, w: number, h: number, radius: number): Uint8ClampedArray {
  const r = Math.max(1, Math.min(32, Math.round(radius)));
  const span = r * 2 + 1;
  const tmp = new Uint8ClampedArray(src.length);
  const dst = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rS = 0, gS = 0, bS = 0, aS = 0;
      for (let k = -r; k <= r; k++) {
        const i = (y * w + Math.max(0, Math.min(w - 1, x + k))) * 4;
        rS += src[i]; gS += src[i + 1]; bS += src[i + 2]; aS += src[i + 3];
      }
      const o = (y * w + x) * 4;
      tmp[o] = rS / span; tmp[o + 1] = gS / span; tmp[o + 2] = bS / span; tmp[o + 3] = aS / span;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rS = 0, gS = 0, bS = 0, aS = 0;
      for (let k = -r; k <= r; k++) {
        const i = (Math.max(0, Math.min(h - 1, y + k)) * w + x) * 4;
        rS += tmp[i]; gS += tmp[i + 1]; bS += tmp[i + 2]; aS += tmp[i + 3];
      }
      const o = (y * w + x) * 4;
      dst[o] = rS / span; dst[o + 1] = gS / span; dst[o + 2] = bS / span; dst[o + 3] = aS / span;
    }
  }
  return dst;
}

function directionalBlurPx(src: Uint8ClampedArray, w: number, h: number, radius: number, angleDeg: number): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src.length);
  const dist = Math.max(1, radius);
  const samples = Math.min(17, Math.max(3, Math.round(dist) * 2 + 1));
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * dist, dy = Math.sin(rad) * dist;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rS = 0, gS = 0, bS = 0, aS = 0;
      for (let s = 0; s < samples; s++) {
        const t = samples === 1 ? 0 : s / (samples - 1) - 0.5;
        const sx = Math.max(0, Math.min(w - 1, Math.round(x + dx * t)));
        const sy = Math.max(0, Math.min(h - 1, Math.round(y + dy * t)));
        const i = (sy * w + sx) * 4;
        rS += src[i]; gS += src[i + 1]; bS += src[i + 2]; aS += src[i + 3];
      }
      const o = (y * w + x) * 4;
      dst[o] = rS / samples; dst[o + 1] = gS / samples; dst[o + 2] = bS / samples; dst[o + 3] = aS / samples;
    }
  }
  return dst;
}

function autoOutlinePx(src: Uint8ClampedArray, w: number, h: number, radius: number, colorHex: string): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src);
  const r = Math.max(1, Math.min(20, Math.round(radius))), r2 = r * r;
  const [or, og, ob] = parseHexRgb(colorHex);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (src[o + 3] > 20) continue;
      let maxA = 0;
      for (let ky = -r; ky <= r && maxA < 255; ky++) {
        const sy = y + ky;
        if (sy < 0 || sy >= h) continue;
        for (let kx = -r; kx <= r; kx++) {
          if (kx * kx + ky * ky > r2) continue;
          const sx = x + kx;
          if (sx >= 0 && sx < w) {
            const a = src[(sy * w + sx) * 4 + 3];
            if (a > maxA) maxA = a;
          }
        }
      }
      if (maxA > 20) { dst[o] = or; dst[o + 1] = og; dst[o + 2] = ob; dst[o + 3] = maxA; }
    }
  }
  return dst;
}

export function applyIllustrationFilter(
  src: Uint8ClampedArray, w: number, h: number, kind: FilterKind, params: FilterParams = {}
): Uint8ClampedArray {
  if (w <= 0 || h <= 0) return new Uint8ClampedArray(src.length);
  const radius = Math.max(1, params.radius ?? 3);
  const strength = Math.max(0, params.strength ?? 0.8);

  if (kind === 'gaussianBlur') return boxBlurPass(src, w, h, radius);
  if (kind === 'directionalBlur') return directionalBlurPx(src, w, h, radius, params.angleDeg ?? 0);
  if (kind === 'autoOutline') return autoOutlinePx(src, w, h, radius, params.colorHex ?? '#111111');

  const dst = new Uint8ClampedArray(src.length);
  if (kind === 'glow') {
    const bright = new Uint8ClampedArray(src.length);
    for (let i = 0; i < src.length; i += 4) {
      const lum = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
      if (lum > 0.35 && src[i + 3] > 0) {
        bright[i] = src[i]; bright[i + 1] = src[i + 1]; bright[i + 2] = src[i + 2]; bright[i + 3] = src[i + 3];
      }
    }
    const bl = boxBlurPass(bright, w, h, radius);
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = clampByte(src[i] + bl[i] * strength);
      dst[i + 1] = clampByte(src[i + 1] + bl[i + 1] * strength);
      dst[i + 2] = clampByte(src[i + 2] + bl[i + 2] * strength);
      dst[i + 3] = clampByte(Math.max(src[i + 3], bl[i + 3] * strength));
    }
    return dst;
  }

  if (kind === 'dropShadow') {
    const [sr, sg, sb] = parseHexRgb(params.colorHex ?? '#000000');
    const rad = ((params.angleDeg ?? 45) * Math.PI) / 180;
    const ox = Math.round(Math.cos(rad) * radius), oy = Math.round(Math.sin(rad) * radius);
    const sh = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x - ox, sy = y - oy;
        if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
          const sa = src[(sy * w + sx) * 4 + 3];
          if (sa > 0) {
            const di = (y * w + x) * 4;
            sh[di] = sr; sh[di + 1] = sg; sh[di + 2] = sb; sh[di + 3] = clampByte(sa * Math.min(1, strength));
          }
        }
      }
    }
    const bl = boxBlurPass(sh, w, h, Math.max(1, Math.round(radius * 0.5)));
    for (let i = 0; i < src.length; i += 4) {
      const fa = src[i + 3] / 255, ba = (bl[i + 3] / 255) * (1 - fa), outA = fa + ba;
      if (outA > 1e-4) {
        dst[i] = clampByte((src[i] * fa + bl[i] * ba) / outA);
        dst[i + 1] = clampByte((src[i + 1] * fa + bl[i + 1] * ba) / outA);
        dst[i + 2] = clampByte((src[i + 2] * fa + bl[i + 2] * ba) / outA);
        dst[i + 3] = clampByte(outA * 255);
      }
    }
    return dst;
  }

  if (kind === 'colorAdjust') {
    const bOff = (params.brightness ?? 0) * 255, cF = 1 + (params.contrast ?? 0), sF = 1 + (params.saturation ?? 0);
    for (let i = 0; i < src.length; i += 4) {
      const r = (src[i] - 128) * cF + 128 + bOff;
      const g = (src[i + 1] - 128) * cF + 128 + bOff;
      const b = (src[i + 2] - 128) * cF + 128 + bOff;
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      dst[i] = clampByte(gray + (r - gray) * sF);
      dst[i + 1] = clampByte(gray + (g - gray) * sF);
      dst[i + 2] = clampByte(gray + (b - gray) * sF);
      dst[i + 3] = src[i + 3];
    }
    return dst;
  }

  if (kind === 'chromaticAberration') {
    const shift = Math.max(1, Math.round(radius));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const rx = Math.min(w - 1, x + shift), bx = Math.max(0, x - shift), i = (y * w + x) * 4;
        dst[i] = src[(y * w + rx) * 4];
        dst[i + 1] = src[i + 1];
        dst[i + 2] = src[(y * w + bx) * 4 + 2];
        dst[i + 3] = Math.max(src[i + 3], src[(y * w + rx) * 4 + 3], src[(y * w + bx) * 4 + 3]);
      }
    }
    return dst;
  }

  const spacing = Math.max(2, Math.round(params.dotSpacing ?? 6)), half = spacing * 0.5;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = src[i + 3];
      if (a === 0) continue;
      const lum = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
      const dist = Math.hypot((x % spacing) + 0.5 - half, (y % spacing) + 0.5 - half);
      const ink = dist <= (1 - lum) * half * 1.15 ? 20 : 248;
      dst[i] = ink; dst[i + 1] = ink; dst[i + 2] = ink; dst[i + 3] = a;
    }
  }
  return dst;
}
