export const TILE_SIZE = 64;

export interface TileDelta {
  tileX: number;
  tileY: number;
  tileW: number;
  tileH: number;
  before: Uint8ClampedArray;
  after: Uint8ClampedArray;
}

interface UndoEntry {
  layerId: string;
  tiles: TileDelta[];
  bytes: number;
}

export interface UndoRestoreResult {
  layerId: string;
  tilesRestored: number;
}

function copyTileRect(
  source: Uint8ClampedArray,
  canvasWidth: number,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number
): Uint8ClampedArray {
  const tile = new Uint8ClampedArray(tileW * tileH * 4);
  const rowBytes = tileW * 4;
  for (let row = 0; row < tileH; row++) {
    const srcStart = ((tileY + row) * canvasWidth + tileX) * 4;
    tile.set(source.subarray(srcStart, srcStart + rowBytes), row * rowBytes);
  }
  return tile;
}

function tileHasChanges(
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
  canvasWidth: number,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number
): boolean {
  const rowBytes = tileW * 4;
  for (let row = 0; row < tileH; row++) {
    const start = ((tileY + row) * canvasWidth + tileX) * 4;
    for (let i = 0; i < rowBytes; i++) {
      if (before[start + i] !== after[start + i]) {
        return true;
      }
    }
  }
  return false;
}

function applyTiles(
  target: Uint8ClampedArray,
  canvasWidth: number,
  tiles: TileDelta[],
  useAfter: boolean
): void {
  for (const tile of tiles) {
    const patch = useAfter ? tile.after : tile.before;
    const rowBytes = tile.tileW * 4;
    for (let row = 0; row < tile.tileH; row++) {
      const dstStart = ((tile.tileY + row) * canvasWidth + tile.tileX) * 4;
      const srcStart = row * rowBytes;
      target.set(patch.subarray(srcStart, srcStart + rowBytes), dstStart);
    }
  }
}

/**
 * 64x64 tile-delta undo/redo history with a configurable byte budget.
 * Only modified tiles are retained, evicting oldest entries when the budget is exceeded.
 */
export class TileUndoHistory {
  readonly maxBytes: number;
  private undoStack: UndoEntry[] = [];
  private redoStack: UndoEntry[] = [];
  private usedBytes = 0;

  constructor(maxBytes: number = 64 * 1024 * 1024) {
    this.maxBytes = Math.max(0, maxBytes);
  }

  record(
    before: Uint8ClampedArray,
    after: Uint8ClampedArray,
    width: number,
    height: number,
    layerId: string
  ): void {
    const tiles: TileDelta[] = [];
    let entryBytes = 0;

    for (let tileY = 0; tileY < height; tileY += TILE_SIZE) {
      const tileH = Math.min(TILE_SIZE, height - tileY);
      for (let tileX = 0; tileX < width; tileX += TILE_SIZE) {
        const tileW = Math.min(TILE_SIZE, width - tileX);
        if (!tileHasChanges(before, after, width, tileX, tileY, tileW, tileH)) {
          continue;
        }
        const tileBefore = copyTileRect(before, width, tileX, tileY, tileW, tileH);
        const tileAfter = copyTileRect(after, width, tileX, tileY, tileW, tileH);
        entryBytes += tileBefore.byteLength + tileAfter.byteLength;
        tiles.push({ tileX, tileY, tileW, tileH, before: tileBefore, after: tileAfter });
      }
    }

    if (tiles.length === 0) return;

    this.dropRedoStack();
    this.undoStack.push({ layerId, tiles, bytes: entryBytes });
    this.usedBytes += entryBytes;
    this.evictOldest();
  }

  undo(target: Uint8ClampedArray, width: number): UndoRestoreResult | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;

    applyTiles(target, width, entry.tiles, false);
    this.redoStack.push(entry);
    return { layerId: entry.layerId, tilesRestored: entry.tiles.length };
  }

  redo(target: Uint8ClampedArray, width: number): UndoRestoreResult | null {
    const entry = this.redoStack.pop();
    if (!entry) return null;

    applyTiles(target, width, entry.tiles, true);
    this.undoStack.push(entry);
    return { layerId: entry.layerId, tilesRestored: entry.tiles.length };
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  getUndoCount(): number {
    return this.undoStack.length;
  }

  getRedoCount(): number {
    return this.redoStack.length;
  }

  getUsedBytes(): number {
    return this.usedBytes;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.usedBytes = 0;
  }

  private dropRedoStack(): void {
    for (const entry of this.redoStack) {
      this.usedBytes -= entry.bytes;
    }
    this.redoStack = [];
  }

  private evictOldest(): void {
    while (this.usedBytes > this.maxBytes && this.undoStack.length > 0) {
      const oldest = this.undoStack.shift()!;
      this.usedBytes -= oldest.bytes;
    }
  }
}
