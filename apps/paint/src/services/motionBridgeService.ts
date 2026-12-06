import {
  createAnimatedProperty,
  createDefaultStyle,
  createDefaultTransform,
  vec2,
  type BlendMode,
  type LayerDefinition,
  type MatteDefinition,
  type ProjectDefinition,
} from '@studio/core';
import type { PaintProjectMeta } from '../types/paintTypes';
import type { PaintLayer } from '../types/layerTypes';

export const MOTION_BRIDGE_STORAGE_KEY = 'studio.paintToMotion.handoff.v1';

const MAX_LAYER_NAME_LEN = 64;
const MAX_TITLE_LEN = 80;
const DEFAULT_DURATION_FRAMES = 180;
const DEFAULT_FPS = 30;

const VALID_BLEND_MODES = new Set<BlendMode>([
  'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
  'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion',
]);

export interface PaintToMotionPackage {
  version: 1;
  exportedAt: number;
  sourceProjectId: string;
  project: ProjectDefinition;
  layerCount: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

function sanitizeLabel(raw: string | undefined, fallback: string, maxLen: number): string {
  const cleaned = (raw ?? '')
    .replace(/[\r\n\t\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 3).trimEnd()}...`;
}

function normalizeBlendMode(mode: BlendMode | string | undefined): BlendMode {
  if (mode && VALID_BLEND_MODES.has(mode as BlendMode)) {
    return mode as BlendMode;
  }
  return 'normal';
}

function createFallbackCanvasLayer(
  width: number,
  height: number,
  durationFrames: number
): LayerDefinition {
  const center = vec2(width / 2, height / 2);
  const opacityProp = createAnimatedProperty(1);
  return {
    id: 'paint-fallback-canvas',
    name: 'Canvas',
    type: 'image',
    startFrame: 0,
    endFrame: durationFrames,
    visible: true,
    blendMode: 'normal',
    opacity: opacityProp,
    transform: createDefaultTransform({
      position: center,
      pivot: center,
      opacity: 1,
    }),
    style: createDefaultStyle({ fill: null, stroke: null, strokeWidth: 0 }),
  };
}

/**
 * Converts a GoPaint document and its separated layer stack into an Alight Motion
 * ProjectDefinition package ready for 1-click timeline handoff.
 */
export function buildMotionProjectFromPaint(
  meta: PaintProjectMeta,
  layers: ReadonlyArray<PaintLayer>,
  layerDataUrls?: Record<string, string>,
  durationFrames = DEFAULT_DURATION_FRAMES,
  fps = DEFAULT_FPS
): PaintToMotionPackage {
  const safeWidth = Math.max(1, Math.round(Number.isFinite(meta.width) ? meta.width : 1920));
  const safeHeight = Math.max(1, Math.round(Number.isFinite(meta.height) ? meta.height : 1080));
  const safeFrames = Math.max(1, Math.round(Number.isFinite(durationFrames) ? durationFrames : DEFAULT_DURATION_FRAMES));
  const safeFps = Math.max(1, Math.round(Number.isFinite(fps) ? fps : DEFAULT_FPS));
  const center = vec2(safeWidth / 2, safeHeight / 2);

  const visibleLayers = layers.filter((layer) => layer && layer.visible !== false);
  const motionLayers: LayerDefinition[] = [];
  let belowLayerId: string | null = null;

  for (let i = 0; i < visibleLayers.length; i += 1) {
    const src = visibleLayers[i];
    const layerId = src.id?.trim() || `paint-layer-${i + 1}`;
    const isFolder = src.kind === 'folder';
    const opacityValue = clamp01(src.opacity);
    const opacityProp = createAnimatedProperty(opacityValue);

    let matte: MatteDefinition | undefined;
    if (src.clipToBelow && belowLayerId) {
      matte = { type: 'alpha', matteLayerId: belowLayerId };
    }

    const snapshotUrl = layerDataUrls?.[layerId] ?? null;

    motionLayers.push({
      id: layerId,
      name: sanitizeLabel(src.name, `Layer ${i + 1}`, MAX_LAYER_NAME_LEN),
      type: isFolder ? 'group' : 'image',
      parentId: src.parentId ?? undefined,
      startFrame: 0,
      endFrame: safeFrames,
      visible: true,
      blendMode: normalizeBlendMode(src.blendMode),
      opacity: opacityProp,
      transform: createDefaultTransform({
        position: vec2(center.x, center.y),
        pivot: vec2(center.x, center.y),
        opacity: opacityValue,
      }),
      style: createDefaultStyle({
        fill: snapshotUrl,
        stroke: null,
        strokeWidth: 0,
      }),
      matte,
    });

    if (!isFolder && !src.clipToBelow) {
      belowLayerId = layerId;
    } else if (!isFolder && !belowLayerId) {
      belowLayerId = layerId;
    }
  }

  if (motionLayers.length === 0) {
    motionLayers.push(createFallbackCanvasLayer(safeWidth, safeHeight, safeFrames));
  }

  const project: ProjectDefinition = {
    id: `motion-${meta.id || 'untitled'}`,
    title: sanitizeLabel(meta.title, 'Untitled Paint Project', MAX_TITLE_LEN),
    width: safeWidth,
    height: safeHeight,
    fps: safeFps,
    totalFrames: safeFrames,
    backgroundColor: '#121213',
    layers: motionLayers,
  };

  return {
    version: 1,
    exportedAt: Date.now(),
    sourceProjectId: meta.id || 'untitled',
    project,
    layerCount: motionLayers.length,
  };
}

/**
 * Dispatches a PaintToMotionPackage into browser localStorage for instant
 * pickup by Alight Motion (`readPendingPaintBridge`).
 */
export function dispatchSendToMotion(pkg: PaintToMotionPackage): {
  ok: boolean;
  jsonBytes: number;
  storageKey: string;
} {
  const json = JSON.stringify(pkg);
  const jsonBytes =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(json).length : json.length;

  if (typeof localStorage === 'undefined') {
    return { ok: true, jsonBytes, storageKey: MOTION_BRIDGE_STORAGE_KEY };
  }

  try {
    localStorage.setItem(MOTION_BRIDGE_STORAGE_KEY, json);
    return { ok: true, jsonBytes, storageKey: MOTION_BRIDGE_STORAGE_KEY };
  } catch {
    return { ok: false, jsonBytes, storageKey: MOTION_BRIDGE_STORAGE_KEY };
  }
}
