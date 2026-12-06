/**
 * Alight Motion Replica - Core Engine Entry Point
 */

// Shared Core (@studio/core)
export * from '@studio/core';

// Animation presets
export * from './core/animation/presets';

// Renderer
export * from './core/renderer/irenderer';
export * from './core/renderer/canvas2d';
export * from './core/renderer/spy';

// Timeline
export * from './core/timeline/clock';
export * from './core/timeline/controller';

// Text
export { layoutText } from './core/text/layout';
export { evaluateTextAnimators, calculateRangeWeight } from './core/text/animator';
export type { ResolvedGlyph, TextLayoutResult, RangeShape, RangeAnimatorUnit, TextRangeTransform } from './core/text/types';

// UI
export * from './ui/CurveEditor';

// Audio (Session 3)
export * from './core/audio';
