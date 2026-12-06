import { interpolateProperty } from '../animation/interpolator';
import { EffectDefinition, ResolvedEffect } from './types';

/**
 * Evaluates an effect at a specific timeline frame, interpolating all animatable parameters.
 */
export function evaluateEffect(effect: EffectDefinition, frame: number): ResolvedEffect {
  switch (effect.type) {
    case 'gaussianBlur': {
      const radius = Math.max(0, interpolateProperty(effect.radius, frame));
      return {
        type: 'gaussianBlur',
        radius,
      };
    }

    case 'directionalBlur': {
      const distance = Math.max(0, interpolateProperty(effect.distance, frame));
      const angle = interpolateProperty(effect.angle, frame);
      return {
        type: 'directionalBlur',
        distance,
        angle,
      };
    }

    case 'dropShadow': {
      const color = interpolateProperty(effect.color, frame);
      const blur = Math.max(0, interpolateProperty(effect.blur, frame));
      const offset = interpolateProperty(effect.offset, frame);
      const opacity = Math.max(0, Math.min(1, interpolateProperty(effect.opacity, frame)));
      return {
        type: 'dropShadow',
        color,
        blur,
        offset,
        opacity,
      };
    }

    case 'glow': {
      const color = interpolateProperty(effect.color, frame);
      const radius = Math.max(0, interpolateProperty(effect.radius, frame));
      const intensity = Math.max(0, interpolateProperty(effect.intensity, frame));
      return {
        type: 'glow',
        color,
        radius,
        intensity,
      };
    }

    case 'colorAdjustment': {
      const brightness = interpolateProperty(effect.brightness, frame);
      const contrast = interpolateProperty(effect.contrast, frame);
      const saturation = interpolateProperty(effect.saturation, frame);
      const hueShift = interpolateProperty(effect.hueShift, frame);
      return {
        type: 'colorAdjustment',
        brightness,
        contrast,
        saturation,
        hueShift,
      };
    }
  }
}

/**
 * Evaluates an array of effects for a layer at a given frame.
 */
export function evaluateEffects(effects: EffectDefinition[] | undefined, frame: number): ResolvedEffect[] {
  if (!effects || effects.length === 0) return [];
  return effects.map((e) => evaluateEffect(e, frame));
}
