import { HsvColor } from '../../types/gopaint/studio';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const val = clamp(v, 0, 100) / 100;
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) [rPrime, gPrime, bPrime] = [c, x, 0];
  else if (hue < 120) [rPrime, gPrime, bPrime] = [x, c, 0];
  else if (hue < 180) [rPrime, gPrime, bPrime] = [0, c, x];
  else if (hue < 240) [rPrime, gPrime, bPrime] = [0, x, c];
  else if (hue < 300) [rPrime, gPrime, bPrime] = [x, 0, c];
  else [rPrime, gPrime, bPrime] = [c, 0, x];

  return [
    Math.round((rPrime + m) * 255),
    Math.round((gPrime + m) * 255),
    Math.round((bPrime + m) * 255),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hsvToHex(hsv: HsvColor): string {
  const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
  return rgbToHex(r, g, b);
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  if (h < 0) h += 360;

  return {
    h: Math.round(h),
    s: Math.round(max === 0 ? 0 : (delta / max) * 100),
    v: Math.round(max * 100),
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) return [58, 107, 148];
  const value = parseInt(clean, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function hexToHsv(hex: string): HsvColor {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHsv(r, g, b);
}

export function pointToSv(nx: number, ny: number): { s: number; v: number } {
  return {
    s: Math.round(clamp(nx, 0, 1) * 100),
    v: Math.round((1 - clamp(ny, 0, 1)) * 100),
  };
}

export function vectorToHue(dx: number, dy: number): number {
  const rad = Math.atan2(dy, dx);
  const deg = (rad * 180) / Math.PI + 90;
  return Math.round(((deg % 360) + 360) % 360);
}

export function discPointToSv(nx: number, ny: number): { s: number; v: number } {
  let dx = (nx - 0.5) * 2;
  let dy = (ny - 0.5) * 2;
  const dist = Math.hypot(dx, dy);
  if (dist > 1) {
    dx /= dist;
    dy /= dist;
  }
  return {
    s: Math.round(clamp((dx + 1) / 2, 0, 1) * 100),
    v: Math.round(clamp(1 - (dy + 1) / 2, 0, 1) * 100),
  };
}

export function svToDiscPoint(s: number, v: number): { xPct: number; yPct: number } {
  let dx = (clamp(s, 0, 100) / 100) * 2 - 1;
  let dy = (1 - clamp(v, 0, 100) / 100) * 2 - 1;
  const dist = Math.hypot(dx, dy);
  if (dist > 1) {
    dx /= dist;
    dy /= dist;
  }
  return {
    xPct: ((dx + 1) / 2) * 100,
    yPct: ((dy + 1) / 2) * 100,
  };
}

export const INITIAL_RECENT_COLORS: readonly string[] = [
  '#2F6690', '#94B8D7', '#0D0D0F', '#1A1A1D', '#F51B00',
  '#D9B4A6', '#EFE3DF', '#454469', '#E8DDD9', '#8C6653',
];

export const HIDUP_BARU_SWATCHES: readonly string[] = [
  '#FFF6C7', '#FFD5B5', '#FFB8B1', '#FFC5D0', '#C6A8FF', '#99B7FF', '#A0DCFF', '#B7F4E4', '#B9F6CA', '#C8FF9E',
  '#FFE799', '#FFB482', '#FF998C', '#FF98B5', '#A97FFF', '#739BFF', '#72C9FF', '#8EEAD4', '#81F0C0', '#96F48A',
  '#FFE066', '#FFA068', '#FF7882', '#F264A0', '#8E62FF', '#4D7FFF', '#50B7FF', '#62E2D0', '#5CE6B8', '#5EE877',
];

export const PALETTE_CARDS: readonly { name: string; colors: readonly string[] }[] = [
  { name: 'Hidup baru', colors: HIDUP_BARU_SWATCHES.slice(0, 10) },
  { name: 'Langit Senja', colors: ['#1E293B', '#334155', '#475569', '#64748B', '#F97316', '#FB923C', '#FDBA74', '#FDE68A', '#93C5FD', '#3B82F6'] },
  { name: 'Botani', colors: ['#14532D', '#166534', '#15803D', '#22C55E', '#86EFAC', '#D9F99D', '#FEF08A', '#D6D3D1', '#A8A29E', '#57534E'] },
  { name: 'Monokrom', colors: ['#09090B', '#18181B', '#27272A', '#3F3F46', '#52525B', '#71717A', '#A1A1AA', '#D4D4D8', '#E4E4E7', '#FAFAFA'] },
];
