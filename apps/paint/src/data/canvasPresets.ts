import type { CanvasPreset, PaintProjectMeta, ToolId } from '../types/paintTypes';

export const CANVAS_PRESETS: CanvasPreset[] = [
  {
    id: 'matepad-12x-native',
    name: 'MatePad 12 X PaperMatte (3:2)',
    width: 2800,
    height: 1840,
    dpi: 280,
    category: 'tablet',
  },
  {
    id: 'gopaint-4k-3to2',
    name: 'GoPaint 4K Pro Canvas (3:2)',
    width: 3840,
    height: 2560,
    dpi: 300,
    category: 'illustration',
  },
  {
    id: 'csp-comic-b4',
    name: 'CSP Manga B4 Print (350 DPI)',
    width: 2953,
    height: 4169,
    dpi: 350,
    category: 'comic',
  },
  {
    id: 'ibis-social-square',
    name: 'ibis Illustration Square 2K',
    width: 2048,
    height: 2048,
    dpi: 300,
    category: 'illustration',
  },
  {
    id: 'am-motion-1080p',
    name: 'Alight Motion Keyframe HD (16:9)',
    width: 1920,
    height: 1080,
    dpi: 144,
    category: 'animation',
  },
];

export const INITIAL_PROJECTS: PaintProjectMeta[] = [
  {
    id: 'proj-mecha-hero',
    title: 'Mecha Keyframe Character (CSP Vector + Reference Fill)',
    width: 2800,
    height: 1840,
    dpi: 280,
    updatedAt: 1763550000000,
  },
  {
    id: 'proj-ink-landscape',
    title: 'GoPaint NearLink Ink Wash Study',
    width: 3840,
    height: 2560,
    dpi: 300,
    updatedAt: 1763510000000,
  },
  {
    id: 'proj-manga-ep01',
    title: 'Chapter 01 Action Spread (3D Mannequin Pose)',
    width: 2953,
    height: 4169,
    dpi: 350,
    updatedAt: 1763460000000,
  },
];

export const DEFAULT_SWATCH_PALETTE: string[] = [
  '#38bdf8',
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#a855f7',
  '#ec4899',
  '#f8fafc',
  '#94a3b8',
  '#1e293b',
  '#0f172a',
];

export const STUDIO_TOOLS: ReadonlyArray<{ id: ToolId; label: string; shortcut: string }> = [
  { id: 'brush', label: 'Brush', shortcut: 'B' },
  { id: 'smudge', label: 'Wet Mix', shortcut: 'S' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E' },
  { id: 'vectorEraser', label: 'Vec Eraser', shortcut: 'V' },
  { id: 'fill', label: 'Close & Fill', shortcut: 'G' },
  { id: 'quickShape', label: 'QuickShape', shortcut: 'Q' },
  { id: 'lasso', label: 'Lasso', shortcut: 'L' },
  { id: 'transform', label: 'Transform', shortcut: 'T' },
  { id: 'ruler', label: 'Ruler / 3D', shortcut: 'R' },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I' },
];
