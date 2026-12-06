import { describe, expect, it } from 'vitest';
import { buildCspConceptModel, type CspConceptModelId } from '../src/services/cspConcept3dPrimitives';
import { CSP_THEME_PRESETS } from '../src/services/cspClayMaterial';
import { Mannequin3DController } from '../src/services/mannequin3dService';
import { FEATURED_3D_MARKETPLACE } from '../src/services/marketplace3dService';
import { compositeBakedRgbaToSnapshot } from '../src/services/mesh3dRasterizerService';
import { loadModel3DFile } from '../src/services/model3dLoaderService';
import { ARCHETYPE_MODEL_URLS } from '../src/services/threeDMannequinEngine';
import { computeProportionalRenderSize } from '../src/components/panels/PaintViewport';

function buildRealBinaryGlbOrVrm(isVrm = false): Uint8Array {
  const positions = new Float32Array([
    0, 0.7, 0,
    -0.6, -0.5, 0.5,
    0.6, -0.5, 0.5,
    0, -0.5, -0.6,
  ]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]);
  const binLen = 48 + 24;
  const binChunk = new Uint8Array(binLen);
  binChunk.set(new Uint8Array(positions.buffer), 0);
  binChunk.set(new Uint8Array(indices.buffer), 48);

  const jsonObj = {
    asset: { version: '2.0' },
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 48 },
      { buffer: 0, byteOffset: 48, byteLength: 24 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: [-0.6, -0.5, -0.6], max: [0.6, 0.7, 0.5] },
      { bufferView: 1, componentType: 5123, count: 12, type: 'SCALAR' },
    ],
    ...(isVrm ? { extensions: { VRMC_vrm: { meta: { name: 'MatePad Anime Heroine' } } } } : {}),
  };
  const rawJson = JSON.stringify(jsonObj);
  const jsonPad = (4 - (rawJson.length % 4)) % 4;
  const jsonBytes = new TextEncoder().encode(rawJson + ' '.repeat(jsonPad));

  const totalLen = 12 + 8 + jsonBytes.length + 8 + binChunk.length;
  const out = new Uint8Array(totalLen);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, totalLen, true);
  dv.setUint32(12, jsonBytes.length, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  const binOff = 20 + jsonBytes.length;
  dv.setUint32(binOff, binChunk.length, true);
  dv.setUint32(binOff + 4, 0x004e4942, true);
  out.set(binChunk, binOff + 8);
  return out;
}

