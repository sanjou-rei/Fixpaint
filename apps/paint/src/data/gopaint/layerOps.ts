import { LayerItem } from '../../types/gopaint/studio';

export function duplicateLayerInList(
  layers: LayerItem[],
  id: string,
  nextId: string
): { layers: LayerItem[]; createdId: string | null } {
  const index = layers.findIndex((l) => l.id === id);
  if (index === -1 || layers[index].isBackground) {
    return { layers, createdId: null };
  }
  const source = layers[index];
  const copy: LayerItem = {
    ...source,
    id: nextId,
    name: `${source.name} salinan`,
    locked: false,
  };
  const next = [...layers];
  next.splice(index, 0, copy);
  return { layers: next, createdId: copy.id };
}

export function deleteLayerFromList(
  layers: LayerItem[],
  id: string,
  currentActiveId: string
): { layers: LayerItem[]; activeId: string; deleted: boolean } {
  const target = layers.find((l) => l.id === id);
  const nonBgCount = layers.filter((l) => !l.isBackground).length;
  if (!target || target.isBackground || target.locked || nonBgCount <= 1) {
    return { layers, activeId: currentActiveId, deleted: false };
  }
  const next = layers.filter((l) => l.id !== id);
  const activeId = currentActiveId === id ? next[0].id : currentActiveId;
  return { layers: next, activeId, deleted: true };
}

export function mergeLayerDownInList(
  layers: LayerItem[],
  id: string
): { layers: LayerItem[]; activeId: string | null; merged: boolean } {
  const idx = layers.findIndex((l) => l.id === id);
  if (idx === -1 || idx >= layers.length - 1) {
    return { layers, activeId: null, merged: false };
  }
  const current = layers[idx];
  const below = layers[idx + 1];
  if (current.isBackground || below.isBackground || current.locked || below.locked) {
    return { layers, activeId: null, merged: false };
  }
  const next = layers.filter((l) => l.id !== id);
  return { layers: next, activeId: below.id, merged: true };
}

export function batchDeleteLayersInList(
  layers: LayerItem[],
  ids: Set<string>,
  currentActiveId: string
): { layers: LayerItem[]; activeId: string; count: number } {
  const removable = layers.filter((l) => !l.isBackground && !l.locked && ids.has(l.id));
  const nonBgTotal = layers.filter((l) => !l.isBackground).length;
  const maxRemovable = Math.max(0, nonBgTotal - 1);
  const toRemoveIds = new Set(removable.slice(0, maxRemovable).map((l) => l.id));
  if (toRemoveIds.size === 0) {
    return { layers, activeId: currentActiveId, count: 0 };
  }
  const next = layers.filter((l) => !toRemoveIds.has(l.id));
  const activeId = toRemoveIds.has(currentActiveId) ? next[0].id : currentActiveId;
  return { layers: next, activeId, count: toRemoveIds.size };
}

export function batchMergeLayersInList(
  layers: LayerItem[],
  ids: Set<string>
): { layers: LayerItem[]; activeId: string | null; merged: boolean } {
  const selected = layers.filter((l) => !l.isBackground && !l.locked && ids.has(l.id));
  if (selected.length < 2) {
    return { layers, activeId: null, merged: false };
  }
  const keep = selected[selected.length - 1];
  const dropIds = new Set(selected.slice(0, -1).map((l) => l.id));
  const next = layers.filter((l) => !dropIds.has(l.id));
  return { layers: next, activeId: keep.id, merged: true };
}

export function batchGroupLayersInList(
  layers: LayerItem[],
  ids: Set<string>,
  groupName: string
): LayerItem[] {
  return layers.map((l) =>
    !l.isBackground && ids.has(l.id) ? { ...l, groupLabel: groupName } : l
  );
}
