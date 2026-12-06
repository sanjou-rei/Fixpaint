import { LayerDefinition, AnimatedProperty } from '@studio/core/model/types';
import { interpolateProperty } from '@studio/core/animation/interpolator';
import { CameraDefinition } from '@studio/core/camera/types';

export interface LayerUnit {
  id: string;
  layers: LayerDefinition[];
  effectiveZ: number;
  originalIndex: number;
}

/**
 * Extracts the effective Z-depth of a layer, defaulting to 0 for standard 2D layers.
 */
export function getLayerZDepth(layer: LayerDefinition, frame = 0): number {
  const zVal = layer.zDepth ?? (layer as any).z ?? 0;
  if (typeof zVal === 'number') return zVal;
  if (typeof zVal === 'object' && zVal !== null && ('value' in zVal || 'keyframes' in zVal)) {
    return interpolateProperty(zVal as AnimatedProperty<number>, frame);
  }
  return 0;
}

/**
 * Groups layers into atomic units to preserve matte masking associations.
 * If Layer A uses Layer B as an alpha or luma matte mask:
 * - Layer B (source) and Layer A (target) are bundled into a single unit [Layer B, Layer A].
 * - The unit's effective Z-depth is determined by the visible target layer (Layer A).
 * - Layer B immediately precedes Layer A in the bundled unit, preserving both explicit
 *   matteLayerId references and implicit track matte (i - 1) indices.
 */
export function groupLayersIntoMatteUnits(layers: LayerDefinition[], frame = 0): LayerUnit[] {
  const layerCount = layers.length;
  if (layerCount === 0) return [];

  const layerMap = new Map<string, { layer: LayerDefinition; index: number }>();
  for (let i = 0; i < layerCount; i++) {
    layerMap.set(layers[i].id, { layer: layers[i], index: i });
  }

  const targetToSourceMap = new Map<string, LayerDefinition>();
  const consumedSourceIds = new Set<string>();

  for (let i = 0; i < layerCount; i++) {
    const layer = layers[i];
    if (layer.matte && layer.matte.type !== 'none') {
      let sourceLayer: LayerDefinition | undefined;
      if (layer.matte.matteLayerId) {
        sourceLayer = layerMap.get(layer.matte.matteLayerId)?.layer;
      } else if (i > 0) {
        sourceLayer = layers[i - 1];
      }

      if (sourceLayer && sourceLayer.id !== layer.id) {
        targetToSourceMap.set(layer.id, sourceLayer);
        consumedSourceIds.add(sourceLayer.id);
      }
    }
  }

  const units: LayerUnit[] = [];

  for (let i = 0; i < layerCount; i++) {
    const layer = layers[i];

    if (consumedSourceIds.has(layer.id)) {
      continue;
    }

    if (targetToSourceMap.has(layer.id)) {
      const source = targetToSourceMap.get(layer.id)!;
      units.push({
        id: layer.id,
        layers: [source, layer],
        effectiveZ: getLayerZDepth(layer, frame),
        originalIndex: i,
      });
    } else {
      units.push({
        id: layer.id,
        layers: [layer],
        effectiveZ: getLayerZDepth(layer, frame),
        originalIndex: i,
      });
    }
  }

  return units;
}

/**
 * Multi-plane Painter's algorithm depth sorting.
 *
 * Sorts layers back-to-front (largest Z-depth / camera distance rendered first,
 * smallest Z-depth rendered last).
 *
 * Guarantees:
 * 1. 2D Fallback: If camera is undefined or !camera.enabled, returns a shallow copy
 *    preserving exact original array order.
 * 2. Matte Masking Invariant: Matte source and target layers remain bundled together
 *    in [source, target] order so that neither explicit IDs nor implicit (i - 1)
 *    track mattes are separated or inverted by depth sorting.
 * 3. Stable Tie-Breaking: Layers with identical Z-depth maintain their original
 *    timeline stack ordering.
 *
 * Exact interface contract from PROJECT.md:
 *   depthSortLayers(layers: LayerDefinition[], camera: CameraDefinition | undefined, frame: number): LayerDefinition[]
 */
export function depthSortLayers(
  layers: LayerDefinition[],
  camera: CameraDefinition | undefined,
  frame: number
): LayerDefinition[] {
  if (!camera || !camera.enabled || layers.length <= 1) {
    return [...layers];
  }

  const units = groupLayersIntoMatteUnits(layers, frame);

  // Painter's algorithm sort: descending order of effectiveZ
  units.sort((a, b) => {
    const zDiff = b.effectiveZ - a.effectiveZ;
    if (Math.abs(zDiff) > 1e-6) {
      return zDiff;
    }
    return a.originalIndex - b.originalIndex;
  });

  const sortedLayers: LayerDefinition[] = [];
  for (let u = 0; u < units.length; u++) {
    const unitLayers = units[u].layers;
    for (let l = 0; l < unitLayers.length; l++) {
      sortedLayers.push(unitLayers[l]);
    }
  }

  return sortedLayers;
}
