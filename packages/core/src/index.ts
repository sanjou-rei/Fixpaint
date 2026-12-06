/**
 * @studio/core — Shared Studio Core Engine
 */

// Math
export * from './math';

// Model
export * from './model';

// Animation
export * from './animation';

// Camera
export * from './camera';

// Blending
export * from './blending';

// Masking
export * from './masking';

// Effects
export * from './effects';

// Parenting
export * from './parenting';

// Vector (avoid PathCommand collision with ./model; expose VectorPathCommand alias)
export {
  parseSvgPath,
  serializeSvgPath,
  computePathBounds,
  commandToCubic,
  getCommandEndPoint,
  normalizeCommandsToCubic,
  interpolateVectorPath,
  interpolatePath,
} from './vector';
export type {
  PathCommandType,
  MoveCommand,
  LineCommand,
  CubicBezierCommand,
  QuadBezierCommand,
  CloseCommand,
  PathCommand as VectorPathCommand,
  Subpath,
  VectorPath,
  StrokeCap,
  StrokeJoin,
  PathBounds,
  PathMorphStrategy,
} from './vector';
