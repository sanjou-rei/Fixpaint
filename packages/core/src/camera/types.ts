import { Vec2 } from '../math/vec2';
import { Mat3 } from '../math/mat3';
import { AnimatedProperty } from '../model/types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Mat4Elements {
  elements: [
    number, number, number, number,
    number, number, number, number,
    number, number, number, number,
    number, number, number, number
  ];
}

export interface CameraDefinition {
  enabled: boolean;
  position: AnimatedProperty<Vec3>;
  target: AnimatedProperty<Vec3>;
  fov: AnimatedProperty<number>;
  focalLength: AnimatedProperty<number>;
  aperture: AnimatedProperty<number>; // for DOF lens blur
  focalPlane: AnimatedProperty<number>; // focus distance Z
  depthOfField: AnimatedProperty<boolean>;
  near: number;
  far: number;
}

export interface CameraState {
  enabled: boolean;
  position: Vec3;
  target: Vec3;
  fov: number;
  focalLength: number;
  aperture: number;
  focalPlane: number;
  depthOfField: boolean;
  near: number;
  far: number;
}

export interface Layer3DTransform {
  layerId: string;
  zDepth: number;
  perspectiveScale: number;
  parallaxOffset: Vec2;
  matrix: Mat3;
  depthOfFieldBlur: number;
}

export interface Camera3DConfig {
  position: Vec3;
  target: Vec3;
  fov: number;
  focalLength: number;
  near: number;
  far: number;
}
