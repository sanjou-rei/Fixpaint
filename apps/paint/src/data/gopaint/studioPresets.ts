import { AdjustmentId, AdjustmentValues, BlendCategory, LayerItem } from '../../types/gopaint/studio';

export const SPRING_POPOVER = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 32,
};

export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
};

export const SPRING_LOUPE = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
};

export interface BlendModeOption {
  label: string;
  category: BlendCategory;
}

export const BLEND_MODE_OPTIONS: readonly BlendModeOption[] = [
  { label: 'Normal', category: 'normal' },
  { label: 'Menggelapkan', category: 'darken' },
  { label: 'Kali', category: 'darken' },
  { label: 'Penggelap warna', category: 'darken' },
  { label: 'Penggelap linear', category: 'darken' },
  { label: 'Warna lebih gelap', category: 'darken' },
  { label: 'Mencerahkan', category: 'lighten' },
  { label: 'Screen', category: 'lighten' },
  { label: 'Pencerah warna', category: 'lighten' },
  { label: 'Pencerah linear', category: 'lighten' },
  { label: 'Warna lebih cerah', category: 'lighten' },
  { label: 'Hamparan', category: 'contrast' },
  { label: 'Cahaya lembut', category: 'contrast' },
  { label: 'Cahaya tegas', category: 'contrast' },
  { label: 'Cahaya terang', category: 'contrast' },
  { label: 'Cahaya linear', category: 'contrast' },
  { label: 'Cahaya semat', category: 'contrast' },
  { label: 'Campuran tegas', category: 'contrast' },
  { label: 'Selisih', category: 'invert' },
  { label: 'Pengecualian', category: 'invert' },
  { label: 'Kurangi', category: 'invert' },
  { label: 'Bagi', category: 'invert' },
  { label: 'Rona', category: 'component' },
  { label: 'Saturasi', category: 'component' },
  { label: 'Warna', category: 'component' },
  { label: 'Luminositas', category: 'component' },
];

export const BLEND_MODES: readonly string[] = BLEND_MODE_OPTIONS.map((m) => m.label);

export const ADJUSTMENT_LIST: readonly { id: AdjustmentId; label: string }[] = [
  { id: 'hsb', label: 'Rona/Saturasi/Kecerahan' },
  { id: 'color-balance', label: 'Keseimbangan warna' },
  { id: 'curves', label: 'Kurva' },
  { id: 'gradient-map', label: 'Peta warna' },
  { id: 'invert', label: 'Inversi' },
  { id: 'gaussian-blur', label: 'Pengaburan Gaussian' },
  { id: 'motion-blur', label: 'Pengaburan gerakan' },
  { id: 'perspective-blur', label: 'Pengaburan perspektif' },
  { id: 'sharpen', label: 'Ketajaman' },
  { id: 'noise', label: 'Derau' },
  { id: 'bloom', label: 'Mekar' },
  { id: 'liquify', label: 'Pencairan' },
];

export const GRADIENT_MAP_PRESETS: readonly { id: string; label: string; css: string }[] = [
  { id: 'senja', label: 'Senja', css: 'linear-gradient(to right, #1E1B4B, #9D174D, #F97316, #FDE68A)' },
  { id: 'samudra', label: 'Samudra', css: 'linear-gradient(to right, #082F49, #0369A1, #38BDF8, #E0F2FE)' },
  { id: 'neon', label: 'Neon', css: 'linear-gradient(to right, #1E1B4B, #7C3AED, #EC4899, #22D3EE)' },
  { id: 'sepia', label: 'Sepia', css: 'linear-gradient(to right, #291B12, #78482B, #C79A6B, #F5E9D3)' },
  { id: 'baja', label: 'Baja', css: 'linear-gradient(to right, #09090B, #3F3F46, #94A3B8, #F8FAFC)' },
];

export const INITIAL_LAYERS: readonly LayerItem[] = [
  { id: 'layer-3', name: 'Lapisan 3', visible: true, opacity: 100, blendMode: 'Normal', tint: '#3B4252' },
  { id: 'layer-5', name: 'Lapisan 5', visible: true, opacity: 86, blendMode: 'Luminositas', tint: '#60A5FA' },
  { id: 'layer-2', name: 'Lapisan 2', visible: true, opacity: 100, blendMode: 'Kali', tint: '#4C566A' },
  { id: 'layer-1', name: 'Lapisan 1', visible: true, opacity: 100, blendMode: 'Normal', tint: '#2E3440' },
  {
    id: 'bg',
    name: 'Latar belakang',
    visible: true,
    opacity: 100,
    blendMode: 'Normal',
    tint: '#FFFFFF',
    isBackground: true,
  },
];

export const DEFAULT_ADJUSTMENTS: AdjustmentValues = {
  hsb: { hue: 50, saturation: 50, brightness: 50 },
  balanceTone: 'tengah',
  balance: {
    bayangan: { cyanRed: 0, magentaGreen: 0, yellowBlue: 0 },
    tengah: { cyanRed: 0, magentaGreen: 0, yellowBlue: 0 },
    sorotan: { cyanRed: 0, magentaGreen: 0, yellowBlue: 0 },
  },
  curveChannel: 'master',
  curves: {
    master: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ],
    r: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ],
    g: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ],
    b: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ],
  },
  bloom: { nilai: 0, transisi: 100, ukuran: 20, pergelap: 20 },
  gradientPreset: 'senja',
  invertEnabled: false,
  gaussianBlur: 18,
  motionBlur: { amount: 24, angle: 45 },
  perspectiveBlur: { amount: 20, mode: 'arah' },
  sharpen: 15,
  noise: 12,
  liquify: { mode: 'dorong', size: 44, pressure: 60 },
};

export const SAMPLE_IMPORT_STUDIES: readonly { id: string; label: string; gradient: string }[] = [
  { id: 's1', label: 'Studi Langit', gradient: 'linear-gradient(135deg, #93C5FD 0%, #3B82F6 50%, #1E3A8A 100%)' },
  { id: 's2', label: 'Studi Senja', gradient: 'linear-gradient(135deg, #FDBA74 0%, #FB7185 52%, #4C1D95 100%)' },
  { id: 's3', label: 'Studi Kabut', gradient: 'linear-gradient(135deg, #E2E8F0 0%, #94A3B8 55%, #334155 100%)' },
  { id: 's4', label: 'Studi Hutan', gradient: 'linear-gradient(135deg, #A7F3D0 0%, #10B981 52%, #064E3B 100%)' },
  { id: 's5', label: 'Studi Pastel', gradient: 'linear-gradient(135deg, #FDE68A 0%, #FBCFE8 50%, #C4B5FD 100%)' },
  { id: 's6', label: 'Studi Laut', gradient: 'linear-gradient(135deg, #67E8F9 0%, #0284C7 55%, #0F172A 100%)' },
  { id: 's7', label: 'Studi Koral', gradient: 'linear-gradient(135deg, #FED7AA 0%, #F97316 55%, #7C2D12 100%)' },
  { id: 's8', label: 'Studi Grafit', gradient: 'linear-gradient(135deg, #52525B 0%, #27272A 55%, #09090B 100%)' },
  { id: 's9', label: 'Studi Aurora', gradient: 'linear-gradient(135deg, #86EFAC 0%, #38BDF8 50%, #818CF8 100%)' },
];
