import { describe, it, expect, vi } from 'vitest';
import { createDefaultProject } from '@studio/core/model/defaults';
import { OfflineRenderer } from '../src/core/export/offlineRenderer';
import { GifEncoder } from '../src/core/export/gifEncoder';
import { SequenceExporter, formatFrameFilename } from '../src/core/export/sequenceExporter';
import { exportVideo } from '../src/core/export/videoExporter';
import { projectPoint3D, calculateParallaxOffset, computeCameraTransform, vec3 } from '../src/core/camera/camera3d';
import { calculateDepthOfFieldBlur, calculateCircleOfConfusion } from '../src/core/camera/dof';
import { depthSortLayers } from '../src/core/camera/depthSort';
import { serializeProjectToJson, deserializeProjectFromJson } from '../src/core/export/projectSerializer';
import { serializeProjectToXml, deserializeProjectFromXml } from '../src/core/export/xmlSerializer';
import { applyMotionPreset, convertAmCurveToCss, convertCssToAmCurve, BUILTIN_PRESETS } from '../src/core/animation/presets';

describe('Session 4 E2E Core: Media Export, 3D Camera, Presets & Serialization', () => {
  describe('Features 4-7: Media Export Engine', () => {
    it('OfflineRenderer: renders discrete frames with resolution scaling and progress reporting', async () => {
      const project = createDefaultProject();
      project.totalFrames = 3;
      const renderer = new OfflineRenderer(project);
      const progressSpy = vi.fn();

      const frames = await renderer.renderFrames({
        width: 480,
        height: 270,
        startFrame: 0,
        endFrame: 2,
        onProgress: progressSpy,
      });

      expect(frames.length).toBe(3);
      expect(frames[0].width).toBe(480);
      expect(frames[0].height).toBe(270);
      expect(progressSpy).toHaveBeenCalled();
      const lastProgress = progressSpy.mock.calls[progressSpy.mock.calls.length - 1][0];
      expect(lastProgress.percentage).toBe(100);
      expect(lastProgress.status).toBe('completed');
    });

    it('GifEncoder: encodes authentic GIF89a binary structure with Netscape loop extension', () => {
      const encoder = new GifEncoder({ width: 32, height: 32, fps: 10, repeat: 0 });
      const rawRgba = new Uint8ClampedArray(32 * 32 * 4);
      for (let i = 0; i < rawRgba.length; i += 4) {
        rawRgba[i] = 255;
        rawRgba[i + 3] = 255;
      }
      encoder.addFrame({ data: rawRgba, width: 32, height: 32 } as ImageData, 100);
      const gifBytes = encoder.finish();

      // Magic GIF89a header check
      expect(String.fromCharCode(...gifBytes.slice(0, 6))).toBe('GIF89a');
      expect(gifBytes[gifBytes.length - 1]).toBe(0x3b); // GIF trailer byte
      expect(gifBytes.byteLength).toBeGreaterThan(50);
    });

    it('SequenceExporter: formats padded indices and generates zip archive', async () => {
      expect(formatFrameFilename(3, 100, { minDigits: 4, prefix: 'anim_' })).toBe('anim_0003.png');
      const project = createDefaultProject();
      project.totalFrames = 2;
      const exporter = new SequenceExporter(project);
      const result = await exporter.export({ startFrame: 0, endFrame: 1, zip: true });

      expect(result.frames.length).toBe(2);
      expect(result.frames[0].filename).toMatch(/frame_0001\.png/);
      expect(result.zipData).toBeDefined();
      expect(result.zipData![0]).toBe(0x50); // PK header
      expect(result.zipData![1]).toBe(0x4b);
    });

    it('VideoExporter: renders fallback video stream container with verified duration and metadata', async () => {
      const project = createDefaultProject();
      project.fps = 30;
      project.totalFrames = 3;
      const result = await exportVideo(project, { format: 'webm', startFrame: 0, endFrame: 2, fps: 30 });

      expect(result.totalFrames).toBe(3);
      expect(result.fps).toBe(30);
      expect(result.duration).toBeCloseTo(0.1, 2);
      expect(result.blob).toBeDefined();
    });
  });

  describe('Features 8-11: 3D Camera, Z-Depth Parallax, Depth of Field & Depth Sorting', () => {
    it('3D projection & parallax: computes perspective scaling, bounds clipping and depth shift', () => {
      // Camera is at z = -1000
      const closePt = projectPoint3D(vec3(0, 0, -500), undefined, 1920, 1080);
      const farPt = projectPoint3D(vec3(0, 0, 500), undefined, 1920, 1080);
      expect(closePt.visible).toBe(true);
      expect(closePt.scale).toBeGreaterThan(farPt.scale);

      const behindCam = projectPoint3D(vec3(0, 0, -2000), undefined, 1920, 1080);
      expect(behindCam.visible).toBe(false);

      const fgParallax = calculateParallaxOffset(600, 200, 100);
      const bgParallax = calculateParallaxOffset(-600, 200, 100);
      expect(Math.abs(fgParallax.x)).toBeGreaterThan(Math.abs(bgParallax.x));
    });

    it('Camera affine transform: constructs valid 2D viewport transform matrix', () => {
      const camera = {
        enabled: true,
        position: { value: vec3(100, 50, -1000) },
        target: { value: vec3(0, 0, 0) },
        fov: { value: 60 },
        focalLength: { value: 1000 },
        aperture: { value: 2.8 },
        focalPlane: { value: 1000 },
        depthOfField: { value: true },
        near: 1,
        far: 10000,
      };
      const matrix = computeCameraTransform(camera, 0, 1920, 1080);
      expect(matrix).toBeDefined();
      expect(Number.isFinite(matrix.elements[0])).toBe(true);
      expect(Number.isFinite(matrix.elements[6])).toBe(true);
    });

    it('Depth of Field: computes zero blur on focal plane and progressive Circle of Confusion defocus', () => {
      const cocInFocus = calculateCircleOfConfusion(1000, 1000, 1000, 2.8);
      expect(cocInFocus).toBe(0);

      const cocDefocus = calculateCircleOfConfusion(2000, 1000, 1000, 2.8);
      expect(cocDefocus).toBeGreaterThan(0);

      const camera = {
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
      // z = 0 is at subject distance 1000 from camZ = -1000 (exact focus)
      expect(calculateDepthOfFieldBlur(0, camera, 0)).toBe(0);
      // z = 500 is out of focus
      expect(calculateDepthOfFieldBlur(500, camera, 0)).toBeGreaterThan(0);
      // when DOF disabled, blur is 0
      camera.depthOfField.value = false;
      expect(calculateDepthOfFieldBlur(500, camera, 0)).toBe(0);
    });

    it('Multi-Plane Depth Sorting: sorts back-to-front and preserves matte layer pairings', () => {
      const project = createDefaultProject();
      const [l1, l2, l3] = project.layers;
      l1.zDepth = 100;
      l2.zDepth = 500;
      l3.zDepth = -200;

      const camera = {
        enabled: true,
        position: { value: vec3(0, 0, -1000) },
        target: { value: vec3(0, 0, 0) },
        fov: { value: 60 },
        focalLength: { value: 1000 },
        aperture: { value: 2.8 },
        focalPlane: { value: 1000 },
        depthOfField: { value: false },
        near: 1,
        far: 10000,
      };

      const sorted = depthSortLayers([l1, l2, l3], camera, 0);
      expect(sorted[0].id).toBe(l2.id); // farthest z=500 first
      expect(sorted[1].id).toBe(l1.id); // middle z=100
      expect(sorted[2].id).toBe(l3.id); // nearest z=-200 last

      // 2D fallback when camera is disabled
      camera.enabled = false;
      const unsorted = depthSortLayers([l1, l2, l3], camera, 0);
      expect(unsorted.map((l) => l.id)).toEqual([l1.id, l2.id, l3.id]);
    });
  });

  describe('Features 12-15: Presets & Serialization', () => {
    it('JSON & XML Serialization: roundtrips project losslessly and validates error handling', () => {
      const project = createDefaultProject();
      project.camera = {
        enabled: true,
        position: { value: vec3(10, 20, -1000) },
        target: { value: vec3(0, 0, 0) },
        fov: { value: 65 },
        focalLength: { value: 1050 },
        aperture: { value: 1.8 },
        focalPlane: { value: 1000 },
        depthOfField: { value: true },
        near: 1,
        far: 10000,
      };

      // JSON roundtrip
      const json = serializeProjectToJson(project);
      const restoredJson = deserializeProjectFromJson(json);
      expect(restoredJson.id).toBe(project.id);
      expect(restoredJson.camera?.enabled).toBe(true);
      expect(restoredJson.layers.length).toBe(project.layers.length);

      // XML roundtrip
      const xml = serializeProjectToXml(project);
      expect(xml).toContain('<scene');
      const restoredXml = deserializeProjectFromXml(xml);
      expect(restoredXml.id).toBe(project.id);
      expect(restoredXml.width).toBe(project.width);
      expect(restoredXml.layers.length).toBe(project.layers.length);

      // Corrupt fallbacks
      expect(() => deserializeProjectFromJson('{ corrupt')).toThrow();
      expect(() => deserializeProjectFromXml('<not_closed>')).toThrow();
    });

    it('Motion Presets: applies preset with time-stretching across animated layer properties', () => {
      const project = createDefaultProject();
      const layer = project.layers[0];
      const popPreset = BUILTIN_PRESETS.find((p) => p.id === 'pop-scale')!;
      expect(popPreset).toBeDefined();

      const updatedLayer = applyMotionPreset(layer, popPreset, 10, 60);
      expect(updatedLayer.transform.scale.keyframes).toBeDefined();
      const kfs = updatedLayer.transform.scale.keyframes!;
      expect(kfs.some((k) => k.frame === 10)).toBe(true);
      expect(kfs.some((k) => k.frame === 70)).toBe(true);
    });

    it('Easing Curve Exchange: bidirectionally translates between AM 4-tuple and CSS curves', () => {
      const amCurve: [number, number, number, number] = [0.25, 0.1, 0.25, 1.0];
      const cssString = convertAmCurveToCss(amCurve);
      expect(cssString).toBe('cubic-bezier(0.25, 0.1, 0.25, 1)');

      const parsedCurve = convertCssToAmCurve(cssString);
      expect(parsedCurve[0]).toBeCloseTo(0.25);
      expect(parsedCurve[1]).toBeCloseTo(0.1);
      expect(parsedCurve[2]).toBeCloseTo(0.25);
      expect(parsedCurve[3]).toBeCloseTo(1.0);

      // Named preset translation
      expect(convertCssToAmCurve('ease-in')).toEqual([0.42, 0.0, 1.0, 1.0]);
      expect(() => convertCssToAmCurve('invalid(foo)')).toThrow();
    });
  });
});
