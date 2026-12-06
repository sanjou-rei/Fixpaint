export type ActivePopover = 'menu' | 'adjustments' | 'layers' | 'color' | null;

export type AdjustmentId =
  | 'hsb'
  | 'color-balance'
  | 'curves'
  | 'gradient-map'
  | 'invert'
  | 'gaussian-blur'
  | 'motion-blur'
  | 'perspective-blur'
  | 'sharpen'
  | 'noise'
  | 'bloom'
  | 'liquify';

export type BottomDockState =
  | { kind: 'transform' }
  | { kind: 'selection' }
  | { kind: 'adjustment'; id: AdjustmentId }
  | null;

export type MenuTab = 'menu' | 'kanvas' | 'ekspor' | 'perincian';
export type ColorTab = 'palet' | 'cincin' | 'penggeser' | 'kartu';
export type LeftTool = 'brush' | 'smudge' | 'eraser' | 'eyedropper';
export type TransformTab = 'bebas' | 'seragam' | 'distorsi' | 'melengkung';
export type SelectionTab = 'tongkat' | 'bebas' | 'persegi' | 'elips';
export type ToneRange = 'bayangan' | 'tengah' | 'sorotan';
export type CurveChannel = 'master' | 'r' | 'g' | 'b';
export type LiquifyMode = 'dorong' | 'putar-kiri' | 'putar-kanan' | 'cubit' | 'perluas';

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export type BlendCategory = 'normal' | 'darken' | 'lighten' | 'contrast' | 'invert' | 'component';

export interface LayerItem {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode: string;
  tint: string;
  isBackground?: boolean;
  alphaLock?: boolean;
  clippingMask?: boolean;
  locked?: boolean;
  isReference?: boolean;
  hasMask?: boolean;
  groupLabel?: string;
  thumbnailUrl?: string | null;
}

export interface CurvePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface BalanceTriple {
  cyanRed: number;    // -100..100
  magentaGreen: number;
  yellowBlue: number;
}

export interface AdjustmentValues {
  hsb: { hue: number; saturation: number; brightness: number };
  balanceTone: ToneRange;
  balance: Record<ToneRange, BalanceTriple>;
  curveChannel: CurveChannel;
  curves: Record<CurveChannel, CurvePoint[]>;
  bloom: { nilai: number; transisi: number; ukuran: number; pergelap: number };
  gradientPreset: string;
  invertEnabled: boolean;
  gaussianBlur: number;
  motionBlur: { amount: number; angle: number };
  perspectiveBlur: { amount: number; mode: 'arah' | 'radial' };
  sharpen: number;
  noise: number;
  liquify: { mode: LiquifyMode; size: number; pressure: number };
}
