import { Vec2 } from '@studio/core/math/vec2';
import { Mat3 } from '@studio/core/math/mat3';

export type TextAlignment = 'left' | 'center' | 'right';
export type RangeShape = 'square' | 'rampUp' | 'rampDown' | 'triangle' | 'round' | 'smooth';
export type RangeAnimatorUnit = 'percentage' | 'index';

export interface TextRangeTransform {
  position?: Vec2;
  scale?: Vec2;
  rotation?: number;
  opacity?: number;
  color?: string;
}

export interface TextRangeAnimator {
  id?: string;
  name?: string;
  start: number; // [0, 1] or index
  end: number;   // [0, 1] or index
  offset?: number; // [-1, 1] or index
  shape?: RangeShape;
  unit?: RangeAnimatorUnit;
  smoothness?: number;
  transform?: TextRangeTransform;
}

export interface TextDefinition {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
  tracking: number; // letter spacing in pixels
  leading: number;  // line height in pixels or multiplier
  align: TextAlignment;
  animators?: TextRangeAnimator[];
  // compatibility alias
  rangeAnimators?: TextRangeAnimator[];
}

export interface TypographyConfig {
  fontFamily: string;
  fontSize: number;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
  tracking: number;
  leading: number;
  alignment?: TextAlignment;
  align?: TextAlignment;
}

export interface ResolvedGlyph {
  char: string;
  index: number;
  lineIndex: number;
  baseX: number;
  baseY: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  color?: string;
  matrix: Mat3;
  basePosition: Vec2; // compatibility with legacy EvaluatedGlyphTransform
}

export interface TextLayoutResult {
  glyphs: ResolvedGlyph[];
  totalWidth: number;
  totalHeight: number;
  width: number;
  height: number;
  bounds: { min: Vec2; max: Vec2 };
  lines: { y: number; width: number; charCount: number }[];
  font?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
}

export type TextLayout = TextLayoutResult;

