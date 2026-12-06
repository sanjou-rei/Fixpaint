import { Vec2, vec2 } from '@studio/core/math/vec2';
import { Mat3 } from '@studio/core/math/mat3';
import { AnimatedProperty } from '@studio/core/model/types';
import { interpolateProperty } from '@studio/core/animation/interpolator';
import { Vec3, CameraDefinition, Camera3DConfig } from '@studio/core/camera/types';
import { vec3 } from './math3d';

export type { Vec3, CameraDefinition, Camera3DConfig, CameraState, Layer3DTransform } from '@studio/core/camera/types';
export { vec3, Mat4 } from './math3d';
export { calculateDepthOfFieldBlur, calculateCircleOfConfusion, cocToPixelBlurRadius, MAX_DOF_BLUR_RADIUS } from './dof';
export { depthSortLayers, getLayerZDepth, groupLayersIntoMatteUnits } from './depthSort';

export const DEFAULT_CAMERA_3D: Camera3DConfig = {
  position: vec3(0, 0, -1000),
  target: vec3(0, 0, 0),
  fov: 60,
  focalLength: 1000,
  near: 1,
  far: 10000,
};

function evalProp<T>(prop: T | AnimatedProperty<T> | undefined, frame: number, defVal: T): T {
  if (prop === undefined || prop === null) return defVal;
  if (typeof prop === 'object' && ('value' in (prop as any) || 'keyframes' in (prop as any))) {
    return interpolateProperty(prop as AnimatedProperty<T>, frame);
  }
  return prop as T;
}

/**
 * Projects a 3D coordinate (x, y, z) onto a 2D viewport plane using perspective projection.
 */
export function projectPoint3D(
  point: Vec3,
  camera: Camera3DConfig = DEFAULT_CAMERA_3D,
  viewportWidth = 1920,
  viewportHeight = 1080
): { point2D: Vec2; scale: number; visible: boolean } {
  const rx = point.x - camera.position.x;
  const ry = point.y - camera.position.y;
  const rz = point.z - camera.position.z;

  if (rz <= camera.near || rz >= camera.far) {
    return { point2D: vec2(0, 0), scale: 0, visible: false };
  }

  const perspective = camera.focalLength / rz;
  const screenX = viewportWidth / 2 + rx * perspective;
  const screenY = viewportHeight / 2 + ry * perspective;

  return { point2D: vec2(screenX, screenY), scale: perspective, visible: true };
}

/**
 * Computes depth ordering / parallax depth factor for layers with Z-depth.
 */
export function calculateParallaxOffset(
  z: number,
  cameraX: number,
  cameraY: number,
  depthFactor = 0.5
): Vec2 {
  const factor = 1.0 + (z / 1000) * depthFactor;
  return vec2(-cameraX * factor, -cameraY * factor);
}

/**
 * Computes the global 2D camera affine transform matrix (Mat3) for Canvas2D.
 */
export function computeCameraTransform(
  camera: CameraDefinition,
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
  const zoom = focalLength / baseDist;

  const cx = viewportWidth / 2;
  const cy = viewportHeight / 2;

  const tCenter = Mat3.translation(cx, cy);
  const sScale = Mat3.scaling(zoom, zoom);
  const tCam = Mat3.translation(-pos.x, -pos.y);

  return tCenter.multiply(sScale).multiply(tCam);
}

/**
 * Computes the combined camera + layer parallax transform for a specific layer depth.
 */
export function computeLayerParallaxTransform(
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
    return Mat3.scaling(0, 0); // Clipped behind near plane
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
