import { describe, expect, it } from 'vitest';
import { LayerStack } from '../src/services/layerStackService';
import {
  MOTION_BRIDGE_STORAGE_KEY,
  buildMotionProjectFromPaint,
  dispatchSendToMotion,
} from '../src/services/motionBridgeService';
import {
  PaintProjectStorage,
  parseProjectJson,
  serializeProjectJson,
  type StoredPaintProject,
} from '../src/services/projectStorageService';
import {
  importPaintBridgePackage,
  readPendingPaintBridge,
} from '../../motion/src/services/paintLayerImporter';
import type { PaintProjectMeta } from '../src/types/paintTypes';
import type { PaintLayer } from '../src/types/layerTypes';

const BASE_META: PaintProjectMeta = {
  id: 'proj-matepad-01',
  title: 'Cyberpunk Mecha Sheet',
  width: 2800,
  height: 1840,
  dpi: 300,
  updatedAt: 1700000000000,
};

describe('Plan 8: Paint-to-Motion Bridge E2E', () => {
  it('converts Paint LayerStack (multiply, clipToBelow, opacity 0.65, folder) and imports into Alight Motion', () => {
    const stack = new LayerStack(BASE_META.width, BASE_META.height);
    const folder = stack.addLayer({ id: 'grp-char', name: 'Character Group', kind: 'folder' });
    const base = stack.addLayer({
      id: 'layer-base',
      name: 'Base Color',
      kind: 'raster',
      parentId: folder.id,
      opacity: 1,
      blendMode: 'normal',
    });
    stack.addLayer({
      id: 'layer-shadow',
      name: 'Multiply Shadow',
      kind: 'raster',
      parentId: folder.id,
      opacity: 0.65,
      blendMode: 'multiply',
      clipToBelow: true,
    });
    stack.addLayer({
      id: 'layer-hidden',
      name: 'Hidden Sketch',
      kind: 'raster',
      visible: false,
    });

    const pkg = buildMotionProjectFromPaint(
      BASE_META,
      stack.getLayers(),
      { [base.id]: 'data:image/png;base64,AAA=' },
      240,
      60
    );

    expect(pkg.version).toBe(1);
    expect(pkg.layerCount).toBe(3);

    const imported = importPaintBridgePackage(JSON.stringify(pkg));
    expect(imported.warnings).toHaveLength(0);
    expect(imported.importedLayerCount).toBe(3);
    expect(imported.project.width).toBe(2800);
    expect(imported.project.height).toBe(1840);
    expect(imported.project.fps).toBe(60);
    expect(imported.project.totalFrames).toBe(240);

    const [motionGroup, motionBase, motionShadow] = imported.project.layers;
    expect(motionGroup.type).toBe('group');
    expect(motionBase.type).toBe('image');
    expect(motionBase.parentId).toBe('grp-char');
    expect(motionBase.transform.pivot.value).toEqual({ x: 1400, y: 920 });

    expect(motionShadow.blendMode).toBe('multiply');
    expect(motionShadow.opacity.value).toBeCloseTo(0.65, 5);
    expect(motionShadow.transform.opacity.value).toBeCloseTo(0.65, 5);
    expect(motionShadow.matte).toEqual({ type: 'alpha', matteLayerId: 'layer-base' });
  });

  it('dispatches handoff via localStorage and reads back via readPendingPaintBridge', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    };
    Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });

    const pkg = buildMotionProjectFromPaint(BASE_META, [
      {
        id: 'ink', name: 'Lineart', kind: 'vector', parentId: null, visible: true,
        opacity: 0.9, blendMode: 'normal', alphaLock: false, clipToBelow: false, isReference: true,
      },
    ]);

    const dispatch = dispatchSendToMotion(pkg);
    expect(dispatch.ok).toBe(true);
    expect(dispatch.storageKey).toBe(MOTION_BRIDGE_STORAGE_KEY);
    expect(dispatch.jsonBytes).toBeGreaterThan(100);

    const restored = readPendingPaintBridge();
    expect(restored).not.toBeNull();
    expect(restored?.importedLayerCount).toBe(1);
    expect(restored?.project.layers[0].name).toBe('Lineart');
  });
});

describe('Plan 8: Offline PaintProjectStorage & JSON Round-Trip', () => {
  it('saves, loads, lists, deletes projects and round-trips JSON cleanly', async () => {
    const storage = new PaintProjectStorage();
    const layers: PaintLayer[] = [
      {
        id: 'l-1',
        name: 'Background',
        kind: 'raster',
        parentId: null,
        visible: true,
        opacity: 1,
        blendMode: 'normal',
        alphaLock: false,
        clipToBelow: false,
        isReference: false,
      },
    ];

    const docA: StoredPaintProject = {
      meta: { ...BASE_META, id: 'p-a', title: 'Alpha', updatedAt: 1000 },
      layers,
      layerSnapshots: { 'l-1': 'data:image/png;base64,BBBB' },
      updatedAt: 1000,
    };
    const docB: StoredPaintProject = {
      meta: { ...BASE_META, id: 'p-b', title: 'Beta', updatedAt: 2000 },
      layers,
      updatedAt: 2000,
    };

    await storage.saveProject(docA);
    await storage.saveProject(docB);

    const listed = await storage.listProjects();
    expect(listed.map((p) => p.id)).toEqual(['p-b', 'p-a']);

    const loaded = await storage.loadProject('p-a');
    expect(loaded?.meta.title).toBe('Alpha');
    expect(loaded?.layerSnapshots?.['l-1']).toBe('data:image/png;base64,BBBB');

    const json = serializeProjectJson(docA);
    const parsed = parseProjectJson(json);
    expect(parsed.meta.id).toBe('p-a');
    expect(parsed.layers).toHaveLength(1);
    expect(parsed.layerSnapshots?.['l-1']).toBe('data:image/png;base64,BBBB');

    expect(await storage.deleteProject('p-a')).toBe(true);
    expect(await storage.deleteProject('p-a')).toBe(false);
    expect(await storage.loadProject('p-a')).toBeNull();
  });
});

describe('Plan 8: break-ui Stress Edge Cases', () => {
  it('truncates 300-character layer names, handles 100 layers, and creates fallback for empty layers', () => {
    const longName = 'A'.repeat(300);
    const stressLayers: PaintLayer[] = Array.from({ length: 100 }, (_, i) => ({
      id: `stress-${i}`,
      name: i === 0 ? longName : `Stress Layer ${i}`,
      kind: 'raster',
      parentId: null,
      visible: true,
      opacity: 0.8,
      blendMode: i % 2 === 0 ? 'normal' : 'screen',
      alphaLock: false,
      clipToBelow: false,
      isReference: false,
    }));

    const pkg100 = buildMotionProjectFromPaint(BASE_META, stressLayers);
    expect(pkg100.layerCount).toBe(100);
    expect(pkg100.project.layers[0].name.length).toBeLessThanOrEqual(64);
    expect(pkg100.project.layers[0].name.endsWith('...')).toBe(true);

    const imported100 = importPaintBridgePackage(pkg100);
    expect(imported100.importedLayerCount).toBe(100);

    const emptyPkg = buildMotionProjectFromPaint(BASE_META, []);
    expect(emptyPkg.layerCount).toBe(1);
    expect(emptyPkg.project.layers[0].id).toBe('paint-fallback-canvas');

    const importedEmpty = importPaintBridgePackage(emptyPkg);
    expect(importedEmpty.importedLayerCount).toBe(1);
    expect(importedEmpty.project.layers[0].name).toBe('Canvas');
  });
});
