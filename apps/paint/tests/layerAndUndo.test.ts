import { blendPixelRgba } from '@studio/core';
import { describe, expect, it } from 'vitest';
import { LayerStack } from '../src/services/layerStackService';
import { TILE_SIZE, TileUndoHistory } from '../src/services/undoHistoryService';

function setPixel(
  buf: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number]
): void {
  const off = (y * width + x) * 4;
  buf[off] = rgba[0];
  buf[off + 1] = rgba[1];
  buf[off + 2] = rgba[2];
  buf[off + 3] = rgba[3];
}

describe('LayerStack', () => {
  it('supports CRUD operations, top-first ordering, and deep buffer duplication', () => {
    const stack = new LayerStack(4, 4);
    const l1 = stack.addLayer({ name: 'Sketch' });
    const l2 = stack.addLayer({ name: 'Ink' });

    expect(stack.getLayers().map((l) => l.name)).toEqual(['Sketch', 'Ink']);
    expect(stack.getLayersTopFirst().map((l) => l.name)).toEqual(['Ink', 'Sketch']);
    expect(stack.getActiveLayerId()).toBe(l2.id);

    stack.renameLayer(l1.id, 'Rough Sketch');
    expect(stack.getLayers()[0].name).toBe('Rough Sketch');

    stack.moveLayer(l1.id, 1);
    expect(stack.getLayers().map((l) => l.id)).toEqual([l2.id, l1.id]);

    setPixel(stack.getBuffer(l1.id)!, 4, 1, 1, [10, 20, 30, 255]);
    const dup = stack.duplicateLayer(l1.id)!;
    expect(dup.name).toBe('Rough Sketch Copy');
    expect(Array.from(stack.getBuffer(dup.id)!.subarray(20, 24))).toEqual([10, 20, 30, 255]);

    // Mutating duplicate buffer does not mutate original
    setPixel(stack.getBuffer(dup.id)!, 4, 1, 1, [200, 0, 0, 255]);
    expect(Array.from(stack.getBuffer(l1.id)!.subarray(20, 24))).toEqual([10, 20, 30, 255]);

    stack.setActiveLayer(l2.id);
    expect(stack.getActiveLayerId()).toBe(l2.id);

    expect(stack.removeLayer(l2.id)).toBe(true);
    expect(stack.getLayers().map((l) => l.id)).toEqual([l1.id, dup.id]);
  });

  it('masks clipped layers against the base layer below and applies multiply blend mode', () => {
    const stack = new LayerStack(2, 2);
    const base = stack.addLayer({ name: 'Base' });
    const clipped = stack.addLayer({
      name: 'Shadow',
      clipToBelow: true,
      blendMode: 'multiply',
    });

    const baseBuf = stack.getBuffer(base.id)!;
    setPixel(baseBuf, 2, 0, 0, [200, 100, 50, 255]);
    // (1, 0) remains transparent [0, 0, 0, 0]

    const clipBuf = stack.getBuffer(clipped.id)!;
    setPixel(clipBuf, 2, 0, 0, [128, 255, 128, 255]);
    setPixel(clipBuf, 2, 1, 0, [255, 0, 0, 255]);

    const composited = stack.compositeRgba();
    const expectedPixel0 = blendPixelRgba(
      [200, 100, 50, 255],
      [128, 255, 128, 255],
      'multiply',
      1
    );

    expect(Array.from(composited.subarray(0, 4))).toEqual(expectedPixel0);
    // (1, 0) was outside base alpha, so clipping mask hides it
    expect(Array.from(composited.subarray(4, 8))).toEqual([0, 0, 0, 0]);
  });

  it('computes getReferenceAlpha() union across visible reference layers only', () => {
    const stack = new LayerStack(2, 2);
    const refA = stack.addLayer({ name: 'Ref A', isReference: true, visible: true });
    const refB = stack.addLayer({ name: 'Ref B', isReference: true, visible: true });
    const hiddenRef = stack.addLayer({ name: 'Hidden Ref', isReference: true, visible: false });
    const nonRef = stack.addLayer({ name: 'Color', isReference: false, visible: true });

    setPixel(stack.getBuffer(refA.id)!, 2, 0, 0, [0, 0, 0, 120]);
    setPixel(stack.getBuffer(refB.id)!, 2, 0, 0, [0, 0, 0, 210]);
    setPixel(stack.getBuffer(refB.id)!, 2, 1, 0, [0, 0, 0, 180]);
    setPixel(stack.getBuffer(hiddenRef.id)!, 2, 0, 1, [0, 0, 0, 255]);
    setPixel(stack.getBuffer(nonRef.id)!, 2, 1, 1, [0, 0, 0, 255]);

    expect(Array.from(stack.getReferenceAlpha())).toEqual([210, 180, 0, 0]);
  });
});

describe('TileUndoHistory', () => {
  it('stores only changed 64x64 tiles and restores exact bytes on undo/redo', () => {
    const w = 128;
    const h = 128;
    const history = new TileUndoHistory();
    const before = new Uint8ClampedArray(w * h * 4);
    const after = new Uint8ClampedArray(before);

    // No change -> skipped
    history.record(before, after, w, h, 'l1');
    expect(history.canUndo()).toBe(false);
    expect(history.getUsedBytes()).toBe(0);

    // Modify only top-left 64x64 tile
    setPixel(after, w, 5, 5, [255, 120, 40, 255]);
    history.record(before, after, w, h, 'l1');

    const singleTileBytes = TILE_SIZE * TILE_SIZE * 4 * 2;
    expect(history.getUndoCount()).toBe(1);
    expect(history.getUsedBytes()).toBe(singleTileBytes);

    const working = new Uint8ClampedArray(after);
    const undoRes = history.undo(working, w);
    expect(undoRes).toEqual({ layerId: 'l1', tilesRestored: 1 });
    expect(working).toEqual(before);
    expect(history.canRedo()).toBe(true);

    const redoRes = history.redo(working, w);
    expect(redoRes).toEqual({ layerId: 'l1', tilesRestored: 1 });
    expect(working).toEqual(after);
  });

  it('evicts oldest undo entries when byte budget is exceeded', () => {
    const w = 64;
    const h = 64;
    const oneEntryBytes = 64 * 64 * 4 * 2;
    const history = new TileUndoHistory(oneEntryBytes * 2);

    const s0 = new Uint8ClampedArray(w * h * 4);
    const s1 = new Uint8ClampedArray(s0);
    setPixel(s1, w, 0, 0, [10, 0, 0, 255]);
    const s2 = new Uint8ClampedArray(s1);
    setPixel(s2, w, 1, 0, [20, 0, 0, 255]);
    const s3 = new Uint8ClampedArray(s2);
    setPixel(s3, w, 2, 0, [30, 0, 0, 255]);

    history.record(s0, s1, w, h, 'l1');
    history.record(s1, s2, w, h, 'l1');
    history.record(s2, s3, w, h, 'l1');

    expect(history.getUndoCount()).toBe(2);
    expect(history.getUsedBytes()).toBe(oneEntryBytes * 2);

    const working = new Uint8ClampedArray(s3);
    expect(history.undo(working, w)?.tilesRestored).toBe(1);
    expect(history.undo(working, w)?.tilesRestored).toBe(1);
    // Oldest entry (s0 -> s1) was evicted, so working stops at s1
    expect(working).toEqual(s1);
    expect(history.undo(working, w)).toBeNull();
  });
});
