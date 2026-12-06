import { describe, it, expect } from 'vitest';
import { createDefaultProject } from '@studio/core/model/defaults';
import { LayerDefinition, ProjectDefinition } from '@studio/core/model/types';
import { OfflineRenderer } from '../src/core/export/offlineRenderer';
import { GifEncoder } from '../src/core/export/gifEncoder';
import { SequenceExporter } from '../src/core/export/sequenceExporter';
import { exportVideo } from '../src/core/export/videoExporter';
import { projectPoint3D, vec3 } from '../src/core/camera/camera3d';
import { calculateDepthOfFieldBlur, calculateCircleOfConfusion } from '../src/core/camera/dof';
import { depthSortLayers } from '../src/core/camera/depthSort';
import { serializeProjectToJson, deserializeProjectFromJson } from '../src/core/export/projectSerializer';
import { serializeProjectToXml, deserializeProjectFromXml } from '../src/core/export/xmlSerializer';
import { applyMotionPreset, BUILTIN_PRESETS } from '../src/core/animation/presets';

describe('Session 4 E2E Scenarios: Cross-Feature Integration & Production Pipeline', () => {
  describe('Tier 2: Boundary & Corner Cases', () => {
    it('handles empty compositions, zero-duration projects, and empty layer stacks gracefully', async () => {
      const emptyProject: ProjectDefinition = {
        id: 'empty_proj',
        title: 'Empty Composition',
        width: 1920,
        height: 1080,
        fps: 30,
        totalFrames: 0,
        backgroundColor: '#000000',
        layers: [],
      };

      const renderer = new OfflineRenderer(emptyProject);
      const frames = await renderer.renderFrames({ startFrame: 0, endFrame: 0 });
      expect(frames.length).toBeLessThanOrEqual(1);
      expect(depthSortLayers([], undefined, 0)).toEqual([]);

      const json = serializeProjectToJson(emptyProject);
      const restored = deserializeProjectFromJson(json);
      expect(restored.layers.length).toBe(0);
      expect(restored.totalFrames).toBe(0);
    });

    it('survives extreme camera angles, deep clipping planes, and single-frame loop encodings', () => {
      const ptExtreme = projectPoint3D(
        vec3(0, 0, 50000),
        { position: vec3(0, 0, -1000), target: vec3(0, 0, 0), fov: 120, focalLength: 50000, near: 1, far: 100000 },
        1920,
        1080
      );
      expect(ptExtreme.visible).toBe(true);
      expect(Number.isFinite(ptExtreme.point2D.x)).toBe(true);

      expect(calculateCircleOfConfusion(1200, 1200, 1000, 1.4)).toBe(0);

      const encoder = new GifEncoder({ width: 16, height: 16, fps: 1, repeat: -1 });
      const rawRgba = new Uint8ClampedArray(16 * 16 * 4);
      encoder.addFrame({ data: rawRgba, width: 16, height: 16 } as ImageData);
      const bytes = encoder.finish();
      expect(bytes.byteLength).toBeGreaterThan(30);
      expect(bytes[bytes.length - 1]).toBe(0x3b);
    });
  });

  describe('Tier 3: Cross-Feature Integration', () => {
    it('integrates 3D camera depth sorting with track matte associations across roundtrip serialization', () => {
      const project = createDefaultProject();
      const base = project.layers;

      const bgLayer: LayerDefinition = { ...base[0], id: 'bg-layer', name: 'Background Plane', zDepth: 800 };
      const maskSource: LayerDefinition = { ...base[1], id: 'matte-source', name: 'Matte Mask Shape', zDepth: 100 };
      const maskedTarget: LayerDefinition = {
        ...base[2],
        id: 'matte-target',
        name: 'Masked Layer',
        zDepth: 100,
        matte: { type: 'alpha', matteLayerId: 'matte-source' },
      };
      const fgLayer: LayerDefinition = { ...base[0], id: 'fg-layer', name: 'Foreground Title', zDepth: -300 };

      project.layers = [bgLayer, maskSource, maskedTarget, fgLayer];
      project.camera = {
        enabled: true,
        position: { value: vec3(0, 0, -1000) },
        target: { value: vec3(0, 0, 0) },
        fov: { value: 60 },
        focalLength: { value: 1000 },
        aperture: { value: 2.8 },
        focalPlane: { value: 1000 },
        depthOfField: { value: true },
        near: 1,
        far: 10000,
      };

      const sorted = depthSortLayers(project.layers, project.camera, 0);
      expect(sorted[0].id).toBe('bg-layer');
      const sourceIdx = sorted.findIndex((l) => l.id === 'matte-source');
      const targetIdx = sorted.findIndex((l) => l.id === 'matte-target');
      expect(Math.abs(sourceIdx - targetIdx)).toBe(1);
      expect(sorted[sorted.length - 1].id).toBe('fg-layer');

      const json = serializeProjectToJson(project);
      const fromJson = deserializeProjectFromJson(json);
      expect(fromJson.layers.length).toBe(4);
      expect(fromJson.camera?.enabled).toBe(true);

      const xml = serializeProjectToXml(fromJson);
      const fromXml = deserializeProjectFromXml(xml);
      expect(fromXml.layers.length).toBe(4);
      expect(fromXml.camera?.enabled).toBe(true);
      expect(fromXml.layers.find((l) => l.id === 'matte-target')?.matte?.type).toBe('alpha');
    });
  });

  describe('Tier 4: Real-World Motion Graphics Production Pipeline', () => {
    it('executes end-to-end motion graphics pipeline: 3D scene, presets, serialization, offline render & media export', async () => {
      // 1. Build authentic 3D motion graphics scene
      const project = createDefaultProject();
      project.totalFrames = 3;
      project.fps = 30;

      const skyLayer: LayerDefinition = { ...project.layers[0], id: 'prod-sky', name: 'Deep Nebula Sky', zDepth: 1200 };
      const heroEmblem: LayerDefinition = { ...project.layers[1], id: 'prod-hero', name: 'Hero Emblem', zDepth: 0 };
      const popPreset = BUILTIN_PRESETS.find((p) => p.id === 'pop-scale')!;
      const animatedHero = applyMotionPreset(heroEmblem, popPreset, 0, 3);
      const sparkleLayer: LayerDefinition = { ...project.layers[2], id: 'prod-sparkle', name: 'Foreground Sparkle', zDepth: -400 };

      project.layers = [skyLayer, animatedHero, sparkleLayer];

      // 2. Configure Animatable 3D Camera with Optical Depth-of-Field
      project.camera = {
        enabled: true,
        position: {
          value: vec3(0, 0, -1000),
          keyframes: [{ frame: 0, value: vec3(0, 0, -1000) }, { frame: 2, value: vec3(0, 50, -800) }],
        },
        target: { value: vec3(0, 0, 0) },
        fov: { value: 65 },
        focalLength: { value: 1000 },
        aperture: { value: 2.0 },
        focalPlane: { value: 1000 },
        depthOfField: { value: true },
        near: 1,
        far: 10000,
      };

      const heroBlur = calculateDepthOfFieldBlur(0, project.camera, 0);
      const skyBlur = calculateDepthOfFieldBlur(1200, project.camera, 0);
      expect(heroBlur).toBe(0);
      expect(skyBlur).toBeGreaterThan(heroBlur);

      // 3. Lossless Project Serialization Verification (JSON & XML)
      const jsonStr = serializeProjectToJson(project);
      const restoredProject = deserializeProjectFromJson(jsonStr);
      expect(restoredProject.layers.length).toBe(3);
      expect(restoredProject.camera?.position.keyframes?.length).toBe(2);

      const xmlStr = serializeProjectToXml(restoredProject);
      const restoredFromXml = deserializeProjectFromXml(xmlStr);
      expect(restoredFromXml.layers.length).toBe(3);
      expect(restoredFromXml.camera?.aperture).toBeDefined();

      // 4. Deterministic Offline Rendering
      const offlineRenderer = new OfflineRenderer(restoredFromXml);
      const renderedFrames = await offlineRenderer.renderFrames({
        width: 320,
        height: 180,
        startFrame: 0,
        endFrame: 2,
      });
      expect(renderedFrames.length).toBe(3);
      expect(renderedFrames[0].width).toBe(320);

      // 5. Multi-Format Media Exports
      // Export A: Animated GIF
      const gifEncoder = new GifEncoder({ width: 320, height: 180, fps: 30, repeat: 0 });
      for (const frameCanvas of renderedFrames) {
        gifEncoder.addFrame(frameCanvas, 33);
      }
      const gifBinary = gifEncoder.finish();
      expect(gifBinary[0]).toBe(0x47); // 'G'
      expect(gifBinary[1]).toBe(0x49); // 'I'
      expect(gifBinary[2]).toBe(0x46); // 'F'
      expect(gifBinary.byteLength).toBeGreaterThan(100);

      // Export B: PNG Sequence + ZIP Bundle
      const sequenceExporter = new SequenceExporter(restoredFromXml);
      const seqResult = await sequenceExporter.export({
        width: 320,
        height: 180,
        startFrame: 0,
        endFrame: 2,
        zip: true,
      });
      expect(seqResult.frames.length).toBe(3);
      expect(seqResult.zipData).toBeDefined();
      expect(seqResult.zipData!.length).toBeGreaterThan(50);

      // Export C: Fallback Video Stream
      const videoResult = await exportVideo(restoredFromXml, {
        width: 320,
        height: 180,
        fps: 30,
        startFrame: 0,
        endFrame: 2,
      });
      expect(videoResult.totalFrames).toBe(3);
      expect(videoResult.duration).toBeCloseTo(0.1, 2);
      expect(videoResult.blob).toBeDefined();
    });
  });
});
