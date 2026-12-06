import type { BlendMode } from '@studio/core';

/**
 * Paint layer types and CSP Reference Layer Smart Fill contracts (Plan 5).
 */
export type PaintLayerKind = 'raster' | 'vector' | 'folder' | 'model3d';

export interface PaintLayer {
  id: string;
  name: string;
  kind: PaintLayerKind;
  parentId: string | null;
  visible: boolean;
  opacity: number;
  blendMode: BlendMode;
  alphaLock: boolean;
  clipToBelow: boolean;
  isReference: boolean;
}

export interface FloodFillOptions {
  gapClosingPx: number;
  areaScalingPx: number;
  tolerance: number;
  useReferenceLayers: boolean;
}
