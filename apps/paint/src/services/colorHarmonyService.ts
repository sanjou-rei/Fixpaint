import type { HarmonyMode } from '../types/colorAndQuickBarTypes';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrapDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Normalizes a hex color (#rgb or #rrggbb) into lowercase #rrggbb, or null if invalid.
 */
export function normalizeHex(hex: string): string | null {
  const raw = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    const [r, g, b] = raw;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toLowerCase()}`;
  }
  return null;
}

/**
 * Parses #rgb or #rrggbb hex string into [r, g, b] in 0..255.
 */
export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex);
  if (!norm) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const n = parseInt(norm.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Formats 0..255 RGB channels as lowercase #rrggbb.
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.round(clamp(Number.isFinite(v) ? v : 0, 0, 255)).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

/**
 * Converts 0..255 sRGB to HSV where H is [0, 360), S is [0, 1], V is [0, 1].
 */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta > 1e-7) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  const s = max <= 1e-7 ? 0 : delta / max;
  return [wrapDeg(h), clamp(s, 0, 1), clamp(max, 0, 1)];
}

/**
 * Converts HSV ([0..360, 0..1, 0..1]) to 0..255 RGB integers.
 */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hw = wrapDeg(Number.isFinite(h) ? h : 0);
  const sn = clamp(Number.isFinite(s) ? s : 0, 0, 1);
  const vn = clamp(Number.isFinite(v) ? v : 0, 0, 1);
  const c = vn * sn;
  const x = c * (1 - Math.abs(((hw / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hw < 60) [rp, gp, bp] = [c, x, 0];
  else if (hw < 120) [rp, gp, bp] = [x, c, 0];
  else if (hw < 180) [rp, gp, bp] = [0, c, x];
  else if (hw < 240) [rp, gp, bp] = [0, x, c];
  else if (hw < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return [Math.round((rp + m) * 255), Math.round((gp + m) * 255), Math.round((bp + m) * 255)];
}

/**
 * Converts normalized sRGB channel [0, 1] to linear light [0, 1].
 */
export function srgbToLinear(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

/**
 * Converts linear light channel [0, 1] to normalized sRGB [0, 1].
 */
export function linearToSrgb(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

/**
 * Converts hex color to Bjorn Ottosson OKLab [L, a, b].
 */
export function hexToOklab(hex: string): [number, number, number] {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = srgbToLinear(r8 / 255);
  const g = srgbToLinear(g8 / 255);
  const b = srgbToLinear(b8 / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  return [
    0.2104542553 * lRoot + 0.7936177850 * mRoot - 0.0040720468 * sRoot,
    1.9779984951 * lRoot - 2.4285922050 * mRoot + 0.4505937099 * sRoot,
    0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.8086757660 * sRoot,
  ];
}

/**
 * Converts OKLab [L, a, b] to cylindrical OKLCH [L, C, H_deg].
 */
export function oklabToOklch(l: number, a: number, b: number): [number, number, number] {
  const c = Math.hypot(a, b);
  const h = c < 1e-7 ? 0 : wrapDeg((Math.atan2(b, a) * 180) / Math.PI);
  return [l, c, h];
}

function oklabToLinearRgb(l: number, a: number, b: number): [number, number, number] {
  const lRoot = l + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = l - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = lRoot * lRoot * lRoot;
  const m3 = mRoot * mRoot * mRoot;
  const s3 = sRoot * sRoot * sRoot;

  return [
    +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3,
  ];
}

function inLinearSrgbGamut(rgb: [number, number, number]): boolean {
  return rgb[0] >= 0 && rgb[0] <= 1 && rgb[1] >= 0 && rgb[1] <= 1 && rgb[2] >= 0 && rgb[2] <= 1;
}

/**
 * Converts OKLCH [L, C, H_deg] to in-gamut lowercase #rrggbb using chroma binary-search reduction.
 */
export function oklchToHex(l: number, c: number, h: number): string {
  const ln = clamp(Number.isFinite(l) ? l : 0, 0, 1);
  if (ln <= 0) return '#000000';
  if (ln >= 1) return '#ffffff';

  const cn = Math.max(0, Number.isFinite(c) ? c : 0);
  const rad = (wrapDeg(Number.isFinite(h) ? h : 0) * Math.PI) / 180;
  const cosH = Math.cos(rad);
  const sinH = Math.sin(rad);

  let rgb = oklabToLinearRgb(ln, cn * cosH, cn * sinH);
  if (!inLinearSrgbGamut(rgb)) {
    let lo = 0;
    let hi = cn;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      const cand = oklabToLinearRgb(ln, mid * cosH, mid * sinH);
      if (inLinearSrgbGamut(cand)) {
        lo = mid;
        rgb = cand;
      } else {
        hi = mid;
      }
    }
    rgb = oklabToLinearRgb(ln, lo * cosH, lo * sinH);
  }

  return rgbToHex(
    linearToSrgb(rgb[0]) * 255,
    linearToSrgb(rgb[1]) * 255,
    linearToSrgb(rgb[2]) * 255
  );
}

/**
 * Generates OKLCH perceptual color harmonies for a base hex color.
 */
export function computeHarmony(hex: string, mode: HarmonyMode): string[] {
  const base = rgbToHex(...hexToRgb(hex));
  const [L, C, H] = oklabToOklch(...hexToOklab(base));
  const rot = (delta: number) => oklchToHex(L, C, H + delta);

  switch (mode) {
    case 'complementary':
      return [base, rot(180)];
    case 'split':
      return [base, rot(150), rot(-150)];
    case 'analogous':
      return [rot(-30), base, rot(30)];
    case 'triadic':
      return [base, rot(120), rot(240)];
  }
}

/**
 * Prepends a normalized lowercase hex swatch, deduplicates, and caps length at `max`.
 */
export function pushRecentColor(list: string[], hex: string, max = 12): string[] {
  const norm = normalizeHex(hex);
  if (!norm) return list.slice(0, Math.max(0, max));
  const cap = Math.max(0, max);
  if (cap === 0) return [];
  const filtered = list.filter((item) => normalizeHex(item) !== norm);
  return [norm, ...filtered].slice(0, cap);
}
