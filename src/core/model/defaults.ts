import { Vec2, vec2 } from '../math/vec2';
import {
  ProjectDefinition,
  LayerDefinition,
  TransformDefinition,
  StyleDefinition,
  AnimatedProperty,
  Keyframe,
  EasingCurve,
  AudioTrackDefinition,
} from './types';

export function createAnimatedProperty<T>(value: T, keyframes?: Keyframe<T>[]): AnimatedProperty<T> {
  return {
    value,
    keyframes: keyframes ? [...keyframes] : undefined,
  };
}

export function createDefaultTransform(overrides?: Partial<{
  position: Vec2;
  scale: Vec2;
  rotation: number;
  pivot: Vec2;
  opacity: number;
}>): TransformDefinition {
  return {
    position: createAnimatedProperty(overrides?.position ?? vec2(0, 0)),
    scale: createAnimatedProperty(overrides?.scale ?? vec2(1, 1)),
    rotation: createAnimatedProperty(overrides?.rotation ?? 0),
    pivot: createAnimatedProperty(overrides?.pivot ?? vec2(0, 0)),
    opacity: createAnimatedProperty(overrides?.opacity ?? 1.0),
  };
}

export function createDefaultStyle(overrides?: Partial<StyleDefinition>): StyleDefinition {
  return {
    fill: overrides?.fill !== undefined ? overrides.fill : '#00f0ff',
    stroke: overrides?.stroke !== undefined ? overrides.stroke : '#ffffff',
    strokeWidth: overrides?.strokeWidth !== undefined ? overrides.strokeWidth : 2,
    lineCap: overrides?.lineCap ?? 'round',
    lineJoin: overrides?.lineJoin ?? 'round',
  };
}

export const EASE_BOUNCE: EasingCurve = {
  type: 'cubicBezier',
  params: [0.34, 1.56, 0.64, 1.0], // overshoot
};

export const EASE_IN_OUT: EasingCurve = {
  type: 'cubicBezier',
  params: [0.42, 0.0, 0.58, 1.0],
};

export const EASE_OUT: EasingCurve = {
  type: 'cubicBezier',
  params: [0.0, 0.0, 0.58, 1.0],
};

