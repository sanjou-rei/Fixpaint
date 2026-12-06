import {
  createAnimatedProperty,
  createDefaultStyle,
  createDefaultTransform,
  vec2,
  type AnimatedProperty,
  type LayerDefinition,
  type ProjectDefinition,
} from '@studio/core';

export const DEFAULT_PAINT_BRIDGE_KEY = 'studio.paintToMotion.handoff.v1';

export interface ImportedMotionResult {
  project: ProjectDefinition;
  importedLayerCount: number;
  warnings: string[];
}

interface RawBridgeEnvelope {
  version?: number;
  project?: ProjectDefinition;
}

function normalizeOpacity(raw: unknown, fallback = 1): AnimatedProperty<number> {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return createAnimatedProperty(Math.max(0, Math.min(1, raw)));
  }
  if (raw && typeof raw === 'object' && 'value' in raw) {
    const prop = raw as AnimatedProperty<number>;
    const val = typeof prop.value === 'number' && Number.isFinite(prop.value) ? prop.value : fallback;
    return createAnimatedProperty(Math.max(0, Math.min(1, val)), prop.keyframes);
  }
  return createAnimatedProperty(fallback);
}

function normalizeLayer(
  layer: Partial<LayerDefinition>,
  index: number,
  totalFrames: number,
  cx: number,
  cy: number,
  warnings: string[]
): LayerDefinition {
  const id = typeof layer.id === 'string' && layer.id.trim() ? layer.id.trim() : `imported-layer-${index + 1}`;
  if (id !== layer.id) warnings.push(`Layer[${index}] missing id; assigned "${id}"`);

  const name = typeof layer.name === 'string' && layer.name.trim() ? layer.name.trim() : `Layer ${index + 1}`;
  const startFrame =
    typeof layer.startFrame === 'number' && Number.isFinite(layer.startFrame) && layer.startFrame >= 0
      ? Math.floor(layer.startFrame)
      : 0;
  const endFrame =
    typeof layer.endFrame === 'number' && Number.isFinite(layer.endFrame) && layer.endFrame > startFrame
      ? Math.floor(layer.endFrame)
      : Math.max(startFrame + 1, totalFrames);

  const opacity = normalizeOpacity(layer.opacity ?? layer.transform?.opacity, 1);
  const baseTf = createDefaultTransform({ position: vec2(cx, cy), pivot: vec2(cx, cy), opacity: opacity.value });
  const tf = layer.transform;

  return {
    id,
    name,
    type: layer.type ?? 'image',
    parentId: layer.parentId,
    startFrame,
    endFrame,
    visible: layer.visible !== false,
    locked: layer.locked,
    blendMode: layer.blendMode ?? 'normal',
    opacity,
    transform: tf
      ? {
          position: tf.position ?? baseTf.position,
          scale: tf.scale ?? baseTf.scale,
          rotation: tf.rotation ?? baseTf.rotation,
          pivot: tf.pivot ?? baseTf.pivot,
          opacity: normalizeOpacity(tf.opacity ?? opacity, opacity.value),
        }
      : baseTf,
    shape: layer.shape,
    text: layer.text,
    style: layer.style ?? createDefaultStyle({ fill: null, stroke: null, strokeWidth: 0 }),
    matte: layer.matte,
    effects: layer.effects,
    zDepth: layer.zDepth,
  };
}

export function importPaintBridgePackage(raw: string | RawBridgeEnvelope): ImportedMotionResult {
  const envelope: RawBridgeEnvelope = typeof raw === 'string' ? (JSON.parse(raw) as RawBridgeEnvelope) : raw;
  if (!envelope || typeof envelope !== 'object') throw new Error('Paint bridge payload must be an object');
  if (envelope.version !== 1) throw new Error(`Unsupported Paint bridge version: ${String(envelope.version)}`);

  const src = envelope.project;
  if (!src || typeof src !== 'object') throw new Error('Paint bridge payload is missing project definition');
  if (typeof src.width !== 'number' || !Number.isFinite(src.width) || src.width <= 0) throw new Error('Paint bridge project must have width > 0');
  if (typeof src.height !== 'number' || !Number.isFinite(src.height) || src.height <= 0) throw new Error('Paint bridge project must have height > 0');
  if (!Array.isArray(src.layers)) throw new Error('Paint bridge project must include a layers array');

  const warnings: string[] = [];
  const fps = typeof src.fps === 'number' && src.fps > 0 ? Math.round(src.fps) : 30;
  const totalFrames = typeof src.totalFrames === 'number' && src.totalFrames > 0 ? Math.round(src.totalFrames) : 180;
  const layers = src.layers.map((layer, i) =>
    normalizeLayer(layer, i, totalFrames, src.width / 2, src.height / 2, warnings)
  );

  return {
    project: {
      id: src.id?.trim() || `imported-paint-${Date.now()}`,
      title: src.title?.trim() || 'Imported Paint Project',
      width: Math.round(src.width),
      height: Math.round(src.height),
      fps,
      totalFrames,
      backgroundColor: src.backgroundColor || '#121213',
      layers,
      audioTracks: src.audioTracks,
      camera: src.camera,
    },
    importedLayerCount: layers.length,
    warnings,
  };
}

export function readPendingPaintBridge(storageKey = DEFAULT_PAINT_BRIDGE_KEY): ImportedMotionResult | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(storageKey);
  return raw ? importPaintBridgePackage(raw) : null;
}
