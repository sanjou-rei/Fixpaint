import { Vec3 } from '../../../core/camera/types';

export interface LensPreset {
  label: string;
  mm: number;
  fovDeg: number;
  description: string;
}

export const LENS_PRESETS: LensPreset[] = [
  { label: '18mm', mm: 18, fovDeg: 90.0, description: 'Ultra-Wide' },
  { label: '24mm', mm: 24, fovDeg: 73.7, description: 'Wide Angle' },
  { label: '35mm', mm: 35, fovDeg: 54.4, description: 'Moderate Wide' },
  { label: '50mm', mm: 50, fovDeg: 39.6, description: 'Standard Normal' },
  { label: '85mm', mm: 85, fovDeg: 23.9, description: 'Portrait Tele' },
  { label: '135mm', mm: 135, fovDeg: 15.2, description: 'Telephoto' },
];

export const APERTURE_PRESETS: number[] = [1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11.0, 16.0, 22.0];

export interface ViewPreset {
  label: string;
  position: Vec3;
  target: Vec3;
}

export const VIEW_PRESETS: ViewPreset[] = [
  { label: 'Default Front', position: { x: 0, y: 0, z: -1000 }, target: { x: 0, y: 0, z: 0 } },
  { label: 'Top-Down', position: { x: 0, y: -1200, z: -200 }, target: { x: 0, y: 0, z: 0 } },
  { label: 'Isometric 45°', position: { x: 450, y: -450, z: -1000 }, target: { x: 0, y: 0, z: 0 } },
  { label: 'Close-Up', position: { x: 0, y: 0, z: -500 }, target: { x: 0, y: 0, z: 0 } },
];

export function fovToFocalLengthMm(fovDeg: number): number {
  const rad = (Math.max(5, Math.min(170, fovDeg)) * Math.PI) / 180;
  return Number((36 / (2 * Math.tan(rad / 2))).toFixed(1));
}

export function focalLengthMmToFov(flMm: number): number {
  if (flMm <= 0) return 60;
  const rad = 2 * Math.atan(36 / (2 * flMm));
  return Number(((rad * 180) / Math.PI).toFixed(1));
}

export function fovToWorldFocalLength(fovDeg: number, baseDist = 1000): number {
  const rad = (Math.max(5, Math.min(170, fovDeg)) * Math.PI) / 180;
  const tanHalf = Math.tan(rad / 2);
  const tan30 = Math.tan(Math.PI / 6);
  return Number(((baseDist * tan30) / tanHalf).toFixed(2));
}

export function worldFocalLengthToFov(fWorld: number, baseDist = 1000): number {
  if (fWorld <= 0) return 60;
  const tan30 = Math.tan(Math.PI / 6);
  const tanHalf = (baseDist * tan30) / fWorld;
  const rad = 2 * Math.atan(tanHalf);
  return Number(((rad * 180) / Math.PI).toFixed(1));
}
