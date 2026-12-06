import { Vec2 } from '../math/vec2';

export type PathCommandType = 'M' | 'L' | 'C' | 'Q' | 'Z';

export interface MoveCommand {
  type: 'M';
  x: number;
  y: number;
  points?: Vec2[];
}

export interface LineCommand {
  type: 'L';
  x: number;
  y: number;
  points?: Vec2[];
}

export interface CubicBezierCommand {
  type: 'C';
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
  x: number;
  y: number;
  points?: Vec2[];
}

export interface QuadBezierCommand {
  type: 'Q';
  cpx: number;
  cpy: number;
  x: number;
  y: number;
  points?: Vec2[];
}

export interface CloseCommand {
  type: 'Z';
  points?: Vec2[];
}

export type PathCommand =
  | MoveCommand
  | LineCommand
  | CubicBezierCommand
  | QuadBezierCommand
  | CloseCommand;

export interface Subpath {
  commands: PathCommand[];
  closed?: boolean;
}

export interface VectorPath {
  commands: PathCommand[];
  closed?: boolean;
  subpaths: Subpath[];
}

export type StrokeCap = 'butt' | 'round' | 'square';
export type StrokeJoin = 'miter' | 'round' | 'bevel';

export interface PathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export type PathMorphStrategy = 'strict' | 'promoteToCubic' | 'resample';
