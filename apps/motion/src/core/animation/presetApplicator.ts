import { LayerDefinition, TransformDefinition, Keyframe, AnimatedProperty, EffectDefinition } from '@studio/core/model/types';
import { MotionPreset } from './presetTypes';

function cloneValue<T>(val: T): T {
  if (val === null || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(cloneValue) as unknown as T;
  }
  return { ...val };
}

function cloneKeyframe<T>(kf: Keyframe<T>): Keyframe<T> {
  return {
    frame: kf.frame,
    time: kf.time,
    value: cloneValue(kf.value),
    easing: kf.easing
      ? {
          type: kf.easing.type,
          params: kf.easing.params ? ([...kf.easing.params] as [number, number, number, number]) : undefined,
        }
      : undefined,
  };
}

function cloneAnimatedProperty<T>(prop: AnimatedProperty<T>): AnimatedProperty<T> {
  return {
    value: cloneValue(prop.value),
    keyframes: prop.keyframes ? prop.keyframes.map(cloneKeyframe) : undefined,
  };
}

function cloneEffect(effect: EffectDefinition): EffectDefinition {
  const cloned: any = { type: effect.type };
  for (const [k, v] of Object.entries(effect)) {
    if (k === 'type') continue;
    if (v && typeof v === 'object' && 'value' in v) {
      cloned[k] = cloneAnimatedProperty(v as AnimatedProperty<any>);
    } else {
      cloned[k] = cloneValue(v);
    }
  }
  return cloned as EffectDefinition;
}

export function applyMotionPreset(
  layer: LayerDefinition,
  preset: MotionPreset,
  startFrame: number,
  durationFrames?: number
): LayerDefinition {
  const targetDuration = durationFrames !== undefined && durationFrames > 0
    ? durationFrames
    : preset.durationFrames;

  // Deep clone transform
  const clonedTransform: TransformDefinition = {
    position: cloneAnimatedProperty(layer.transform.position),
    scale: cloneAnimatedProperty(layer.transform.scale),
    rotation: cloneAnimatedProperty(layer.transform.rotation),
    pivot: cloneAnimatedProperty(layer.transform.pivot),
    opacity: cloneAnimatedProperty(layer.transform.opacity),
  };

  // Merge properties
  const propKeys = Object.keys(preset.properties) as (keyof TransformDefinition)[];
  for (const prop of propKeys) {
    const presetKfs = preset.properties[prop];
    if (!presetKfs || presetKfs.length === 0) continue;

    const scaledKfs: Keyframe<any>[] = presetKfs.map((kf) => ({
      frame: Math.round(startFrame + (preset.durationFrames > 0 ? (kf.frame / preset.durationFrames) * targetDuration : kf.frame)),
      time: kf.time,
      value: cloneValue(kf.value),
      easing: kf.easing
        ? {
            type: kf.easing.type,
            params: kf.easing.params ? ([...kf.easing.params] as [number, number, number, number]) : undefined,
          }
        : undefined,
    }));

    const existingKfs = clonedTransform[prop].keyframes ?? [];
    if (existingKfs.length === 0) {
      clonedTransform[prop].keyframes = scaledKfs;
    } else {
      const minF = scaledKfs[0].frame;
      const maxF = scaledKfs[scaledKfs.length - 1].frame;
      const filtered = existingKfs.filter((k) => k.frame < minF || k.frame > maxF);
      clonedTransform[prop].keyframes = [...filtered, ...scaledKfs].sort((a, b) => a.frame - b.frame);
    }
  }

  // Merge effects
  let mergedEffects: EffectDefinition[] = layer.effects ? layer.effects.map(cloneEffect) : [];
  if (preset.effects && preset.effects.length > 0) {
    for (const pEffect of preset.effects) {
      const clonedP = cloneEffect(pEffect);
      const existingIdx = mergedEffects.findIndex((e) => e.type === clonedP.type);
      if (existingIdx >= 0) {
        mergedEffects[existingIdx] = clonedP;
      } else {
        mergedEffects.push(clonedP);
      }
    }
  }

  return {
    ...layer,
    transform: clonedTransform,
    effects: mergedEffects,
    style: layer.style ? { ...layer.style } : layer.style,
  };
}
