import { Vec2 } from '../math/vec2';
import { CameraDefinition } from '../camera/types';
import {
  AnimatedProperty,
  BlendMode,
  MatteDefinition,
  StyleDefinition,
  TransformDefinition,
} from './coreTypes';
import { ShapeDefinition, TextDefinition } from './shapeTextTypes';

/**
 * Visual Effects Definitions
 */
export type EffectType =
  | 'gaussianBlur'
  | 'directionalBlur'
  | 'dropShadow'
  | 'glow'
  | 'colorAdjustment';

export interface GaussianBlurEffect {
  type: 'gaussianBlur';
  radius: AnimatedProperty<number>;
}

export interface DirectionalBlurEffect {
  type: 'directionalBlur';
  distance: AnimatedProperty<number>;
  angle: AnimatedProperty<number>;
}

export interface DropShadowEffect {
  type: 'dropShadow';
  color: AnimatedProperty<string>;
  blur: AnimatedProperty<number>;
  offset: AnimatedProperty<Vec2>;
  opacity: AnimatedProperty<number>;
}

export interface GlowEffect {
  type: 'glow';
  color: AnimatedProperty<string>;
  radius: AnimatedProperty<number>;
  intensity: AnimatedProperty<number>;
}

export interface ColorAdjustmentEffect {
  type: 'colorAdjustment';
  brightness: AnimatedProperty<number>;
  contrast: AnimatedProperty<number>;
  saturation: AnimatedProperty<number>;
  hueShift: AnimatedProperty<number>;
}

export type EffectDefinition =
  | GaussianBlurEffect
  | DirectionalBlurEffect
  | DropShadowEffect
  | GlowEffect
  | ColorAdjustmentEffect;

/**
 * Audio Multi-Track & Clip Definitions
 */
export interface AudioClipDefinition {
  id: string;
  name: string;
  startFrame: number;
  durationFrames: number;
  sourceUrl?: string;
  sourceOffsetSeconds?: number;
  volume: AnimatedProperty<number>;
  muted?: boolean;
  solo?: boolean;
}

export interface AudioTrackDefinition {
  id: string;
  name: string;
  muted?: boolean;
  solo?: boolean;
  volume: number;
  clips: AudioClipDefinition[];
}

/**
 * Layer Definition
 */
export type LayerType = 'shape' | 'text' | 'image' | 'group';

export interface LayerDefinition {
  id: string;
  name: string;
  type: LayerType;
  parentId?: string;
  startFrame: number;
  endFrame: number;
  startTime?: number;
  endTime?: number;
  visible: boolean;
  locked?: boolean;
  blendMode?: BlendMode | string;
  opacity?: any;
  transform: TransformDefinition;
  shape?: ShapeDefinition;
  text?: TextDefinition;
  style: StyleDefinition;
  matte?: MatteDefinition;
  effects?: EffectDefinition[];
  zDepth?: number | AnimatedProperty<number>;
}

/**
 * Top-Level Project Composition Definition
 */
export interface ProjectDefinition {
  id: string;
  title: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  backgroundColor: string;
  layers: LayerDefinition[];
  audioTracks?: AudioTrackDefinition[];
  camera?: CameraDefinition;
}
