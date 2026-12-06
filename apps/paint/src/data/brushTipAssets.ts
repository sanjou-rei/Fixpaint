import type { AbrBrushTip } from '../types/brushEngineTypes';

const SIZE = 64;

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, period: number, seed: number): number {
  const gx = (x / period) % period;
  const gy = (y / period) % period;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const wrap = (v: number) => ((v % period) + period) % period;
  const a = hash2d(wrap(ix), wrap(iy), seed);
  const b = hash2d(wrap(ix + 1), wrap(iy), seed);
  const c = hash2d(wrap(ix), wrap(iy + 1), seed);
  const d = hash2d(wrap(ix + 1), wrap(iy + 1), seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function makeBitmap(
  id: string,
  name: string,
  fn: (nx: number, ny: number, px: number, py: number) => number
): AbrBrushTip {
  const alphaMask = new Uint8Array(SIZE * SIZE);
  for (let py = 0; py < SIZE; py++) {
    const ny = (py / (SIZE - 1)) * 2 - 1;
    for (let px = 0; px < SIZE; px++) {
      const nx = (px / (SIZE - 1)) * 2 - 1;
      const v = Math.max(0, Math.min(1, fn(nx, ny, px, py)));
      alphaMask[py * SIZE + px] = Math.round(v * 255);
    }
  }
  return { id, name, width: SIZE, height: SIZE, alphaMask };
}

/**
 * Built-in high-resolution 64x64 brush tip stamp masks (including legacy preset tipIds).
 */
export const BUILTIN_BRUSH_TIPS: ReadonlyArray<AbrBrushTip> = [
  makeBitmap('hard-round', 'Bulat Tegas (Hard Round)', (nx, ny) => {
    const d = Math.hypot(nx, ny);
    return d <= 0.88 ? 1 : d >= 1 ? 0 : (1 - d) / 0.12;
  }),
  makeBitmap('soft-round', 'Bulat Halus (Soft Air)', (nx, ny) => {
    const d = Math.min(1, Math.hypot(nx, ny));
    return Math.pow(1 - d, 1.85);
  }),
  makeBitmap('calligraphy-nib', 'Pena Kaligrafi Miring', (nx, ny) => {
    const rx = nx * 0.707 + ny * 0.707;
    const ry = (-nx * 0.707 + ny * 0.707) * 3.4;
    const d = Math.hypot(rx, ry);
    return d <= 0.82 ? 1 : d >= 1 ? 0 : (1 - d) / 0.18;
  }),
  makeBitmap('flat-chisel', 'Kuas Pipih (Flat Chisel)', (nx, ny) => {
    const box = Math.max(Math.abs(nx) * 1.05, Math.abs(ny) * 2.6);
    const bristle = 0.78 + 0.22 * Math.sin(nx * 26);
    return box > 0.95 ? 0 : (1 - Math.max(0, box - 0.78) / 0.17) * bristle;
  }),
  makeBitmap('bristle-primary', 'Bulu Kuas Cat (Bristle)', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny);
    if (d > 0.98) return 0;
    const angle = Math.atan2(ny, nx);
    const strands = 0.5 + 0.5 * Math.sin(angle * 22 + smoothNoise(px, py, 8, 3) * 4);
    return Math.pow(1 - d, 0.65) * (0.35 + 0.65 * strands);
  }),
  makeBitmap('bristle-secondary', 'Bulu Kuas Kering', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny);
    if (d > 0.95) return 0;
    const n = smoothNoise(px * 2, py * 2, 10, 11);
    return n > 0.42 ? (1 - d) * n : 0;
  }),
  makeBitmap('charcoal-chunk', 'Arang Kasar (Charcoal)', (nx, ny, px, py) => {
    const d = Math.hypot(nx * 1.15, ny * 0.92);
    if (d > 0.96) return 0;
    const grain = smoothNoise(px * 1.6, py * 1.6, 8, 19) * 0.7 + hash2d(px, py, 23) * 0.3;
    return Math.max(0, (1 - d * 0.85) * (grain > 0.28 ? grain : 0));
  }),
  makeBitmap('watercolor-fringe', 'Cat Air Tepi Basah', (nx, ny, px, py) => {
    const wobble = (smoothNoise(px, py, 12, 31) - 0.5) * 0.18;
    const d = Math.hypot(nx, ny) + wobble;
    if (d > 0.96) return 0;
    const ring = 0.62 + 0.38 * Math.exp(-Math.pow((d - 0.78) / 0.14, 2));
    return Math.min(1, ring * (1 - Math.max(0, d - 0.84) / 0.12));
  }),
  makeBitmap('dry-grain', 'Serat Tinta Kering', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny * 1.4);
    if (d > 0.96) return 0;
    const streak = smoothNoise(px * 0.6, py * 3.2, 12, 41);
    return streak > 0.36 ? (1 - d * 0.7) * streak : 0;
  }),
  makeBitmap('paper-grain-tip', 'Bercak Kertas Air', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny);
    if (d > 0.98) return 0;
    return (1 - d * 0.6) * smoothNoise(px * 1.4, py * 1.4, 10, 53);
  }),
  makeBitmap('spatter-cluster', 'Percikan Tinta (Spatter)', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny);
    if (d > 0.98) return 0;
    const drop = smoothNoise(px * 2.3, py * 2.3, 9, 67);
    return drop > 0.64 ? Math.min(1, (drop - 0.64) * 3.2 * (1 - d * 0.4)) : 0;
  }),
  makeBitmap('leaf-cluster', 'Daun Rimba (Foliage)', (nx, ny) => {
    const lobes = Math.hypot(nx - 0.25, ny + 0.1) < 0.55 || Math.hypot(nx + 0.28, ny - 0.08) < 0.52 || Math.hypot(nx, ny - 0.28) < 0.48;
    const d = Math.hypot(nx, ny);
    return lobes && d < 0.95 ? 1 - d * 0.25 : 0;
  }),
  makeBitmap('leaf-shadow', 'Bayangan Daun', (nx, ny, px, py) => {
    const d = Math.hypot(nx, ny);
    return d < 0.88 && smoothNoise(px * 1.8, py * 1.8, 10, 79) > 0.45 ? 0.85 : 0;
  }),
  makeBitmap('star-flare', 'Kilau Bintang (Star)', (nx, ny) => {
    const cross = Math.exp(-Math.abs(nx) * 9) * Math.exp(-Math.abs(ny) * 1.8) + Math.exp(-Math.abs(ny) * 9) * Math.exp(-Math.abs(nx) * 1.8);
    const core = Math.exp(-Math.hypot(nx, ny) * 4.5);
    return Math.min(1, cross * 0.85 + core * 0.9);
  }),
];

