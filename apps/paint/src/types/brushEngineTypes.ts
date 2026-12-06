/**
 * Decoded Photoshop .abr or built-in sampled brush tip / grain bitmap.
 */
export interface AbrBrushTip {
  /** Unique brush tip or grain identifier. */
  id: string;
  /** Display name of the sampled bitmap. */
  name: string;
  /** Bitmap width in pixels (> 0). */
  width: number;
  /** Bitmap height in pixels (> 0). */
  height: number;
  /** Single-channel mask of length width * height (0..255). */
  alphaMask: Uint8Array;
}

/**
 * Real-time stroke stabilizer and Force Fade tapering parameters.
 */
export interface StabilizerConfig {
  /** Stabilization level in [0, 10] (0 disables lag). */
  level: number;
  /** Normalized start taper fraction in [0, 0.5]. */
  forceFadeStart: number;
  /** Normalized end taper fraction in [0, 0.5]. */
  forceFadeEnd: number;
  /** Optional stabilization timing mode. */
  method?: 'real_time' | 'after';
  /** Optional stabilization weighting mode. */
  mode?: 'constant' | 'fast_strokes';
  /** Optional Force Fade taper envelope curve. */
  shapeOfFade?: 'smooth' | 'linear';
}

/** Tab 1 (Goresan) expert parameters matching Huawei GoPaint. */
export interface BrushStrokeExpertConfig {
  /** Stroke length falloff fade in [0, 1] (Penurunan). */
  falloff: number;
  /** StreamLine path smoothing amount in [0, 1] (Alur - Jumlah). */
  streamlineAmount: number;
  /** StreamLine pressure smoothing in [0, 1] (Alur - Tekanan). */
  streamlinePressure: number;
  /** Taper size influence in [0, 1] (Meruncing - Ukuran). */
  taperSize: number;
  /** Taper opacity influence in [0, 1] (Meruncing - Opasitas). */
  taperOpacity: number;
  /** Taper pressure link in [0, 1] (Meruncing - Tekanan). */
  taperPressure: number;
  /** Tip sharpness from blunt (0) to sharp (1) (Meruncing - Tip). */
  taperTip: number;
  /** Per-dab diameter jitter in [0, 1] (Jitter - Ukuran). */
  jitterSize: number;
  /** Per-dab opacity jitter in [0, 1] (Jitter - Opasitas). */
  jitterOpacity: number;
}

/** Tab 2 (Bentuk) expert tip geometry and orientation parameters. */
export interface BrushShapeExpertConfig {
  /** Preserve RGB stamp info toggle (Simpan informasi RGB). */
  keepRgb: boolean;
  /** Lock stamp orientation toggle (Kunci rotasi). */
  lockRotation: boolean;
  /** Angular scatter amount in [0, 1] (Hamburan). */
  scatter: number;
  /** Base stamp rotation in degrees [-180, 180] (Rotasi). */
  rotationDeg: number;
  /** Randomize per-dab rotation toggle (Acak). */
  randomRotation: boolean;
  /** Dynamic rotation source (Kontrol masukan). */
  inputControl: 'off' | 'stroke' | 'azimuth';
  /** Elliptical dab aspect ratio in [0.1, 1] (Kebulatan; 1 = circle). */
  roundness: number;
  /** Procedural edge hardness in [0, 1] (Kekerasan). */
  hardness: number;
}

/** Tab 3 (Tekstur) canvas/stamp grain texture parameters. */
export interface BrushGrainExpertConfig {
  /** Selected grain texture ID from BUILTIN_GRAIN_TEXTURES. */
  grainId: string;
  /** Stamp-moving ('moving' / Bergerak) vs continuous canvas ('texturized' / Utuh). */
  mode: 'moving' | 'texturized';
  /** Pressure-adaptive grain contrast toggle (Tekstur adaptif). */
  adaptive: boolean;
  /** Grain modulation depth in [0, 1] (Kedalaman). */
  depth: number;
  /** Grain pattern scale in [0.05, 2] (Skala). */
  scale: number;
  /** Grain brightness offset in [0, 2] where 1 is neutral (Cerahan). */
  brightness: number;
  /** Stamp-relative zoom in [0.1, 2] (Zum). */
  zoom: number;
}

