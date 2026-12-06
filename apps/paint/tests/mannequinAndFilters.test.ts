import { describe, expect, it } from 'vitest';
import {
  ANATOMICAL_JOINT_IDS,
  BONE_HIERARCHY,
  POSE_PRESETS,
  computeJointWorldPositions,
} from '../src/services/boneRigBuilder';
import { Mannequin3DController } from '../src/services/mannequin3dService';
import {
  loadModel3DFile,
  parseGlbHeader,
  parseObjModel,
} from '../src/services/model3dLoaderService';
import {
  countSelectedPixels,
  createEllipseSelection,
  createLassoSelection,
  createMagicWandSelection,
  createRectSelection,
  getSelectionBounds,
  invertSelection,
} from '../src/services/selectionService';
import {
  applyFreeTransform,
  applyLiquifyPush,
  flipBufferHorizontal,
  flipBufferVertical,
} from '../src/services/transformService';
import {
  applyIllustrationFilter,
  getCoreCanvasFilterCss,
} from '../src/services/illustrationFilterService';
import { TimelapseRecorder } from '../src/services/timelapseService';
import type { FilterKind } from '../src/types/threeDAndFilterTypes';

function buildMinimalGlb(jsonPayload: object): Uint8Array {
  const rawJson = JSON.stringify(jsonPayload);
  const padLen = (4 - (rawJson.length % 4)) % 4;
  const padded = rawJson + ' '.repeat(padLen);
  const jsonBytes = new TextEncoder().encode(padded);
  const totalLen = 12 + 8 + jsonBytes.length;
  const buf = new Uint8Array(totalLen);
  const view = new DataView(buf.buffer);
  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLen, true);
  view.setUint32(12, jsonBytes.length, true);
  view.setUint32(16, 0x4e4f534a, true); // 'JSON'
  buf.set(jsonBytes, 20);
  return buf;
}

describe('Plan 7: 3D Mannequin & Model Loader', () => {
  it('defines 18 anatomical joints and 4 pose presets with valid world positions', () => {
    expect(ANATOMICAL_JOINT_IDS).toHaveLength(18);
    expect(BONE_HIERARCHY).toHaveLength(18);
    for (const presetName of ['standing', 'running', 'sitting', 'action'] as const) {
      const pose = POSE_PRESETS[presetName];
      expect(Object.keys(pose.jointRotations)).toHaveLength(18);
      const world = computeJointWorldPositions(pose);
      expect(Object.keys(world)).toHaveLength(18);
      expect(world.head[1]).toBeGreaterThan(world.pelvis[1]);
    }
  });

  it('bakes shaded non-zero pixels from Mannequin3DController', () => {
    const ctrl = new Mannequin3DController();
    ctrl.applyPreset('action');
    const rgba = ctrl.bakeToImageData(64, 64);
    let opaqueCount = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] > 0) opaqueCount++;
    }
    expect(opaqueCount).toBeGreaterThan(100);
  });

  it('parses valid .obj and .glb models and throws on invalid GLB header', () => {
    const obj = parseObjModel('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n', 'tri.obj');
    expect(obj.vertexCount).toBe(3);
    expect(obj.faceCount).toBe(1);

    const glbBytes = buildMinimalGlb({
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
      accessors: [
        { count: 6, min: [-1, -1, -1], max: [1, 1, 1] },
        { count: 6 },
      ],
    });
    const glb = loadModel3DFile('hero.glb', glbBytes);
    expect(glb.format).toBe('glb');
    expect(glb.vertexCount).toBe(6);
    expect(glb.faceCount).toBe(2);

    expect(() => parseGlbHeader(new Uint8Array([1, 2, 3, 4]))).toThrow();
    const badMagic = new Uint8Array(24);
    expect(() => parseGlbHeader(badMagic)).toThrow();
  });
});

