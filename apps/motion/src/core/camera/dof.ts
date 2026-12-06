import { AnimatedProperty } from '@studio/core/model/types';
import { interpolateProperty } from '@studio/core/animation/interpolator';
import { CameraDefinition } from '@studio/core/camera/types';

export const MAX_DOF_BLUR_RADIUS = 300;

function evalProp<T>(prop: T | AnimatedProperty<T> | undefined, frame: number, defaultValue: T): T {
  if (prop === undefined || prop === null) return defaultValue;
  if (typeof prop === 'object' && ('value' in (prop as any) || 'keyframes' in (prop as any))) {
    return interpolateProperty(prop as AnimatedProperty<T>, frame);
  }
  return prop as T;
}

/**
 * Calculates the Circle of Confusion (CoC) diameter in screen pixel units
 * based on Gaussian thin-lens geometric optics and perspective projection.
 *
 * Formula:
 *   A = focalLength / fNumber (entrance pupil diameter)
 *   CoC = A * (|S - S0| / S)
 *
 * @param subjectDistance Distance S along the optical axis from camera to layer
 * @param focalDistance Distance S0 along optical axis from camera to focal plane
 * @param focalLength Camera lens focal length f
 * @param fNumber Lens aperture f-number N
 */
export function calculateCircleOfConfusion(
  subjectDistance: number,
  focalDistance: number,
  focalLength: number,
  fNumber: number
): number {
  if (fNumber <= 0 || focalLength <= 0 || focalDistance <= 0) {
    return 0;
  }

  const entrancePupil = focalLength / fNumber;
  const safeS = Math.max(1.0, subjectDistance);
  const safeS0 = Math.max(1.0, focalDistance);

  const coc = entrancePupil * (Math.abs(safeS - safeS0) / safeS);
  return Number.isFinite(coc) ? Math.max(0, coc) : 0;
}

/**
 * Converts a Circle of Confusion diameter into a Canvas 2D filter pixel blur radius.
 * In 2.5D compositing, the blur radius is half the CoC diameter (R = CoC / 2).
 */
export function cocToPixelBlurRadius(cocDiameter: number, maxBlur = MAX_DOF_BLUR_RADIUS): number {
  if (!Number.isFinite(cocDiameter) || cocDiameter <= 0) {
    return 0;
  }
  const radius = cocDiameter / 2;
  return Math.min(maxBlur, Math.max(0, radius));
}

/**
 * Computes Depth-of-Field lens blur radius for a layer at a given Z-depth and timeline frame.
 *
 * Exact interface contract from PROJECT.md:
 *   calculateDepthOfFieldBlur(zDepth: number, camera: CameraDefinition, frame: number): number
 */
export function calculateDepthOfFieldBlur(
  zDepth: number,
  camera: CameraDefinition,
  frame: number
): number {
  if (!camera || !camera.enabled) {
    return 0;
  }

  const dofEnabled = evalProp(camera.depthOfField, frame, true);
  if (!dofEnabled) {
    return 0;
  }

  const focalLength = evalProp(camera.focalLength, frame, 1000);
  const aperture = evalProp(camera.aperture, frame, 0);
  const focalPlane = evalProp(camera.focalPlane, frame, 0);
  const camPos = evalProp(camera.position, frame, { x: 0, y: 0, z: -1000 });

  if (aperture <= 0 || focalLength <= 0) {
    return 0;
  }

  const near = camera.near ?? 1.0;
  const far = camera.far ?? 10000.0;

  const camZ = camPos?.z ?? -1000;
  const distFromCam = zDepth - camZ;

  let S: number;
  let S0: number;

  if (focalPlane > 0 && Math.abs((zDepth - camZ) - focalPlane) <= Math.abs(zDepth - focalPlane)) {
    S = distFromCam;
    S0 = focalPlane;
  } else {
    S = Math.abs(zDepth - camZ);
    S0 = Math.abs(focalPlane - camZ);
  }

  if (S <= near || S >= far) {
    return 0;
  }

  const coc = calculateCircleOfConfusion(S, S0, focalLength, aperture);
  return cocToPixelBlurRadius(coc);
}
