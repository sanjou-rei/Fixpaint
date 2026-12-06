import { hexToHsv, hsvToHex } from '../../data/gopaint/colorMath';
import type { HsvColor, LayerItem, LeftTool } from '../../types/gopaint/studio';
import type { StudioEngineAdapter } from '../../types/gopaint/studioAdapter';
import type { useStudioState } from './useStudioState';

type StudioState = ReturnType<typeof useStudioState>;

export function useEngineAdapter(s: StudioState, adapter?: StudioEngineAdapter) {
  const layers = adapter?.externalLayers ?? s.layers;
  const activeLayerId = adapter?.externalActiveLayerId ?? s.activeLayerId;

  const handleSelectLayer = (id: string) => {
    adapter?.onSelectLayer?.(id);
    if (!adapter?.externalActiveLayerId) s.setActiveLayerId(id);
  };

  const handleAddLayer = () => {
    adapter?.onAddLayer?.();
    if (!adapter?.externalLayers) s.addLayer();
  };

  const handleDuplicateLayer = (id: string) => {
    adapter?.onDuplicateLayer?.(id);
    if (!adapter?.externalLayers) s.duplicateLayer(id);
  };

  const handleDeleteLayer = (id: string) => {
    adapter?.onDeleteLayer?.(id);
    if (!adapter?.externalLayers) s.deleteLayer(id);
  };

  const handleClearLayer = (id: string) => {
    adapter?.onClearLayer?.(id);
    if (!adapter?.externalLayers) s.clearLayer(id);
  };

  const handleMergeLayerDown = (id: string) => {
    adapter?.onMergeLayerDown?.(id);
    if (!adapter?.externalLayers) s.mergeLayerDown(id);
  };

  const handleUpdateLayer = (id: string, patch: Partial<LayerItem>) => {
    const target = layers.find((l) => l.id === id);
    if (target?.isBackground) {
      if (patch.visible !== undefined) adapter?.onToggleBackground?.(patch.visible);
      if (patch.tint !== undefined) adapter?.onChangeBackgroundHex?.(patch.tint);
    }
    adapter?.onUpdateLayer?.(id, patch);
    if (!adapter?.externalLayers) s.updateLayer(id, patch);
  };

  const handleSelectTool = (tool: LeftTool) => {
    if (tool === s.activeTool && tool === 'brush') {
      s.setActivePopover(null);
      if (adapter?.onToggleBrushLibrary) adapter.onToggleBrushLibrary();
      else adapter?.onOpenBrushEditor?.();
    } else if (tool !== 'brush') {
      adapter?.onCloseBrushLibrary?.();
    }
    s.setActiveTool(tool);
    adapter?.onToolChange?.(tool);
  };

  const handleCloseBrushLibrary = () => {
    adapter?.onCloseBrushLibrary?.();
  };

  const handleBrushSizeChange = (size: number) => {
    s.setBrushSize(size);
    adapter?.onBrushSizeChange?.(size);
  };

  const handleBrushOpacityChange = (opacity: number) => {
    s.setBrushOpacity(opacity);
    adapter?.onBrushOpacityChange?.(opacity);
  };

  const handleChangeHsv = (nextHsv: HsvColor) => {
    s.setHsv(nextHsv);
    adapter?.onColorChange?.(hsvToHex(nextHsv), nextHsv);
  };

  const handleSwapPrevious = () => {
    const nextHex = s.previousColorHex;
    s.swapPreviousColor();
    adapter?.onColorChange?.(nextHex, hexToHsv(nextHex));
  };

  const handleUndo = () => {
    if (adapter?.onUndo) adapter.onUndo();
    else s.triggerUndoToast('Urungkan');
  };

  const handleRedo = () => {
    if (adapter?.onRedo) adapter.onRedo();
    else s.triggerUndoToast('Ulangi');
  };

  const handleResetWorkspace = () => {
    s.resetWorkspace();
    adapter?.onBackToGallery?.();
  };

  return {
    layers,
    activeLayerId,
    canvasSlot: adapter?.canvasSlot,
    onOpen3DStudio: adapter?.onOpen3DStudio,
    onOpenExportModal: adapter?.onOpenExportModal,
    handleSelectLayer,
    handleAddLayer,
    handleDuplicateLayer,
    handleDeleteLayer,
    handleClearLayer,
    handleMergeLayerDown,
    handleUpdateLayer,
    handleSelectTool,
    handleCloseBrushLibrary,
    handleBrushSizeChange,
    handleBrushOpacityChange,
    handleChangeHsv,
    handleSwapPrevious,
    handleUndo,
    handleRedo,
    handleResetWorkspace,
  };
}
