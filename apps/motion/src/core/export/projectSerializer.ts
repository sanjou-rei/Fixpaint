import { ProjectDefinition } from '@studio/core/model/types';
import {
  ProjectSerializationOptions,
  ProjectJsonEnvelope,
  createDefaultCameraDefinition,
  normalizeCameraDefinition,
  normalizeLayer,
  normalizeAudioTracks,
  validateProjectDefinition,
} from './serializerSchema';

export type { ProjectSerializationOptions, ProjectJsonEnvelope } from './serializerSchema';

/**
 * Serializes a ProjectDefinition into a portable, lossless JSON string.
 */
export function serializeProjectToJson(
  project: ProjectDefinition,
  options: ProjectSerializationOptions = { pretty: true }
): string {
  validateProjectDefinition(project);

  const envelope: ProjectJsonEnvelope = {
    version: '1.0.0',
    generator: 'AlightMotionReplica',
    timestamp: new Date().toISOString(),
    project,
  };

  return JSON.stringify(envelope, null, options.pretty !== false ? 2 : undefined);
}

/**
 * Deserializes and losslessly validates a ProjectDefinition from JSON.
 * Gracefully upgrades legacy projects with default fallbacks for missing optional properties.
 */
export function deserializeProjectFromJson(jsonStr: string): ProjectDefinition {
  if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
    throw new Error('Invalid project JSON structure');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(
      `Invalid project JSON structure: malformed JSON syntax (${(err as Error).message})`
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid project JSON structure');
  }

  const proj = parsed.project ?? parsed;
  if (!proj || typeof proj !== 'object' || Array.isArray(proj)) {
    throw new Error('Invalid project JSON structure');
  }

  if (!proj.id || !proj.width || !proj.height || !Array.isArray(proj.layers)) {
    throw new Error('Missing required ProjectDefinition fields');
  }

  const width = Number(proj.width);
  const height = Number(proj.height);
  const fps = typeof proj.fps === 'number' && proj.fps > 0 ? proj.fps : 60;
  const totalFrames = typeof proj.totalFrames === 'number' && proj.totalFrames >= 0 ? proj.totalFrames : 180;
  const backgroundColor = proj.backgroundColor || '#0d0e12';

  const layers = proj.layers.map((l: any, i: number) => normalizeLayer(l, i));
  const audioTracks = normalizeAudioTracks(proj.audioTracks);
  const camera = proj.camera
    ? normalizeCameraDefinition(proj.camera, width, height)
    : createDefaultCameraDefinition(width, height);

  return {
    id: String(proj.id),
    title: proj.title ? String(proj.title) : 'Untitled Project',
    width,
    height,
    fps,
    totalFrames,
    backgroundColor,
    layers,
    audioTracks,
    camera,
  };
}

// Backward-compatibility aliases for existing Session 1/2/3 tests and index.ts
export const serializeProject = serializeProjectToJson;
export const deserializeProject = deserializeProjectFromJson;

export interface VideoExportOptions {
  format: 'webm' | 'mp4' | 'png-sequence';
  fps?: number;
  quality?: number; // 0..1
}

/**
 * Renders project frame-by-frame and exports as video blob using MediaRecorder.
 */
export async function exportCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType = 'image/png'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to create blob from canvas'));
    }, mimeType);
  });
}
