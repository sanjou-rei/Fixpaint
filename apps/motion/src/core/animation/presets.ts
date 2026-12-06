import { EasingCurve } from '@studio/core/model/types';

// Re-export types
export * from './presetTypes';

// Re-export easing curve exchange
export * from './easingExchange';

// Re-export preset applicator
export * from './presetApplicator';

// Re-export built-in preset library
export * from './presetLibrary';

/**
 * Backward-compatible Easing Preset Definitions
 */
export const EASING_PRESETS: Record<string, EasingCurve> = {
  linear: { type: 'linear' },
  step: { type: 'step' },
  easeIn: {
    type: 'cubicBezier',
    params: [0.42, 0.0, 1.0, 1.0],
  },
  easeOut: {
    type: 'cubicBezier',
    params: [0.0, 0.0, 0.58, 1.0],
  },
  easeInOut: {
    type: 'cubicBezier',
    params: [0.42, 0.0, 0.58, 1.0],
  },
  bounce: {
    type: 'cubicBezier',
    params: [0.34, 1.56, 0.64, 1.0],
  },
  elastic: {
    type: 'cubicBezier',
    params: [0.68, -0.55, 0.27, 1.55],
  },
  cyclic: {
    type: 'cubicBezier',
    params: [0.45, 1.45, 0.55, -0.45],
  },
  amSignature: {
    type: 'cubicBezier',
    params: [0.25, 0.1, 0.25, 1.0],
  },
};

export function getEasingCurve(name: string): EasingCurve {
  return EASING_PRESETS[name] ?? EASING_PRESETS.linear;
}
