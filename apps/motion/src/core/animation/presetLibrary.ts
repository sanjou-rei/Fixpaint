import { MotionPreset } from './presetTypes';
import { EasingCurve } from '@studio/core/model/types';

const EASE_OUT: EasingCurve = { type: 'cubicBezier', params: [0.0, 0.0, 0.58, 1.0] };
const EASE_IN: EasingCurve = { type: 'cubicBezier', params: [0.42, 0.0, 1.0, 1.0] };
const EASE_IN_OUT: EasingCurve = { type: 'cubicBezier', params: [0.42, 0.0, 0.58, 1.0] };
const EASE_BOUNCE: EasingCurve = { type: 'cubicBezier', params: [0.34, 1.56, 0.64, 1.0] };

export const BUILTIN_PRESETS: MotionPreset[] = [
  // --- ENTRANCE ---
  {
    id: 'fade-in',
    name: 'Fade In',
    category: 'entrance',
    description: 'Smooth opacity fade from invisible to fully opaque',
    durationFrames: 30,
    properties: {
      opacity: [{ frame: 0, value: 0.0 }, { frame: 30, value: 1.0, easing: EASE_OUT }],
    },
  },
  {
    id: 'slide-in-up',
    name: 'Slide In Up',
    category: 'entrance',
    description: 'Slides up from bottom while fading in',
    durationFrames: 30,
    properties: {
      position: [{ frame: 0, value: { x: 0, y: 150 } }, { frame: 30, value: { x: 0, y: 0 }, easing: EASE_OUT }],
      opacity: [{ frame: 0, value: 0.0 }, { frame: 20, value: 1.0, easing: EASE_OUT }],
    },
  },
  {
    id: 'pop-scale',
    name: 'Pop Scale',
    category: 'entrance',
    description: 'Scales up with dynamic overshoot bounce',
    durationFrames: 30,
    properties: {
      scale: [{ frame: 0, value: { x: 0.0, y: 0.0 } }, { frame: 30, value: { x: 1.0, y: 1.0 }, easing: EASE_BOUNCE }],
      opacity: [{ frame: 0, value: 0.0 }, { frame: 10, value: 1.0, easing: { type: 'linear' } }],
    },
  },
  {
    id: 'bounce-entrance',
    name: 'Bounce Entrance',
    category: 'entrance',
    description: 'High drop with physical ground bounces',
    durationFrames: 40,
    properties: {
      position: [
        { frame: 0, value: { x: 0, y: -200 } }, { frame: 24, value: { x: 0, y: 0 }, easing: EASE_BOUNCE },
        { frame: 32, value: { x: 0, y: -30 }, easing: EASE_IN_OUT }, { frame: 40, value: { x: 0, y: 0 }, easing: EASE_OUT },
      ],
      opacity: [{ frame: 0, value: 0.0 }, { frame: 12, value: 1.0, easing: { type: 'linear' } }],
    },
  },

  // --- EMPHASIS ---
  {
    id: 'pulse',
    name: 'Pulse',
    category: 'emphasis',
    description: 'Rhythmic expansion and contraction',
    durationFrames: 30,
    properties: {
      scale: [
        { frame: 0, value: { x: 1.0, y: 1.0 } },
        { frame: 15, value: { x: 1.25, y: 1.25 }, easing: EASE_IN_OUT },
        { frame: 30, value: { x: 1.0, y: 1.0 }, easing: EASE_IN_OUT },
      ],
    },
  },
  {
    id: 'shake',
    name: 'Shake',
    category: 'emphasis',
    description: 'Rapid camera tremor and jitter',
    durationFrames: 24,
    properties: {
      position: [
        { frame: 0, value: { x: 0, y: 0 } }, { frame: 4, value: { x: -16, y: 0 }, easing: { type: 'linear' } },
        { frame: 8, value: { x: 16, y: 0 }, easing: { type: 'linear' } }, { frame: 12, value: { x: -12, y: 0 }, easing: { type: 'linear' } },
        { frame: 16, value: { x: 12, y: 0 }, easing: { type: 'linear' } }, { frame: 20, value: { x: -4, y: 0 }, easing: { type: 'linear' } },
        { frame: 24, value: { x: 0, y: 0 }, easing: { type: 'linear' } },
      ],
      rotation: [
        { frame: 0, value: 0.0 }, { frame: 6, value: -0.05, easing: { type: 'linear' } },
        { frame: 12, value: 0.05, easing: { type: 'linear' } }, { frame: 18, value: -0.02, easing: { type: 'linear' } },
        { frame: 24, value: 0.0, easing: { type: 'linear' } },
      ],
    },
  },
  {
    id: 'heartbeat',
    name: 'Heartbeat',
    category: 'emphasis',
    description: 'Double-pulse cardiac rhythm',
    durationFrames: 36,
    properties: {
      scale: [
        { frame: 0, value: { x: 1.0, y: 1.0 } }, { frame: 8, value: { x: 1.2, y: 1.2 }, easing: EASE_OUT },
        { frame: 14, value: { x: 1.0, y: 1.0 }, easing: EASE_IN }, { frame: 20, value: { x: 1.35, y: 1.35 }, easing: EASE_OUT },
        { frame: 36, value: { x: 1.0, y: 1.0 }, easing: EASE_IN_OUT },
      ],
    },
  },
  {
    id: 'glitch',
    name: 'Glitch',
    category: 'emphasis',
    description: 'Digital stutter with RGB color offset',
    durationFrames: 20,
    properties: {
      position: [
        { frame: 0, value: { x: 0, y: 0 } }, { frame: 4, value: { x: 25, y: -5 }, easing: { type: 'step' } },
        { frame: 8, value: { x: -20, y: 8 }, easing: { type: 'step' } }, { frame: 12, value: { x: 10, y: -3 }, easing: { type: 'step' } },
        { frame: 16, value: { x: -5, y: 2 }, easing: { type: 'step' } }, { frame: 20, value: { x: 0, y: 0 }, easing: { type: 'step' } },
      ],
      scale: [
        { frame: 0, value: { x: 1.0, y: 1.0 } }, { frame: 6, value: { x: 1.15, y: 0.85 }, easing: { type: 'step' } },
        { frame: 12, value: { x: 0.9, y: 1.1 }, easing: { type: 'step' } }, { frame: 20, value: { x: 1.0, y: 1.0 }, easing: { type: 'step' } },
      ],
    },
    effects: [
      {
        type: 'colorAdjustment',
        brightness: { value: 0.3 },
        contrast: { value: 0.5 },
        saturation: { value: 0.8 },
        hueShift: { value: 0.4 },
      },
    ],
  },

  // --- EXIT ---
  {
    id: 'fade-out',
    name: 'Fade Out',
    category: 'exit',
    description: 'Smooth opacity dissolve to transparent',
    durationFrames: 30,
    properties: {
      opacity: [{ frame: 0, value: 1.0 }, { frame: 30, value: 0.0, easing: EASE_IN }],
    },
  },
  {
    id: 'slide-out-down',
    name: 'Slide Out Down',
    category: 'exit',
    description: 'Accelerates downward and vanishes',
    durationFrames: 30,
    properties: {
      position: [{ frame: 0, value: { x: 0, y: 0 } }, { frame: 30, value: { x: 0, y: 180 }, easing: EASE_IN }],
      opacity: [{ frame: 0, value: 1.0 }, { frame: 30, value: 0.0, easing: EASE_IN }],
    },
  },
  {
    id: 'shrink-exit',
    name: 'Shrink Exit',
    category: 'exit',
    description: 'Spins and compresses to vanishing point',
    durationFrames: 25,
    properties: {
      scale: [{ frame: 0, value: { x: 1.0, y: 1.0 } }, { frame: 25, value: { x: 0.0, y: 0.0 }, easing: EASE_IN }],
      rotation: [{ frame: 0, value: 0.0 }, { frame: 25, value: 0.5, easing: EASE_IN }],
      opacity: [{ frame: 0, value: 1.0 }, { frame: 25, value: 0.0, easing: { type: 'linear' } }],
    },
  },

  // --- LOOP ---
  {
    id: 'floating-hover',
    name: 'Floating Hover',
    category: 'loop',
    description: 'Gentle harmonic levitation up and down',
    durationFrames: 60,
    properties: {
      position: [
        { frame: 0, value: { x: 0, y: 0 } },
        { frame: 30, value: { x: 0, y: -25 }, easing: EASE_IN_OUT },
        { frame: 60, value: { x: 0, y: 0 }, easing: EASE_IN_OUT },
      ],
    },
  },
  {
    id: 'continuous-spin',
    name: 'Continuous Spin',
    category: 'loop',
    description: 'Seamless 360-degree rotation loop',
    durationFrames: 60,
    properties: {
      rotation: [{ frame: 0, value: 0.0 }, { frame: 60, value: Math.PI * 2, easing: { type: 'linear' } }],
    },
  },
  {
    id: 'pendulum-swing',
    name: 'Pendulum Swing',
    category: 'loop',
    description: 'Natural rotational pendulum oscillation',
    durationFrames: 60,
    properties: {
      rotation: [
        { frame: 0, value: 0.0 }, { frame: 15, value: 0.35, easing: EASE_IN_OUT },
        { frame: 30, value: 0.0, easing: EASE_IN_OUT }, { frame: 45, value: -0.35, easing: EASE_IN_OUT },
        { frame: 60, value: 0.0, easing: EASE_IN_OUT },
      ],
    },
  },

  // --- TRANSITION ---
  {
    id: 'wipe-left',
    name: 'Wipe Left',
    category: 'transition',
    description: 'Horizontal slide wipe across viewport',
    durationFrames: 30,
    properties: {
      position: [{ frame: 0, value: { x: -300, y: 0 } }, { frame: 30, value: { x: 300, y: 0 }, easing: EASE_IN_OUT }],
      opacity: [
        { frame: 0, value: 0.2 }, { frame: 15, value: 1.0, easing: { type: 'linear' } },
        { frame: 30, value: 0.2, easing: { type: 'linear' } },
      ],
    },
  },
  {
    id: 'zoom-crossfade',
    name: 'Zoom Crossfade',
    category: 'transition',
    description: 'Expansive zoom-in with opacity arc',
    durationFrames: 30,
    properties: {
      scale: [{ frame: 0, value: { x: 0.5, y: 0.5 } }, { frame: 30, value: { x: 2.0, y: 2.0 }, easing: { type: 'cubicBezier', params: [0.25, 0.1, 0.25, 1.0] } }],
      opacity: [
        { frame: 0, value: 0.0 }, { frame: 15, value: 1.0, easing: { type: 'linear' } },
        { frame: 30, value: 0.0, easing: EASE_IN },
      ],
    },
  },
];

export function getPresetById(id: string): MotionPreset | undefined {
  return BUILTIN_PRESETS.find((p) => p.id === id);
}

export function getPresetsByCategory(category: MotionPreset['category']): MotionPreset[] {
  return BUILTIN_PRESETS.filter((p) => p.category === category);
}
