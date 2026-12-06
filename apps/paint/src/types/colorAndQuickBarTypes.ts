/**
 * Color harmony modes and Color Drop payload types (Plan 4).
 */
export type HarmonyMode = 'complementary' | 'split' | 'analogous' | 'triadic';

export interface ActiveColorState {
  hex: string;
  hsv: [number, number, number];
  harmonyMode: HarmonyMode;
  harmonySwatches: string[];
  recentColors: string[];
}

export interface ColorDropPayload {
  hex: string;
  canvasX: number;
  canvasY: number;
}
