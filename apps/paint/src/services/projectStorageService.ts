import type { PaintProjectMeta } from '../types/paintTypes';
import type { PaintLayer } from '../types/layerTypes';

export interface StoredPaintProject {
  meta: PaintProjectMeta;
  layers: PaintLayer[];
  layerSnapshots?: Record<string, string>;
  updatedAt: number;
}

const DB_NAME = 'StudioPaintDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

function cloneProject(doc: StoredPaintProject): StoredPaintProject {
  return {
    meta: { ...doc.meta },
    layers: doc.layers.map((layer) => ({ ...layer })),
    layerSnapshots: doc.layerSnapshots ? { ...doc.layerSnapshots } : undefined,
    updatedAt: doc.updatedAt,
  };
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openPaintDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'meta.id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open StudioPaintDB'));
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openPaintDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB transaction failed'));
        tx.oncomplete = () => db.close();
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('IndexedDB transaction aborted'));
        };
      })
  );
}

/**
 * Offline project persistence backed by browser IndexedDB (`StudioPaintDB`)
 * with automatic deterministic in-memory Map fallback for Node/Vitest.
 */
export class PaintProjectStorage {
  private readonly memoryStore = new Map<string, StoredPaintProject>();
  private readonly useIndexedDb: boolean;

  constructor(forceMemoryFallback = false) {
    this.useIndexedDb = !forceMemoryFallback && hasIndexedDb();
  }

  async saveProject(doc: StoredPaintProject): Promise<void> {
    if (!doc.meta?.id) {
      throw new Error('Cannot save project without meta.id');
    }
    const normalized: StoredPaintProject = cloneProject({
      ...doc,
      updatedAt: doc.updatedAt || Date.now(),
      meta: {
        ...doc.meta,
        updatedAt: doc.updatedAt || doc.meta.updatedAt || Date.now(),
      },
    });

    if (!this.useIndexedDb) {
      this.memoryStore.set(normalized.meta.id, normalized);
      return;
    }

    await runTransaction('readwrite', (store) => store.put(normalized));
  }

  async loadProject(id: string): Promise<StoredPaintProject | null> {
    if (!id) return null;

    if (!this.useIndexedDb) {
      const found = this.memoryStore.get(id);
      return found ? cloneProject(found) : null;
    }

    const result = await runTransaction<StoredPaintProject | undefined>('readonly', (store) =>
      store.get(id)
    );
    return result ? cloneProject(result) : null;
  }

  async listProjects(): Promise<PaintProjectMeta[]> {
    let docs: StoredPaintProject[];

    if (!this.useIndexedDb) {
      docs = Array.from(this.memoryStore.values());
    } else {
      docs = await runTransaction<StoredPaintProject[]>('readonly', (store) => store.getAll());
    }

    return docs
      .map((doc) => ({ ...doc.meta, updatedAt: doc.updatedAt ?? doc.meta.updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async deleteProject(id: string): Promise<boolean> {
    if (!id) return false;

    if (!this.useIndexedDb) {
      return this.memoryStore.delete(id);
    }

    const existing = await this.loadProject(id);
    if (!existing) return false;
    await runTransaction('readwrite', (store) => store.delete(id));
    return true;
  }
}

export function serializeProjectJson(doc: StoredPaintProject): string {
  return JSON.stringify(cloneProject(doc), null, 2);
}

export function parseProjectJson(json: string): StoredPaintProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid project JSON payload');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Project JSON must be an object');
  }

  const candidate = parsed as Partial<StoredPaintProject>;
  const meta = candidate.meta;
  if (
    !meta ||
    typeof meta.id !== 'string' ||
    !meta.id.trim() ||
    typeof meta.title !== 'string' ||
    typeof meta.width !== 'number' ||
    meta.width <= 0 ||
    typeof meta.height !== 'number' ||
    meta.height <= 0
  ) {
    throw new Error('Project JSON has invalid or incomplete metadata');
  }

  if (!Array.isArray(candidate.layers)) {
    throw new Error('Project JSON must contain a layers array');
  }

  const updatedAt =
    typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt)
      ? candidate.updatedAt
      : meta.updatedAt || Date.now();

  return cloneProject({
    meta: {
      id: meta.id,
      title: meta.title,
      width: Math.round(meta.width),
      height: Math.round(meta.height),
      dpi: typeof meta.dpi === 'number' && meta.dpi > 0 ? meta.dpi : 300,
      updatedAt,
      thumbnailDataUrl: meta.thumbnailDataUrl,
    },
    layers: candidate.layers,
    layerSnapshots: candidate.layerSnapshots,
    updatedAt,
  });
}
