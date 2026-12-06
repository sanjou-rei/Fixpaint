/**
 * True Vector Layer, Vector Intersection Eraser & Ruler Snap contracts (Plan 6).
 */
export interface VectorControlPoint {
  x: number;
  y: number;
  width: number;
  pressure: number;
}

export interface VectorStroke {
  id: string;
  brushPresetId: string;
  colorHex: string;
  points: VectorControlPoint[];
}

export type VectorEraserMode = 'segment' | 'intersection' | 'wholeStroke';

export type RulerMode =
  | 'none'
  | 'symmetry'
  | 'radial'
  | 'kaleidoscope'
  | 'perspective1'
  | 'perspective2'
  | 'perspective3';

export interface RulerConfig {
  mode: RulerMode;
  divisions: number;
  vanishingPoints: [number, number][];
  symmetryAxis: { x1: number; y1: number; x2: number; y2: number };
}
