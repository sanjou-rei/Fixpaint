import { PresetCategory, MotionPreset } from '../../../core/animation/presetTypes';

export interface CategoryTabMeta {
  id: 'all' | PresetCategory;
  label: string;
  badgeClass: string;
}

export const CATEGORY_TABS: CategoryTabMeta[] = [
  { id: 'all', label: 'All', badgeClass: 'am-cat-all' },
  { id: 'entrance', label: 'Entrance', badgeClass: 'am-cat-entrance' },
  { id: 'emphasis', label: 'Emphasis', badgeClass: 'am-cat-emphasis' },
  { id: 'exit', label: 'Exit', badgeClass: 'am-cat-exit' },
  { id: 'loop', label: 'Loop', badgeClass: 'am-cat-loop' },
  { id: 'transition', label: 'Transition', badgeClass: 'am-cat-transition' },
];

/**
 * Returns formatted property list and keyframe counts for a given preset.
 */
export function getPresetPropertySummary(preset: MotionPreset): { name: string; keyframes: number }[] {
  const summary: { name: string; keyframes: number }[] = [];
  if (preset.properties) {
    for (const [key, kfs] of Object.entries(preset.properties)) {
      if (kfs && kfs.length > 0) {
        summary.push({ name: key, keyframes: kfs.length });
      }
    }
  }
  if (preset.effects && preset.effects.length > 0) {
    summary.push({ name: `effects (${preset.effects.length})`, keyframes: preset.effects.length });
  }
  return summary;
}

/**
 * Formats duration in frames and seconds.
 */
export function formatPresetDuration(frames: number, fps: number = 60): string {
  const sec = (frames / fps).toFixed(1);
  return `${frames}f (${sec}s)`;
}
