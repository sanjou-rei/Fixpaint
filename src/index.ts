/**
 * Alight Motion Replica - Core Engine Entry Point
 */

// Math
export * from './core/math/vec2';
export * from './core/math/mat3';
export * from './core/math/bezier';

// Model
export * from './core/model/types';
export * from './core/model/defaults';

// Animation
export * from './core/animation/presets';
export * from './core/animation/interpolator';

// Renderer
export * from './core/renderer/irenderer';
export * from './core/renderer/canvas2d';
export * from './core/renderer/spy';

// Timeline
export * from './core/timeline/clock';
export * from './core/timeline/controller';

// Vector
export { parseSvgPath, serializeSvgPath } from './core/vector/parser';
export { interpolateVectorPath, interpolatePath } from './core/vector/morph';
export { computePathBounds } from './core/vector/bounds';
export type { VectorPath, PathBounds, PathMorphStrategy, StrokeCap, StrokeJoin } from './core/vector/types';

// Text
export { layoutText } from './core/text/layout';
export { evaluateTextAnimators, calculateRangeWeight } from './core/text/animator';
export type { ResolvedGlyph, TextLayoutResult, RangeShape, RangeAnimatorUnit, TextRangeTransform } from './core/text/types';

// Parenting
export * from './core/parenting';

// UI
export * from './ui/CurveEditor';

// Blending (Session 3)
export * from './core/blending';

// Effects (Session 3)
export * from './core/effects';

// Masking (Session 3)
export * from './core/masking';

// Audio (Session 3)
export * from './core/audio';