/**
 * Tileable 64x64 paper & canvas grain textures for Tab 3 (Tekstur).
 */
export const BUILTIN_GRAIN_TEXTURES: ReadonlyArray<AbrBrushTip> = [
  makeBitmap('grain-none', 'Polos (Tanpa Tekstur)', () => 1),
  makeBitmap('grain-paper-matte', 'Kertas Sketsa Halus', (_nx, _ny, px, py) =>
    0.68 + 0.32 * (smoothNoise(px * 2, py * 2, 16, 101) * 0.7 + hash2d(px, py, 103) * 0.3)
  ),
  makeBitmap('grain-cold-press', 'Kertas Cat Air Cold-Press', (_nx, _ny, px, py) => {
    const dimple = smoothNoise(px * 1.5, py * 1.5, 16, 107) * 0.65 + smoothNoise(px * 3, py * 3, 16, 109) * 0.35;
    return 0.32 + 0.68 * dimple;
  }),
  makeBitmap('grain-rough-canvas', 'Kanvas Lukis Tenun', (_nx, _ny, px, py) => {
    const warp = 0.5 + 0.5 * Math.sin((px / SIZE) * Math.PI * 16);
    const weft = 0.5 + 0.5 * Math.sin((py / SIZE) * Math.PI * 16);
    return 0.28 + 0.72 * (0.55 * Math.max(warp, weft) + 0.45 * smoothNoise(px, py, 16, 113));
  }),
  makeBitmap('grain-charcoal-tooth', 'Kertas Arang Kasar', (_nx, _ny, px, py) => {
    const tooth = smoothNoise(px * 2.5, py * 2.5, 16, 127) * 0.6 + hash2d(px, py, 131) * 0.4;
    return tooth > 0.35 ? Math.min(1, tooth * 1.15) : tooth * 0.4;
  }),
  makeBitmap('grain-sumi-rice', 'Kertas Beras Sumi', (_nx, _ny, px, py) => {
    const fiber = smoothNoise(px * 0.8, py * 3.2, 16, 137) * 0.55 + smoothNoise(px * 2.8, py * 0.9, 16, 139) * 0.45;
    return 0.42 + 0.58 * fiber;
  }),
  makeBitmap('grain-halftone-dot', 'Titik Screentone Komik', (_nx, _ny, px, py) => {
    const cx = ((px % 8) - 3.5) / 4;
    const cy = ((py % 8) - 3.5) / 4;
    return Math.hypot(cx, cy) < 0.72 ? 1 : 0.22;
  }),
];
