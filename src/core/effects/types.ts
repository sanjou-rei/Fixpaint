import { Vec2 } from '../math/vec2';
import {
  EffectType,
  EffectDefinition,
  GaussianBlurEffect,
  DirectionalBlurEffect,
  DropShadowEffect,
  GlowEffect,
  ColorAdjustmentEffect,
} from '../model/types';

export type {
  EffectType,
  EffectDefinition,
  GaussianBlurEffect,
  DirectionalBlurEffect,
  DropShadowEffect,
  GlowEffect,
  ColorAdjustmentEffect,
};

export interface ResolvedGaussianBlur {
  type: 'gaussianBlur';
  radius: number;
}

export interface ResolvedDirectionalBlur {
  type: 'directionalBlur';
  distance: number;
  angle: number;
}

export interface ResolvedDropShadow {
  type: 'dropShadow';
  color: string;
  blur: number;
  offset: Vec2;
  opacity: number;
}

export interface ResolvedGlow {
  type: 'glow';
  color: string;
  radius: number;
  intensity: number;
}

export interface ResolvedColorAdjustment {
  type: 'colorAdjustment';
  brightness: number;
  contrast: number;
  saturation: number;
  hueShift: number;
}

export type ResolvedEffect =
  | ResolvedGaussianBlur
  | ResolvedDirectionalBlur
  | ResolvedDropShadow
  | ResolvedGlow
  | ResolvedColorAdjustment;
