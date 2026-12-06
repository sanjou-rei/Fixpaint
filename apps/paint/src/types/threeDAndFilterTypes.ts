/**
 * Contracts for Plan 7 + MatePad 12 X 3D Studio:
 * Poseable CSP Mannequin, Binary GLB/VRM/OBJ Mesh, 3D Marketplace, Filters & Timelapse.
 */
export type BodyArchetype = 'male' | 'female_anime' | 'chibi' | 'loomis_head';

export type RenderStyle3D = 'shaded' | 'cel_toon' | 'manga_lineart';

export interface MannequinPose {
  jointRotations: Record<string, [number, number, number]>;
  cameraFov: number;
  lightAzimuth: number;
  lightElevation: number;
  customModelUrl?: string;
  bodyArchetype?: BodyArchetype;
  renderStyle?: RenderStyle3D;
  cameraYawDeg?: number;
  cameraPitchDeg?: number;
  cameraZoom?: number;
}

export interface Marketplace3DItem {
  id: string;
  name: string;
  category: 'character' | 'furniture' | 'props' | 'electronics';
  source: 'polyhaven' | 'khronos' | 'builtin';
  license: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  polyCountLabel?: string;
}

export type FilterKind =
  | 'gaussianBlur'
  | 'directionalBlur'
  | 'glow'
  | 'dropShadow'
  | 'colorAdjust'
  | 'autoOutline'
  | 'chromaticAberration'
  | 'screentone';

export interface TimelapseStats {
  frameCount: number;
  estimatedDurationSec: number;
  isRecording: boolean;
}

export interface FilterParams {
  radius?: number;
  strength?: number;
  angleDeg?: number;
  colorHex?: string;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  dotSpacing?: number;
}
