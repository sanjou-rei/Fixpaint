import { Keyframe, TransformDefinition, EffectDefinition } from '@studio/core/model/types';

export type PresetCategory = 'entrance' | 'emphasis' | 'exit' | 'loop' | 'transition';

export interface MotionPreset {
  id: string;
  name: string;
  category: PresetCategory;
  description?: string;
  durationFrames: number;
  properties: Partial<Record<keyof TransformDefinition, Keyframe<any>[]>>;
  effects?: EffectDefinition[];
}
