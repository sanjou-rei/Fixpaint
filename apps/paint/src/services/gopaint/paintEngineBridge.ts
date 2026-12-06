import type { BlendMode } from '@studio/core';
import { LayerStack } from '../layerStackService';
import type { BrushPreset } from '../../types/brushEngineTypes';
import type { StylusTelemetry } from '../../types/inputAndCanvasTypes';
import type { PaintLayer } from '../../types/layerTypes';
import type { ToolId } from '../../types/paintTypes';
import type { FilterKind } from '../../types/threeDAndFilterTypes';
import type { RulerConfig } from '../../types/vectorAndRulerTypes';
import type { LayerItem, LeftTool } from '../../types/gopaint/studio';

export const BG_LAYER_ID = '__bg__';

const BLEND_LABEL_TO_CORE: Record<string, BlendMode> = {
  Normal: 'normal',
  Menggelapkan: 'darken',
  Kali: 'multiply',
  'Penggelap warna': 'color-burn',
  'Penggelap linear': 'color-burn',
  'Warna lebih gelap': 'darken',
  Mencerahkan: 'lighten',
  Screen: 'screen',
  'Pencerah warna': 'color-dodge',
  'Pencerah linear': 'color-dodge',
  'Warna lebih cerah': 'lighten',
  Hamparan: 'overlay',
  'Cahaya lembut': 'soft-light',
  'Cahaya tegas': 'hard-light',
  'Cahaya terang': 'hard-light',
  'Cahaya linear': 'hard-light',
  'Cahaya semat': 'hard-light',
  'Campuran tegas': 'hard-light',
  Selisih: 'difference',
  Pengecualian: 'exclusion',
  Kurangi: 'exclusion',
  Bagi: 'exclusion',
  Rona: 'overlay',
  Saturasi: 'overlay',
  Warna: 'overlay',
  Luminositas: 'soft-light',
};

const CORE_TO_BLEND_LABEL: Record<BlendMode, string> = {
  normal: 'Normal',
  multiply: 'Kali',
  screen: 'Screen',
  overlay: 'Hamparan',
  darken: 'Menggelapkan',
  lighten: 'Mencerahkan',
  'color-dodge': 'Pencerah warna',
  'color-burn': 'Penggelap warna',
  'hard-light': 'Cahaya tegas',
  'soft-light': 'Cahaya lembut',
  difference: 'Selisih',
  exclusion: 'Pengecualian',
};

export function toCoreBlendMode(label: string): BlendMode {
  return BLEND_LABEL_TO_CORE[label] ?? 'normal';
}

export function toGopaintLayers(
  layersBottomFirst: PaintLayer[],
  activeId: string | null,
  bgHex: string,
  bgVisible: boolean,
  labelOverrides?: Record<string, string>,
): LayerItem[] {
  const topFirst: LayerItem[] = [...layersBottomFirst].reverse().map((layer) => ({
    id: layer.id,
    name: layer.name,
    visible: layer.visible,
    opacity: Math.round(layer.opacity * 100),
    blendMode: labelOverrides?.[layer.id] ?? CORE_TO_BLEND_LABEL[layer.blendMode] ?? 'Normal',
    tint: layer.id === activeId ? '#60A5FA' : '#3B4252',
    alphaLock: layer.alphaLock,
    clippingMask: layer.clipToBelow,
    isReference: layer.isReference,
  }));

  topFirst.push({
    id: BG_LAYER_ID,
    name: 'Latar belakang',
    visible: bgVisible,
    opacity: 100,
    blendMode: 'Normal',
    tint: bgHex,
    alphaLock: false,
    clippingMask: false,
    isReference: false,
    isBackground: true,
  });

  return topFirst;
}

export function toPaintLayerPatch(patch: Partial<LayerItem>): Partial<PaintLayer> {
  const out: Partial<PaintLayer> = {};
  if (patch.name !== undefined) out.name = patch.name;
  if (patch.visible !== undefined) out.visible = patch.visible;
  if (patch.opacity !== undefined) out.opacity = patch.opacity / 100;
  if (patch.blendMode !== undefined) out.blendMode = toCoreBlendMode(patch.blendMode);
  if (patch.alphaLock !== undefined) out.alphaLock = patch.alphaLock;
  if (patch.clippingMask !== undefined) out.clipToBelow = patch.clippingMask;
  if (patch.isReference !== undefined) out.isReference = patch.isReference;
  return out;
}

export function mapLeftToolToToolId(tool: LeftTool): ToolId {
  return tool;
}

export function mapAdjustmentToFilterKind(adjId: string): FilterKind {
  if (adjId === 'gaussian-blur') return 'gaussianBlur';
  if (adjId === 'invert') return 'chromaticAberration';
  if (adjId === 'sharpen') return 'autoOutline';
  if (adjId === 'liquify') return 'screentone';
  return 'colorAdjust';
}

export const INITIAL_STYLUS_TELEMETRY: StylusTelemetry = {
  latestPoint: null,
  coalescedCount: 0,
  sampleRateHz: 0,
  palmRejectedCount: 0,
  status: 'waiting',
};

export function createInitialRulerConfig(width: number, height: number): RulerConfig {
  return {
    mode: 'none',
    divisions: 6,
    vanishingPoints: [
      [Math.round(width * 0.25), Math.round(height * 0.48)],
      [Math.round(width * 0.75), Math.round(height * 0.48)],
      [Math.round(width * 0.5), Math.round(height * 0.14)],
    ],
    symmetryAxis: { x1: width / 2, y1: 0, x2: width / 2, y2: height },
  };
}

export function mergeBrushPresets(customPresets: BrushPreset[], defaults: ReadonlyArray<BrushPreset>): BrushPreset[] {
  const customIds = new Set(customPresets.map((p) => p.id));
  return [...customPresets, ...defaults.filter((p) => !customIds.has(p.id))];
}

export function createInitialPaintLayerStack(renderW: number, renderH: number): LayerStack {
  const stack = new LayerStack(renderW, renderH);
  stack.addLayer({ name: 'Lapisan 1', kind: 'raster', isReference: true });
  const top = stack.addLayer({ name: 'Lapisan 2', kind: 'raster' });
  stack.setActiveLayer(top.id);
  return stack;
}
