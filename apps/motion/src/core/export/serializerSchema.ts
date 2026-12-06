import {
  ProjectDefinition,
  LayerDefinition,
  TransformDefinition,
  StyleDefinition,
  EffectDefinition,
  AudioTrackDefinition,
  AnimatedProperty,
  MatteDefinition,
} from '@studio/core/model/types';
import { CameraDefinition, Vec3 } from '@studio/core/camera/types';

export interface ProjectSerializationOptions {
  pretty?: boolean;
  includeAssets?: boolean;
}

export interface ProjectJsonEnvelope {
  version: string;
  generator: string;
  timestamp: string;
  project: ProjectDefinition;
}

export function createDefaultCameraDefinition(
  _viewportWidth = 1080,
  _viewportHeight = 1080
): CameraDefinition {
  return {
    enabled: false,
    position: { value: { x: 0, y: 0, z: -1000 } },
    target: { value: { x: 0, y: 0, z: 0 } },
    fov: { value: 60 },
    focalLength: { value: 1000 },
    aperture: { value: 2.8 },
    focalPlane: { value: 1000 },
    depthOfField: { value: false },
    near: 1,
    far: 10000,
  };
}

export function normalizeAnimatedProperty<T>(
  prop: any,
  defaultValue: T
): AnimatedProperty<T> {
  if (prop === undefined || prop === null) {
    return { value: defaultValue };
  }
  if (typeof prop === 'object' && 'value' in prop) {
    return {
      value: prop.value !== undefined ? prop.value : defaultValue,
      keyframes: Array.isArray(prop.keyframes)
        ? prop.keyframes.map((k: any) => ({
            frame: typeof k.frame === 'number' ? k.frame : 0,
            time: typeof k.time === 'number' ? k.time : undefined,
            value: k.value,
            easing: k.easing ? { ...k.easing } : undefined,
          }))
        : undefined,
    };
  }
  return { value: prop as T };
}

export function normalizeCameraDefinition(
  cam: any,
  width?: number,
  height?: number
): CameraDefinition {
  const def = createDefaultCameraDefinition(width, height);
  if (!cam || typeof cam !== 'object') return def;

  return {
    enabled: typeof cam.enabled === 'boolean' ? cam.enabled : def.enabled,
    position: normalizeAnimatedProperty<Vec3>(cam.position, def.position.value),
    target: normalizeAnimatedProperty<Vec3>(cam.target, def.target.value),
    fov: normalizeAnimatedProperty<number>(cam.fov, def.fov.value),
    focalLength: normalizeAnimatedProperty<number>(cam.focalLength, def.focalLength.value),
    aperture: normalizeAnimatedProperty<number>(cam.aperture, def.aperture.value),
    focalPlane: normalizeAnimatedProperty<number>(cam.focalPlane, def.focalPlane.value),
    depthOfField: normalizeAnimatedProperty<boolean>(cam.depthOfField, def.depthOfField.value),
    near: typeof cam.near === 'number' && Number.isFinite(cam.near) ? cam.near : def.near,
    far: typeof cam.far === 'number' && Number.isFinite(cam.far) ? cam.far : def.far,
  };
}

export function normalizeTransform(tf: any): TransformDefinition {
  return {
    position: normalizeAnimatedProperty(tf?.position, { x: 0, y: 0 }),
    scale: normalizeAnimatedProperty(tf?.scale, { x: 1, y: 1 }),
    rotation: normalizeAnimatedProperty(tf?.rotation, 0),
    pivot: normalizeAnimatedProperty(tf?.pivot, { x: 0, y: 0 }),
    opacity: normalizeAnimatedProperty(tf?.opacity, 1.0),
  };
}

export function normalizeStyle(st: any): StyleDefinition {
  return {
    fill: st?.fill !== undefined ? st.fill : '#00f0ff',
    stroke: st?.stroke !== undefined ? st.stroke : '#ffffff',
    strokeWidth: typeof st?.strokeWidth === 'number' ? st.strokeWidth : 2,
    lineCap: st?.lineCap ?? 'round',
    lineJoin: st?.lineJoin ?? 'round',
    miterLimit: typeof st?.miterLimit === 'number' ? st.miterLimit : undefined,
    dashArray: Array.isArray(st?.dashArray) ? [...st.dashArray] : undefined,
    dashOffset: typeof st?.dashOffset === 'number' ? st.dashOffset : undefined,
  };
}

export function normalizeMatte(matte: any): MatteDefinition {
  if (!matte || typeof matte !== 'object') {
    return { type: 'none' };
  }
  return {
    type: matte.type ?? 'none',
    matteLayerId: matte.matteLayerId ?? undefined,
  };
}