export function createDefaultProject(): ProjectDefinition {
  const width = 1080;
  const height = 1080;
  const fps = 60;
  const totalFrames = 180; // 3 seconds at 60 fps

  const starLayer: LayerDefinition = {
    id: 'layer-star-1',
    name: 'Cyber Star',
    type: 'shape',
    startFrame: 0,
    endFrame: 180,
    visible: true,
    locked: false,
    blendMode: 'normal',
    effects: [
      {
        type: 'dropShadow',
        color: { value: '#00f0ff' },
        blur: { value: 16 },
        offset: { value: vec2(0, 8) },
        opacity: { value: 0.8 },
      },
    ],
    transform: {
      position: {
        value: vec2(540, 540),
        keyframes: [
          { frame: 0, value: vec2(280, 540) },
          { frame: 60, value: vec2(800, 540), easing: EASE_BOUNCE },
          { frame: 120, value: vec2(540, 320), easing: EASE_IN_OUT },
          { frame: 180, value: vec2(280, 540), easing: EASE_OUT },
        ],
      },
      scale: {
        value: vec2(1, 1),
        keyframes: [
          { frame: 0, value: vec2(0.8, 0.8) },
          { frame: 60, value: vec2(1.3, 1.3), easing: EASE_BOUNCE },
          { frame: 120, value: vec2(0.9, 0.9), easing: EASE_IN_OUT },
          { frame: 180, value: vec2(0.8, 0.8), easing: EASE_OUT },
        ],
      },
      rotation: {
        value: 0,
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 90, value: Math.PI, easing: EASE_IN_OUT },
          { frame: 180, value: Math.PI * 2, easing: EASE_IN_OUT },
        ],
      },
      pivot: { value: vec2(0, 0) },
      opacity: {
        value: 1.0,
        keyframes: [
          { frame: 0, value: 0.2 },
          { frame: 30, value: 1.0, easing: EASE_OUT },
          { frame: 150, value: 1.0 },
          { frame: 180, value: 0.2, easing: EASE_IN_OUT },
        ],
      },
    },
    shape: {
      type: 'star',
      points: 5,
      outerRadius: 90,
      innerRadius: 40,
    },
    style: {
      fill: '#00f0ff',
      stroke: '#ffffff',
      strokeWidth: 4,
    },
  };

  const circleLayer: LayerDefinition = {
    id: 'layer-circle-1',
    name: 'Pulse Halo',
    type: 'shape',
    startFrame: 0,
    endFrame: 180,
    visible: true,
    locked: false,
    blendMode: 'screen',
    effects: [
      {
        type: 'glow',
        color: { value: '#ff0077' },
        radius: { value: 24 },
        intensity: { value: 1.8 },
      },
    ],
    transform: {
      position: { value: vec2(540, 540) },
      scale: {
        value: vec2(1, 1),
        keyframes: [
          { frame: 0, value: vec2(0.6, 0.6) },
          { frame: 90, value: vec2(1.4, 1.4), easing: EASE_IN_OUT },
          { frame: 180, value: vec2(0.6, 0.6), easing: EASE_IN_OUT },
        ],
      },
      rotation: { value: 0 },
      pivot: { value: vec2(0, 0) },
      opacity: {
        value: 0.8,
        keyframes: [
          { frame: 0, value: 0.8 },
          { frame: 90, value: 0.3, easing: EASE_IN_OUT },
          { frame: 180, value: 0.8, easing: EASE_IN_OUT },
        ],
      },
    },
    shape: {
      type: 'circle',
      radius: 80,
    },
    style: {
      fill: '#ff0077',
      stroke: '#ffe600',
      strokeWidth: 5,
    },
  };

  const rectLayer: LayerDefinition = {
    id: 'layer-rect-1',
    name: 'Orbiting Crystal',
    type: 'shape',
    startFrame: 0,
    endFrame: 180,
    visible: true,
    locked: false,
    transform: {
      position: {
        value: vec2(540, 780),
        keyframes: [
          { frame: 0, value: vec2(540, 780) },
          { frame: 45, value: vec2(780, 540), easing: EASE_IN_OUT },
          { frame: 90, value: vec2(540, 300), easing: EASE_IN_OUT },
          { frame: 135, value: vec2(300, 540), easing: EASE_IN_OUT },
          { frame: 180, value: vec2(540, 780), easing: EASE_IN_OUT },
        ],
      },
      scale: { value: vec2(1, 1) },
      rotation: {
        value: 0,
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 180, value: Math.PI * 4, easing: { type: 'linear' } },
        ],
      },
      pivot: { value: vec2(0, 0) },
      opacity: { value: 0.95 },
    },
    shape: {
      type: 'rectangle',
      width: 110,
      height: 110,
      cornerRadius: 22,
    },
    style: {
      fill: '#7928ca',
      stroke: '#00dfd8',
      strokeWidth: 3,
    },
  };

  const defaultAudioTrack: AudioTrackDefinition = {
    id: 'audio-track-bgm',
    name: 'Cyberpunk Synth BGM',
    muted: false,
    solo: false,
    volume: 0.85,
    clips: [
      {
        id: 'audio-clip-1',
        name: 'Synth Bass Loop',
        startFrame: 0,
        durationFrames: 180,
        sourceUrl: 'synthetic://ambient-loop-180f',
        volume: {
          value: 0.85,
          keyframes: [
            { frame: 0, value: 0.2 },
            { frame: 30, value: 0.85 },
            { frame: 150, value: 0.85 },
            { frame: 180, value: 0.2 },
          ],
        },
      },
    ],
  };

  return {
    id: 'proj-default-am',
    title: 'Alight Motion Composition',
    width,
    height,
    fps,
    totalFrames,
    backgroundColor: '#0d0e12',
    layers: [circleLayer, starLayer, rectLayer],
    audioTracks: [defaultAudioTrack],
  };
}