/** Tab 4 (Perenderan) glaze, flow, and wet-edge rendering parameters. */
export interface BrushRenderingExpertConfig {
  /** Buildup mode: glaze (Ringan), layered (Berlapis), or intense (Padat). */
  mode: 'glaze' | 'layered' | 'uniform';
  /** Per-dab paint flow multiplier in [0.01, 1] (Aliran). */
  flow: number;
  /** Watercolor perimeter pigment pooling in [0, 1] (Tepi basah). */
  wetEdges: number;
  /** Darkened edge burn intensity in [0, 1] (Tepi terbakar). */
  burntEdges: number;
  /** Per-brush blend mode label (Mode paduan). */
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay';
}

/** Tab 5 (Campuran basah) pigment dilution and smudge mixing parameters. */
export interface BrushWetMixExpertConfig {
  /** Water dilution ratio in [0, 1] (Dilusi). */
  dilution: number;
  /** Loaded brush pigment charge in [0, 1] (Pigmen). */
  charge: number;
  /** Underlying canvas pull/attack in [0, 1] (Pigmen dasar). */
  attack: number;
  /** Multicolor wash gradation in [0, 1] (Gradasi multiwarna). */
  grade: number;
  /** Mix uniformity in [0, 1] (Keseragaman). */
  uniformity: number;
  /** Wet blur radius factor in [0, 1] (Pengaburan). */
  blur: number;
  /** Per-dab blur jitter in [0, 1] (Jitter pengaburan). */
  blurJitter: number;
  /** Per-dab wetness jitter in [0, 1] (Jitter kebasahan). */
  wetnessJitter: number;
}

/** Tab 6 (Dinamika warna) stamp, stroke, and pressure HSV dynamics. */
export interface BrushColorDynamicsConfig {
  stampHue: number;
  stampSaturation: number;
  stampBrightness: number;
  secondaryColorMix: number;
  strokeHue: number;
  strokeSaturation: number;
  pressureHue: number;
  pressureBrightness: number;
}

/** Tab 7 (M-Pencil) pressure and tilt response Curves. */
export interface BrushMPencilExpertConfig {
  pressureSize: number;
  pressureOpacity: number;
  pressureFlow: number;
  pressureBleed: number;
  tiltAngleDeg: number;
  tiltSize: number;
  tiltOpacity: number;
}

/** Tab 8 (Kuas efek ganda) secondary brush combination settings. */
export interface BrushDualExpertConfig {
  enabled: boolean;
  blendMode: 'multiply' | 'subtract' | 'screen' | 'lighten';
  sizeRatio: number;
  spacing: number;
  jitter: number;
}

/** Tab 9 (Umum) limits, smudge behavior, and stamp preview controls. */
export interface BrushGeneralExpertConfig {
  stampPreview: boolean;
  previewSizePct: number;
  smudgeAmount: number;
  smudgeMode: 'basic' | 'smooth' | 'fast';
  maxSizePct: number;
  minSizePct: number;
  maxOpacityPct: number;
  minOpacityPct: number;
  screenOrientation: boolean;
}

/** Tab 10 (Tentang kuas ini) provenance and attribution metadata. */
export interface BrushAboutConfig {
  creator: string;
  brushGroup: string;
  sourceRepo?: string;
  license?: string;
}

/**
 * Complete brush preset configuration consumed by brushEngineService and JSON/.myb import/export.
 */
export interface BrushPreset {
  id: string;
  name: string;
  category: 'pen' | 'pencil' | 'watercolor' | 'ink' | 'airbrush' | 'effect' | 'imported';
  tipId?: string;
  dualTipId?: string;
  baseSize: number;
  opacity: number;
  spacing: number;
  scatter: number;
  tiltShading: boolean;
  wetMix: number;
  pressureCurve: [number, number, number, number];
  stabilizer: StabilizerConfig;
  stroke?: BrushStrokeExpertConfig;
  shape?: BrushShapeExpertConfig;
  grain?: BrushGrainExpertConfig;
  rendering?: BrushRenderingExpertConfig;
  wetMixParams?: BrushWetMixExpertConfig;
  colorDynamics?: BrushColorDynamicsConfig;
  mPencil?: BrushMPencilExpertConfig;
  dualBrush?: BrushDualExpertConfig;
  general?: BrushGeneralExpertConfig;
  about?: BrushAboutConfig;
}

/**
 * Geometric primitive detected by GoPaint QuickShape after >= 450ms hold at stroke end.
 */
export type QuickShapeResult =
  | { kind: 'line'; start: [number, number]; end: [number, number] }
  | { kind: 'arc'; start: [number, number]; control: [number, number]; end: [number, number] }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rotation: number }
  | { kind: 'polygon'; vertices: [number, number][] }
  | null;
