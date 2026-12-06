import { Vec2 } from '../math/vec2';
import { Mat3 } from '../math/mat3';
import { CameraDefinition } from '../camera/types';

/**
 * Easing Curve Specification
 */
export type EasingType = 'linear' | 'step' | 'cubicBezier';

export interface EasingCurve {
  type: EasingType;
  params?: [number, number, number, number]; // [x1, y1, x2, y2]
}

/**
 * Keyframe Definition
 * Target-keyframe easing model: easing specified on keyframe k_{i+1} dictates
 * the transition interpolation curve from keyframe k_i to k_{i+1}.
 */
export interface Keyframe<T> {
  frame: number;
  time?: number; // optional timestamp in seconds
  value: T;
  easing?: EasingCurve;
}

/**
 * Animatable Property
 * Can hold a static baseline value and an optional sequence of keyframes.
 */
export interface AnimatedProperty<T> {
  value: T;
  keyframes?: Keyframe<T>[];
}

/**
 * Layer 2D Transform Properties
 */
export interface TransformDefinition {
  position: AnimatedProperty<Vec2>;
  scale: AnimatedProperty<Vec2>;
  rotation: AnimatedProperty<number>; // in radians
  pivot: AnimatedProperty<Vec2>;
  opacity: AnimatedProperty<number>; // range [0, 1]
}

/**
 * Evaluated transform at a specific frame
 */
export interface ResolvedTransform {
  position: Vec2;
  scale: Vec2;
  rotation: number;
  pivot: Vec2;
  opacity: number;
  matrix: Mat3;
}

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

/**
 * Styling for Vector Elements
 */
export interface StyleDefinition {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  lineCap?: CanvasLineCap;
  lineJoin?: CanvasLineJoin;
  miterLimit?: number;
  dashArray?: number[];
  dashOffset?: number;
}

/**
 * 12 Industry-Standard Alight Motion Blend Modes
 */
export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

/**
 * Matte Masking Modes
 */
export type MatteType = 'none' | 'alpha' | 'alpha-inverted' | 'luma' | 'luma-inverted';

export interface MatteDefinition {
  type: MatteType;
  matteLayerId?: string;
}

/**
 * Visual Effects Definitions
 */
export type EffectType =
  | 'gaussianBlur'
  | 'directionalBlur'
  | 'dropShadow'
  | 'glow'
  | 'colorAdjustment';

export interface GaussianBlurEffect {
  type: 'gaussianBlur';
  radius: AnimatedProperty<number>;
}

export interface DirectionalBlurEffect {
  type: 'directionalBlur';
  distance: AnimatedProperty<number>;
  angle: AnimatedProperty<number>;
}

export interface DropShadowEffect {
  type: 'dropShadow';
  color: AnimatedProperty<string>;
  blur: AnimatedProperty<number>;
  offset: AnimatedProperty<Vec2>;
  opacity: AnimatedProperty<number>;
}

export interface GlowEffect {
  type: 'glow';
  color: AnimatedProperty<string>;
  radius: AnimatedProperty<number>;
  intensity: AnimatedProperty<number>;
}

export interface ColorAdjustmentEffect {
  type: 'colorAdjustment';
  brightness: AnimatedProperty<number>;
  contrast: AnimatedProperty<number>;
  saturation: AnimatedProperty<number>;
  hueShift: AnimatedProperty<number>;
}

export type EffectDefinition =
  | GaussianBlurEffect
  | DirectionalBlurEffect
  | DropShadowEffect
  | GlowEffect
  | ColorAdjustmentEffect;

/**
 * Audio Multi-Track & Clip Definitions
 */
export interface AudioClipDefinition {
  id: string;
  name: string;
  startFrame: number;
  durationFrames: number;
  sourceUrl?: string;
  sourceOffsetSeconds?: number;
  volume: AnimatedProperty<number>;
  muted?: boolean;
  solo?: boolean;
}

export interface AudioTrackDefinition {
  id: string;
  name: string;
  muted?: boolean;
  solo?: boolean;
  volume: number;
  clips: AudioClipDefinition[];
}

/**
 * Layer Definition
 */
export type LayerType = 'shape' | 'text' | 'image' | 'group';

export interface LayerDefinition {
  id: string;
  name: string;
  type: LayerType;
  parentId?: string;
  startFrame: number;
  endFrame: number;
  startTime?: number;
  endTime?: number;
  visible: boolean;
  locked?: boolean;
  blendMode?: BlendMode | string;
  opacity?: any;
  transform: TransformDefinition;
  shape?: ShapeDefinition;
  text?: TextDefinition;
  style: StyleDefinition;
  matte?: MatteDefinition;
  effects?: EffectDefinition[];
  zDepth?: number | AnimatedProperty<number>;
}

/**
 * Top-Level Project Composition Definition
 */
export interface ProjectDefinition {
  id: string;
  title: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  backgroundColor: string;
  layers: LayerDefinition[];
  audioTracks?: AudioTrackDefinition[];
  camera?: CameraDefinition;
}