describe('Plan 7: Selection & Transform / Liquify Services', () => {
  it('supports Rect, Ellipse, Lasso triangle, Invert, and Magic Wand selections', () => {
    const rect = createRectSelection(20, 20, 2, 3, 6, 4);
    expect(countSelectedPixels(rect)).toBe(24);
    expect(getSelectionBounds(rect)).toEqual({ x: 2, y: 3, width: 6, height: 4 });
    expect(countSelectedPixels(invertSelection(rect))).toBe(400 - 24);

    const ellipse = createEllipseSelection(20, 20, 10, 10, 5, 5);
    expect(countSelectedPixels(ellipse)).toBeGreaterThan(50);

    const lasso = createLassoSelection(20, 20, [[2, 2], [18, 2], [10, 16]]);
    expect(countSelectedPixels(lasso)).toBeGreaterThan(60);

    const rgba = new Uint8ClampedArray(10 * 10 * 4);
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const i = (y * 10 + x) * 4;
        const isBlock = x < 5 && y < 5;
        rgba[i] = isBlock ? 200 : 20;
        rgba[i + 1] = isBlock ? 100 : 20;
        rgba[i + 2] = isBlock ? 50 : 20;
        rgba[i + 3] = 255;
      }
    }
    const wand = createMagicWandSelection(rgba, 10, 10, 1, 1, 15);
    expect(countSelectedPixels(wand)).toBe(25);
  });

  it('flips buffers H/V, free-transforms, and displaces pixels with Liquify Push', () => {
    const w = 12, h = 12;
    const buf = new Uint8ClampedArray(w * h * 4);
    buf[(1 * w + 2) * 4] = 255;
    buf[(1 * w + 2) * 4 + 3] = 255;

    const fh = flipBufferHorizontal(buf, w, h);
    expect(fh[(1 * w + (w - 1 - 2)) * 4]).toBe(255);

    const fv = flipBufferVertical(buf, w, h);
    expect(fv[((h - 1 - 1) * w + 2) * 4]).toBe(255);

    const moved = applyFreeTransform(buf, w, h, { tx: 2, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 });
    expect(moved[(1 * w + 4) * 4]).toBe(255);

    const dot = new Uint8ClampedArray(w * h * 4);
    dot[(6 * w + 4) * 4] = 255;
    dot[(6 * w + 4) * 4 + 3] = 255;
    const pushed = applyLiquifyPush(dot, w, h, 4, 6, 8, 6, 6, 0.9);
    const shiftedEnergy = pushed[(6 * w + 7) * 4] + pushed[(6 * w + 8) * 4] + pushed[(6 * w + 6) * 4];
    expect(shiftedEnergy).toBeGreaterThan(0);
  });
});

describe('Plan 7: Illustration Filters (@studio/core + Pixel Ops) & Timelapse', () => {
  it('evaluates @studio/core CSS strings and applies all 8 illustration filters', () => {
    expect(getCoreCanvasFilterCss('gaussianBlur', { radius: 6 })).toContain('blur(6.00px)');
    expect(getCoreCanvasFilterCss('colorAdjust', { brightness: 0.2 })).toContain('brightness(1.20)');
    expect(getCoreCanvasFilterCss('autoOutline', { radius: 2 })).toBe('none');

    const w = 16, h = 16;
    const src = new Uint8ClampedArray(w * h * 4);
    for (let y = 5; y <= 10; y++) {
      for (let x = 5; x <= 10; x++) {
        const i = (y * w + x) * 4;
        src[i] = 220; src[i + 1] = 80; src[i + 2] = 60; src[i + 3] = 255;
      }
    }

    const allKinds: FilterKind[] = [
      'gaussianBlur', 'directionalBlur', 'glow', 'dropShadow',
      'colorAdjust', 'autoOutline', 'chromaticAberration', 'screentone',
    ];
    for (const kind of allKinds) {
      const out = applyIllustrationFilter(src, w, h, kind, { radius: 2, dotSpacing: 4, colorHex: '#111111' });
      expect(out.length).toBe(src.length);
    }

    const countOpaque = (b: Uint8ClampedArray) => {
      let c = 0;
      for (let i = 3; i < b.length; i += 4) if (b[i] > 0) c++;
      return c;
    };
    const outlined = applyIllustrationFilter(src, w, h, 'autoOutline', { radius: 2, colorHex: '#000000' });
    expect(countOpaque(outlined)).toBeGreaterThan(countOpaque(src));

    const chroma = applyIllustrationFilter(src, w, h, 'chromaticAberration', { radius: 2 });
    expect(chroma[(7 * w + 4) * 4]).toBe(220); // R shifted left
    expect(chroma[(7 * w + 12) * 4 + 2]).toBe(60); // B shifted right

    const tone = applyIllustrationFilter(src, w, h, 'screentone', { dotSpacing: 4 });
    const uniqueLums = new Set<number>();
    for (let y = 5; y <= 10; y++) {
      for (let x = 5; x <= 10; x++) uniqueLums.add(tone[(y * w + x) * 4]);
    }
    expect(uniqueLums.size).toBeGreaterThanOrEqual(2);
  });

  it('records timelapse snapshots, computes stats, and exports WebM fallback blob', async () => {
    const rec = new TimelapseRecorder();
    const frame = new Uint8ClampedArray(8 * 8 * 4).fill(128);
    expect(rec.recordStrokeSnapshot(frame, 8, 8)).toBe(false);

    rec.start();
    for (let i = 0; i < 15; i++) {
      expect(rec.recordStrokeSnapshot(frame, 8, 8)).toBe(true);
    }
    const stats = rec.getStats();
    expect(stats.isRecording).toBe(true);
    expect(stats.frameCount).toBe(15);
    expect(stats.estimatedDurationSec).toBe(1);

    const exported = await rec.exportWebM();
    expect(exported.frameCount).toBe(15);
    expect(exported.mimeType).toBe('video/webm');
    expect(exported.blob.size).toBeGreaterThan(0);

    rec.stop();
    rec.clear();
    expect(rec.getStats()).toEqual({ frameCount: 0, estimatedDurationSec: 0, isRecording: false });
  });
});
