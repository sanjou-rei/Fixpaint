import { Mat3 } from '@studio/core/math/mat3';
import { ProjectDefinition, LayerDefinition, AnimatedProperty } from '@studio/core/model/types';
import { CameraDefinition } from '@studio/core/camera/types';
import { calculateDepthOfFieldBlur } from '../camera/dof';
import { depthSortLayers, getLayerZDepth } from '../camera/depthSort';
import { computeWorldTransforms } from '@studio/core/parenting/cascade';
import { interpolateProperty } from '@studio/core/animation/interpolator';

export { getLayerZDepth } from '../camera/depthSort';

export interface PreparedPipeline {
  sortedLayers: LayerDefinition[];
  consumedLayerIds: Set<string>;
  worldTransforms: Map<string, Mat3>;
  cameraActive: boolean;
  camera?: CameraDefinition;
}

export interface LayerRenderState {
  matrix: Mat3;
  dofBlur: number;
}

function evalProp<T>(prop: T | AnimatedProperty<T> | undefined, frame: number, defVal: T): T {
  if (prop === undefined || prop === null) return defVal;
  if (typeof prop === 'object' && ('value' in (prop as any) || 'keyframes' in (prop as any))) {
    return interpolateProperty(prop as AnimatedProperty<T>, frame);
  }
  return prop as T;
}

/**
 * Computes 3x3 affine parallax transformation matrix for a layer at zDepth.
 */
export function computeLayerParallaxMatrix(
  zDepth: number,
  camera: CameraDefinition | undefined,
  frame: number,
  viewportWidth: number,
  viewportHeight: number
): Mat3 {
  if (!camera || !camera.enabled) {
    return Mat3.identity();
  }

  const pos = evalProp(camera.position, frame, { x: 0, y: 0, z: -1000 });
  const target = evalProp(camera.target, frame, { x: 0, y: 0, z: 0 });
  const focalLength = evalProp(camera.focalLength, frame, 1000);

  const baseDist = Math.max(1, target.z - pos.z);
  const layerDist = baseDist + zDepth;

  if (layerDist <= (camera.near ?? 1.0)) {
    return Mat3.scaling(0, 0); // Behind near clipping plane
  }

  const perspectiveScale = baseDist / layerDist;
  const zoom = (focalLength / baseDist) * perspectiveScale;

  const cx = viewportWidth / 2;
  const cy = viewportHeight / 2;

  const tCenter = Mat3.translation(cx, cy);
  const sScale = Mat3.scaling(zoom, zoom);
  const tCam = Mat3.translation(-pos.x, -pos.y);

  return tCenter.multiply(sScale).multiply(tCam);
}

/**
 * Resolves effective screen matrix and Depth-of-Field blur for a layer.
 */
export function resolveLayerRenderState(
  layer: LayerDefinition,
  camera: CameraDefinition | undefined,
  worldMatrix: Mat3 | undefined,
  frame: number,
  viewportWidth: number,
  viewportHeight: number
): LayerRenderState {
  const baseMatrix = worldMatrix ?? Mat3.identity();
  if (!camera || !camera.enabled) {
    return { matrix: baseMatrix, dofBlur: 0 };
  }

  const zDepth = getLayerZDepth(layer, frame);
  const parallaxMatrix = computeLayerParallaxMatrix(zDepth, camera, frame, viewportWidth, viewportHeight);
  const matrix = parallaxMatrix.multiply(baseMatrix);
  const dofBlur = calculateDepthOfFieldBlur(zDepth, camera, frame);

  return { matrix, dofBlur };
}

/**
 * Prepares sorted layers, pre-scans consumed matte sources, and evaluates world transforms.
 */
export function prepareRenderPipeline(
  project: ProjectDefinition,
  frame: number,
  _viewportWidth: number,
  _viewportHeight: number
): PreparedPipeline {
  const camera = project.camera;
  const cameraActive = !!(camera && camera.enabled);

  // Depth sort layers if camera is enabled (preserving matte pairs)
  const sortedLayers = cameraActive
    ? depthSortLayers(project.layers, camera, frame)
    : project.layers;

  // Pre-scan to identify consumed matte source layers
  const consumedLayerIds = new Set<string>();
  for (let i = 0; i < sortedLayers.length; i++) {
    const layer = sortedLayers[i];
    if (layer.matte && layer.matte.type !== 'none') {
      let sourceLayer: LayerDefinition | undefined;
      if (layer.matte.matteLayerId) {
        sourceLayer = project.layers.find((l) => l.id === layer.matte!.matteLayerId);
      } else if (i > 0) {
        sourceLayer = sortedLayers[i - 1];
      }
      if (sourceLayer) {
        consumedLayerIds.add(sourceLayer.id);
      }
    }
  }

  const worldTransforms = computeWorldTransforms(project.layers, frame);

  return {
    sortedLayers,
    consumedLayerIds,
    worldTransforms,
    cameraActive,
    camera,
  };
}
