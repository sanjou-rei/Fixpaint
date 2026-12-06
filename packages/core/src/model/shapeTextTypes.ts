import { Vec2 } from '../math/vec2';
import { Mat3 } from '../math/mat3';

/**
 * Parametric Vector Shapes
 */
export type ShapeType = 'rectangle' | 'circle' | 'ellipse' | 'star' | 'polygon' | 'path';

export interface RectangleShape {
  type: 'rectangle';
  width: number;
  height: number;
  cornerRadius?: number;
}

export interface CircleShape {
  type: 'circle';
  radius: number;
}

export interface EllipseShape {
  type: 'ellipse';
  radiusX: number;
  radiusY: number;
}

export interface StarShape {
  type: 'star';
  points: number;
  outerRadius: number;
  innerRadius: number;
}

export interface PolygonShape {
  type: 'polygon';
  points: number;
  radius: number;
}

/**
 * Vector Path Command Types (canonical SVG path commands)
 * M = moveTo (1 point)
 * L = lineTo (1 point)
 * C = cubic Bézier (3 points: control1, control2, end)
 * Q = quadratic Bézier (2 points: control, end)
 * Z = closePath (0 points)
 */
export type CommandType = 'M' | 'L' | 'C' | 'Q' | 'Z';

export interface PathCommand {
  type: CommandType;
  points?: Vec2[];
  x?: number;
  y?: number;
  cp1x?: number;
  cp1y?: number;
  cp2x?: number;
  cp2y?: number;
  cpx?: number;
  cpy?: number;
}

export interface PathShapeDefinition {
  type: 'path';
  commands: PathCommand[];
  closed?: boolean;
}

export type ShapeDefinition =
  | RectangleShape
  | CircleShape
  | EllipseShape
  | StarShape
  | PolygonShape
  | PathShapeDefinition;

/**
 * Typography & Text Alignment
 */
export type TextAlignment = 'left' | 'center' | 'right';

/**
 * Text Range Animator Transform Delta
 */
export interface TextRangeTransform {
  position?: Vec2;
  scale?: Vec2;
  rotation?: number;
  opacity?: number;
  color?: string;
}

/**
 * Kinetic Range Animator for Character-by-Character Styling & Motion
 */
export interface TextRangeAnimator {
  id?: string;
  name?: string;
  start: number; // 0..1 or char index
  end: number;   // 0..1 or char index
  offset?: number;
  shape?: 'square' | 'rampUp' | 'rampDown' | 'triangle' | 'round' | 'smooth';
  unit?: 'percentage' | 'index';
  smoothness?: number; // feathering range [0, 1]
  transform?: TextRangeTransform;
}

/**
 * Full Text Layer Definition
 */
export interface TextDefinition {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
  tracking: number; // letter spacing in px
  leading: number;  // line height ratio (e.g. 1.2) or px
  align: TextAlignment;
  animators?: TextRangeAnimator[];
  rangeAnimators?: TextRangeAnimator[];
}

/**
 * Evaluated Glyph Transformation at a specific frame
 */
export interface EvaluatedGlyphTransform {
  char: string;
  index: number;
  lineIndex: number;
  basePosition: Vec2;
  matrix: Mat3;
  opacity: number;
}

/**
 * Evaluated Multiline Text Layout
 */
export interface TextLayout {
  lines: (string | { y: number; width: number; charCount: number })[];
  glyphs: (EvaluatedGlyphTransform | any)[];
  width: number;
  height: number;
  bounds: { min: Vec2; max: Vec2 };
  totalWidth?: number;
  totalHeight?: number;
  font?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
}