describe('CSP 3D Studio: Binary GLB/VRM Mesh Decoder, Manga Lineart & MatePad Marketplace', () => {
  it('decodes binary BIN geometry from .glb and CSP-compatible .vrm humanoid files', () => {
    const glb = loadModel3DFile('prop.glb', buildRealBinaryGlbOrVrm(false));
    expect(glb.format).toBe('glb');
    expect(glb.vertices).toHaveLength(4);
    expect(glb.faces).toHaveLength(4);

    const vrm = loadModel3DFile('avatar.vrm', buildRealBinaryGlbOrVrm(true));
    expect(vrm.format).toBe('vrm');
    expect(vrm.isVrmHumanoid).toBe(true);
    expect(vrm.vrmTitle).toBe('MatePad Anime Heroine');
    expect(vrm.faces).toHaveLength(4);
  });

  it('supports CSP Body Archetypes, M-Pencil joint hit-testing, and Manga Lineart extraction', () => {
    const ctrl = new Mannequin3DController();
    ctrl.setBodyArchetype('female_anime');
    const hitHead = ctrl.pickJointAt(160, 52, 320, 228, 60);
    expect(hitHead).not.toBeNull();

    ctrl.setRenderStyle('manga_lineart');
    const lineart = ctrl.bakeToImageData(96, 96);
    let inkPixels = 0;
    let transparentPixels = 0;
    for (let i = 3; i < lineart.length; i += 4) {
      if (lineart[i] > 0) inkPixels++;
      else transparentPixels++;
    }
    expect(inkPixels).toBeGreaterThan(40);
    expect(transparentPixels).toBeGreaterThan(inkPixels);

    const mesh = loadModel3DFile('tetra.glb', buildRealBinaryGlbOrVrm(false));
    ctrl.setCustomModel(mesh);
    ctrl.setRenderStyle('shaded');
    const shadedMesh = ctrl.bakeToImageData(64, 64);
    let meshOpaque = 0;
    for (let i = 3; i < shadedMesh.length; i += 4) if (shadedMesh[i] > 0) meshOpaque++;
    expect(meshOpaque).toBeGreaterThan(80);
  });

  it('builds valid CSP Concept Art 3D meshes (Hand, Katana, Wings, Cube, Room) and bakes shaded + lineart', () => {
    const ids: CspConceptModelId[] = ['hand_open', 'hand_fist', 'katana_sword', 'white_wings', 'prim_cube', 'prim_room'];
    const ctrl = new Mannequin3DController();
    for (const id of ids) {
      const m = buildCspConceptModel(id);
      expect(m.vertices.length).toBeGreaterThanOrEqual(8);
      expect(m.faces.length).toBeGreaterThanOrEqual(12);
      for (const [x, y, z] of m.vertices) {
        expect(Math.max(Math.abs(x), Math.abs(y), Math.abs(z))).toBeLessThanOrEqual(1.01);
      }

      ctrl.setCustomModel(m);
      ctrl.setRenderStyle('shaded');
      const shaded = ctrl.bakeToImageData(48, 48);
      let shadedCount = 0;
      for (let i = 3; i < shaded.length; i += 4) if (shaded[i] > 0) shadedCount++;
      expect(shadedCount).toBeGreaterThan(30);

      ctrl.setRenderStyle('manga_lineart');
      const ink = ctrl.bakeToImageData(48, 48);
      let inkCount = 0;
      for (let i = 3; i < ink.length; i += 4) if (ink[i] > 0) inkCount++;
      expect(inkCount).toBeGreaterThan(10);
    }
  });

  it('composites baked 3D RGBA onto WebGL2 snapshot and exposes CC0 3D marketplace items', () => {
    expect(FEATURED_3D_MARKETPLACE.length).toBeGreaterThanOrEqual(10);
    const snap = new Uint8Array(32 * 32 * 4);
    const src = new Uint8ClampedArray(16 * 16 * 4);
    src[(8 * 16 + 8) * 4] = 200;
    src[(8 * 16 + 8) * 4 + 3] = 255;
    const merged = compositeBakedRgbaToSnapshot(snap, 32, 32, src, 16, 16);
    expect(merged.some((v) => v > 0)).toBe(true);
  });

  it('preserves proportional 3:2 MatePad aspect ratio (no gepeng clamp) and configures CSP Ver.2/Ver.1 presets', () => {
    const { renderW, renderH } = computeProportionalRenderSize(2800, 1840, 2048);
    expect(renderW).toBe(2048);
    expect(renderH).toBe(1346);
    expect(Math.abs(renderW / renderH - 2800 / 1840)).toBeLessThan(0.002);

    expect(CSP_THEME_PRESETS.ver2_orange.hasCenterline).toBe(true);
    expect(CSP_THEME_PRESETS.ver2_orange.centerColor[0]).toBeGreaterThan(0.8);
    expect(CSP_THEME_PRESETS.ver1_blue.gridColor[2]).toBeGreaterThan(0.7);
    expect(CSP_THEME_PRESETS.none.gridAlpha).toBe(0);
    expect(ARCHETYPE_MODEL_URLS.female_anime).toBe('/models/michelle_female.glb');
    expect(ARCHETYPE_MODEL_URLS.male).toBe('/models/xbot_male.glb');
    expect(ARCHETYPE_MODEL_URLS.loomis_head).toBe('/models/lee_perry_head.glb');
  });
});