export function normalizeEffects(effects: any): EffectDefinition[] {
  if (!Array.isArray(effects)) return [];
  return effects.map((eff: any) => {
    switch (eff.type) {
      case 'gaussianBlur':
        return {
          type: 'gaussianBlur',
          radius: normalizeAnimatedProperty(eff.radius, 10),
        };
      case 'directionalBlur':
        return {
          type: 'directionalBlur',
          distance: normalizeAnimatedProperty(eff.distance, 10),
          angle: normalizeAnimatedProperty(eff.angle, 0),
        };
      case 'dropShadow':
        return {
          type: 'dropShadow',
          color: normalizeAnimatedProperty(eff.color, 'rgba(0,0,0,0.5)'),
          blur: normalizeAnimatedProperty(eff.blur, 10),
          offset: normalizeAnimatedProperty(eff.offset, { x: 5, y: 5 }),
          opacity: normalizeAnimatedProperty(eff.opacity, 0.8),
        };
      case 'glow':
        return {
          type: 'glow',
          color: normalizeAnimatedProperty(eff.color, '#00f0ff'),
          radius: normalizeAnimatedProperty(eff.radius, 15),
          intensity: normalizeAnimatedProperty(eff.intensity, 1.0),
        };
      case 'colorAdjustment':
        return {
          type: 'colorAdjustment',
          brightness: normalizeAnimatedProperty(eff.brightness, 0),
          contrast: normalizeAnimatedProperty(eff.contrast, 1),
          saturation: normalizeAnimatedProperty(eff.saturation, 1),
          hueShift: normalizeAnimatedProperty(eff.hueShift, 0),
        };
      default:
        return { ...eff };
    }
  });
}

export function normalizeAudioTracks(tracks: any): AudioTrackDefinition[] {
  if (!Array.isArray(tracks)) return [];
  return tracks.map((t: any, idx: number) => ({
    id: t.id || `track-${idx + 1}`,
    name: t.name || `Audio Track ${idx + 1}`,
    muted: typeof t.muted === 'boolean' ? t.muted : false,
    solo: typeof t.solo === 'boolean' ? t.solo : false,
    volume: typeof t.volume === 'number' ? t.volume : 1.0,
    clips: Array.isArray(t.clips)
      ? t.clips.map((c: any, cIdx: number) => ({
          id: c.id || `clip-${cIdx + 1}`,
          name: c.name || `Audio Clip ${cIdx + 1}`,
          startFrame: typeof c.startFrame === 'number' ? c.startFrame : 0,
          durationFrames: typeof c.durationFrames === 'number' ? c.durationFrames : 60,
          sourceUrl: c.sourceUrl,
          sourceOffsetSeconds: typeof c.sourceOffsetSeconds === 'number' ? c.sourceOffsetSeconds : 0,
          volume: normalizeAnimatedProperty(c.volume, 1.0),
          muted: typeof c.muted === 'boolean' ? c.muted : false,
          solo: typeof c.solo === 'boolean' ? c.solo : false,
        }))
      : [],
  }));
}

export function normalizeLayer(layer: any, index: number): LayerDefinition {
  if (!layer || typeof layer !== 'object') {
    throw new Error(`Invalid project JSON structure: layer at index ${index} must be an object`);
  }
  if (!layer.id || typeof layer.id !== 'string') {
    throw new Error(`Invalid layer at index ${index}: missing required field "id"`);
  }
  if (!layer.type || typeof layer.type !== 'string') {
    throw new Error(`Invalid layer "${layer.id}": missing required field "type"`);
  }

  const zDepth = layer.zDepth !== undefined
    ? (typeof layer.zDepth === 'object'
        ? normalizeAnimatedProperty(layer.zDepth, 0)
        : (Number.isFinite(Number(layer.zDepth)) ? Number(layer.zDepth) : 0))
    : (layer.z !== undefined && Number.isFinite(Number(layer.z)) ? Number(layer.z) : 0);

  return {
    id: layer.id,
    name: layer.name || `Layer ${index + 1}`,
    type: layer.type,
    parentId: layer.parentId || undefined,
    startFrame: typeof layer.startFrame === 'number' ? layer.startFrame : 0,
    endFrame: typeof layer.endFrame === 'number' ? layer.endFrame : 180,
    startTime: typeof layer.startTime === 'number' ? layer.startTime : undefined,
    endTime: typeof layer.endTime === 'number' ? layer.endTime : undefined,
    visible: layer.visible !== false,
    locked: Boolean(layer.locked),
    blendMode: layer.blendMode || 'normal',
    transform: normalizeTransform(layer.transform),
    style: normalizeStyle(layer.style),
    shape: layer.shape ? { ...layer.shape } : undefined,
    text: layer.text ? { ...layer.text } : undefined,
    matte: normalizeMatte(layer.matte),
    effects: normalizeEffects(layer.effects),
    zDepth,
  };
}

export function validateProjectDefinition(project: ProjectDefinition): void {
  if (!project || typeof project !== 'object') {
    throw new Error('Invalid project JSON structure');
  }
  if (!project.id || !project.width || !project.height || !Array.isArray(project.layers)) {
    throw new Error('Missing required ProjectDefinition fields');
  }
}
