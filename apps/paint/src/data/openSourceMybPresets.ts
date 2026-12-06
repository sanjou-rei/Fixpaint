import { parseMybBrush } from '../services/mybParserService';
import type { BrushPreset } from '../types/brushEngineTypes';

/**
 * Authentic CC0-1.0 Public Domain .myb brush definitions sourced from
 * https://github.com/mypaint/mypaint-brushes (libmypaint v2 format).
 * Original authors: Martin Renold (classic), David Revoy / Deevad, Ramon Miranda.
 */
const RAW_MYPAINT_CC0_DEFS: ReadonlyArray<{
  id: string;
  displayName: string;
  creator: string;
  mybJson: string;
}> = [
  {
    id: 'kabura-pen',
    displayName: 'MyPaint Kabura G-Pen (CC0)',
    creator: 'MyPaint Classic (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'classic/kabura',
      settings: {
        radius_logarithmic: { base_value: 0.92, inputs: { pressure: [[0, -0.75], [0.5, 0.0], [1, 0.65]] } },
        opaque: { base_value: 1.0, inputs: {} },
        dabs_per_actual_radius: { base_value: 4.2, inputs: {} },
        dabs_per_basic_radius: { base_value: 2.0, inputs: {} },
        hardness: { base_value: 0.86, inputs: {} },
        elliptical_dab_ratio: { base_value: 1.0, inputs: {} },
        elliptical_dab_angle: { base_value: 0.0, inputs: {} },
        slow_tracking: { base_value: 2.6, inputs: {} },
      },
    }),
  },
  {
    id: 'calligraphy-nib',
    displayName: 'MyPaint Calligraphy Nib (CC0)',
    creator: 'MyPaint Classic (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'classic/calligraphy',
      settings: {
        radius_logarithmic: { base_value: 2.02, inputs: { pressure: [[0, -0.35], [1, 0.35]] } },
        opaque: { base_value: 1.0, inputs: {} },
        dabs_per_actual_radius: { base_value: 3.4, inputs: {} },
        elliptical_dab_ratio: { base_value: 5.46, inputs: {} },
        elliptical_dab_angle: { base_value: 45.92, inputs: {} },
        direction_filter: { base_value: 2.0, inputs: {} },
        hardness: { base_value: 0.74, inputs: {} },
        slow_tracking: { base_value: 2.2, inputs: {} },
      },
    }),
  },
  {
    id: 'deevad-2b-pencil',
    displayName: 'Deevad 2B Graphite (CC0)',
    creator: 'David Revoy / Deevad (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'deevad/2B_pencil',
      settings: {
        radius_logarithmic: { base_value: 0.95, inputs: { pressure: [[0, -0.35], [1, 0.3]] } },
        opaque: { base_value: 0.68, inputs: { pressure: [[0, -0.5], [1, 0.45]], random: [[0, -0.18], [1, 0.18]] } },
        dabs_per_actual_radius: { base_value: 4.0, inputs: {} },
        offset_by_random: { base_value: 0.12, inputs: {} },
        elliptical_dab_ratio: { base_value: 1.6, inputs: { xtilt: [[-60, 1.4], [0, 0], [60, 1.4]] } },
        elliptical_dab_angle: { base_value: 35.0, inputs: { random: [[0, -90], [1, 90]] } },
        hardness: { base_value: 0.48, inputs: {} },
        slow_tracking: { base_value: 1.1, inputs: {} },
      },
    }),
  },
  {
    id: 'classic-charcoal',
    displayName: 'MyPaint Willow Charcoal (CC0)',
    creator: 'MyPaint Classic (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'classic/charcoal',
      settings: {
        radius_logarithmic: { base_value: 1.85, inputs: { pressure: [[0, -0.3], [1, 0.45]] } },
        opaque: { base_value: 0.72, inputs: { pressure: [[0, -0.55], [1, 0.4]], random: [[0, -0.22], [1, 0.22]] } },
        dabs_per_actual_radius: { base_value: 5.0, inputs: {} },
        offset_by_random: { base_value: 0.22, inputs: {} },
        hardness: { base_value: 0.36, inputs: {} },
        elliptical_dab_ratio: { base_value: 1.8, inputs: { xtilt: [[-60, 1.8], [60, 1.8]] } },
        slow_tracking: { base_value: 0.9, inputs: {} },
      },
    }),
  },
  {
    id: 'deevad-watercolor',
    displayName: 'Deevad Expressive Watercolor (CC0)',
    creator: 'David Revoy / Deevad (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'deevad/watercolor_expressive',
      settings: {
        radius_logarithmic: { base_value: 2.65, inputs: { pressure: [[0, -0.45], [1, 0.55]] } },
        opaque: { base_value: 0.64, inputs: { pressure: [[0, -0.35], [1, 0.35]], random: [[0, -0.15], [1, 0.15]] } },
        dabs_per_actual_radius: { base_value: 2.0, inputs: {} },
        dabs_per_basic_radius: { base_value: 4.0, inputs: {} },
        elliptical_dab_ratio: { base_value: 2.2, inputs: {} },
        elliptical_dab_angle: { base_value: 90.0, inputs: { random: [[0, -180], [1, 180]] } },
        hardness: { base_value: 0.23, inputs: {} },
        offset_by_random: { base_value: 0.08, inputs: { pressure: [[0, 0], [1, 0.25]] } },
        smudge: { base_value: 0.56, inputs: { pressure: [[0, 0.15], [1, -0.1]] } },
        smudge_length: { base_value: 0.62, inputs: {} },
        change_color_h: { base_value: 0.04, inputs: {} },
        change_color_v: { base_value: 0.06, inputs: {} },
        slow_tracking: { base_value: 1.8, inputs: {} },
      },
    }),
  },
  {
    id: 'classic-dry-brush',
    displayName: 'MyPaint Dry Bristle Ink (CC0)',
    creator: 'MyPaint Classic (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'classic/dry_brush',
      settings: {
        radius_logarithmic: { base_value: 1.95, inputs: { pressure: [[0, -0.35], [1, 0.4]] } },
        opaque: { base_value: 0.84, inputs: { pressure: [[0, -0.4], [1, 0.2]], random: [[0, -0.25], [1, 0.25]] } },
        dabs_per_actual_radius: { base_value: 6.0, inputs: {} },
        offset_by_random: { base_value: 0.16, inputs: {} },
        hardness: { base_value: 0.42, inputs: {} },
        elliptical_dab_ratio: { base_value: 1.9, inputs: {} },
        slow_tracking: { base_value: 1.5, inputs: {} },
      },
    }),
  },
  {
    id: 'classic-ink-blot',
    displayName: 'MyPaint Sumi Ink Blot (CC0)',
    creator: 'MyPaint Classic (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'classic/ink_blot',
      settings: {
        radius_logarithmic: { base_value: 2.25, inputs: { pressure: [[0, -0.6], [1, 0.7]] } },
        opaque: { base_value: 0.96, inputs: {} },
        dabs_per_actual_radius: { base_value: 3.32, inputs: {} },
        offset_by_random: { base_value: 0.14, inputs: {} },
        radius_by_random: { base_value: 0.2, inputs: { random: [[0, -0.35], [1, 0.35]] } },
        hardness: { base_value: 0.68, inputs: {} },
        slow_tracking: { base_value: 2.0, inputs: {} },
      },
    }),
  },
  {
    id: 'deevad-airbrush',
    displayName: 'Deevad Studio Airbrush (CC0)',
    creator: 'David Revoy / Deevad (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'deevad/airbrush',
      settings: {
        radius_logarithmic: { base_value: 3.15, inputs: { pressure: [[0, -0.25], [1, 0.35]] } },
        opaque: { base_value: 0.42, inputs: { pressure: [[0, -0.35], [1, 0.4]] } },
        dabs_per_actual_radius: { base_value: 5.75, inputs: {} },
        hardness: { base_value: 0.12, inputs: {} },
        slow_tracking: { base_value: 1.4, inputs: {} },
      },
    }),
  },
  {
    id: 'ramon-penbrush',
    displayName: 'Ramon Comic PenBrush (CC0)',
    creator: 'Ramon Miranda (CC0)',
    mybJson: JSON.stringify({
      parent_brush_name: 'ramon/PenBrush',
      settings: {
        radius_logarithmic: { base_value: 1.26, inputs: { pressure: [[0, -0.8], [1, 0.72]] } },
        opaque: { base_value: 1.0, inputs: {} },
        dabs_per_actual_radius: { base_value: 4.5, inputs: {} },
        hardness: { base_value: 0.84, inputs: {} },
        slow_tracking: { base_value: 3.2, inputs: {} },
      },
    }),
  },
];

export const OPEN_SOURCE_MYB_PRESETS: ReadonlyArray<BrushPreset> = RAW_MYPAINT_CC0_DEFS.map((entry) =>
  parseMybBrush(entry.mybJson, { id: entry.id, displayName: entry.displayName, creator: entry.creator })
);

export const SAMPLE_MYB_RAW_JSON: string = RAW_MYPAINT_CC0_DEFS[4].mybJson;
