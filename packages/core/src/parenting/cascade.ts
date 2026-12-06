import { Mat3 } from '../math/mat3';
import { LayerDefinition } from '../model/types';
import { evaluateTransform } from '../animation/interpolator';

export interface HierarchyNode {
  layer: LayerDefinition;
  localTransform: Mat3;
  worldTransform: Mat3;
  children: HierarchyNode[];
}

/**
 * Checks for circular parenting relationships in a list of layers.
 * Returns true if a cycle is detected, false otherwise.
 */
export function hasCircularParenting(layers: LayerDefinition[]): boolean {
  const parentMap = new Map<string, string>();
  for (const layer of layers) {
    if (layer.parentId) {
      parentMap.set(layer.id, layer.parentId);
    }
  }

  for (const layer of layers) {
    const visited = new Set<string>();
    let curr: string | undefined = layer.id;

    while (curr) {
      if (visited.has(curr)) {
        return true;
      }
      visited.add(curr);
      curr = parentMap.get(curr);
    }
  }

  return false;
}

/**
 * Computes world transform matrices for all layers at a given time in seconds.
 * Follows parent chain: World = ParentWorld * Local.
 * Prevents cycles safely by breaking loops if circular parenting is present.
 */
export function computeWorldTransforms(
  layers: LayerDefinition[],
  time: number
): Map<string, Mat3> {
  const localTransforms = new Map<string, Mat3>();
  const layerMap = new Map<string, LayerDefinition>();

  for (const layer of layers) {
    layerMap.set(layer.id, layer);
    const resolved = evaluateTransform(layer.transform, time);
    localTransforms.set(layer.id, resolved.matrix);
  }

  const worldTransforms = new Map<string, Mat3>();

  function resolveWorld(layerId: string, visited: Set<string>): Mat3 {
    if (worldTransforms.has(layerId)) {
      return worldTransforms.get(layerId)!;
    }

    const local = localTransforms.get(layerId) ?? Mat3.identity();
    const layer = layerMap.get(layerId);

    if (!layer || !layer.parentId) {
      worldTransforms.set(layerId, local);
      return local;
    }

    if (visited.has(layer.parentId)) {
      // Circular reference detected; fallback to local transform
      worldTransforms.set(layerId, local);
      return local;
    }

    visited.add(layerId);
    const parentWorld = resolveWorld(layer.parentId, visited);
    visited.delete(layerId);

    const world = parentWorld.multiply(local);
    worldTransforms.set(layerId, world);
    return world;
  }

  for (const layer of layers) {
    resolveWorld(layer.id, new Set<string>());
  }

  return worldTransforms;
}

/**
 * Contract alias for computing hierarchical world transforms across parented layers.
 */
export const computeCascadeTransforms = computeWorldTransforms;

/**
 * Builds a hierarchical tree of nodes representing the layer parent-child relationships.
 * Root nodes are layers with no parentId or whose parent is not present in the layer list.
 *
 * @param layers List of layer definitions.
 * @param frame Current animation frame (or time index). Defaults to 0.
 * @returns Array of root HierarchyNode objects with their children populated.
 */
export function buildHierarchyTree(
  layers: LayerDefinition[],
  frame = 0
): HierarchyNode[] {
  const worldTransforms = computeWorldTransforms(layers, frame);
  const nodes = new Map<string, HierarchyNode>();

  for (const layer of layers) {
    const local = evaluateTransform(layer.transform, frame).matrix;
    const world = worldTransforms.get(layer.id) ?? local;
    nodes.set(layer.id, {
      layer,
      localTransform: local,
      worldTransform: world,
      children: [],
    });
  }

  const roots: HierarchyNode[] = [];

  for (const layer of layers) {
    const node = nodes.get(layer.id)!;
    if (layer.parentId && nodes.has(layer.parentId) && layer.parentId !== layer.id) {
      const parentNode = nodes.get(layer.parentId)!;
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
