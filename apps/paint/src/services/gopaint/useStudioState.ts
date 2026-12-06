import { useState } from 'react';
import {
  ActivePopover,
  AdjustmentId,
  AdjustmentValues,
  BottomDockState,
  ColorTab,
  HsvColor,
  LayerItem,
  LeftTool,
  MenuTab,
  SelectionTab,
  TransformTab,
} from '../../types/gopaint/studio';
import { INITIAL_RECENT_COLORS, hexToHsv, hsvToHex } from '../../data/gopaint/colorMath';
import {
  batchDeleteLayersInList,
  batchGroupLayersInList,
  batchMergeLayersInList,
  deleteLayerFromList,
  duplicateLayerInList,
  mergeLayerDownInList,
} from '../../data/gopaint/layerOps';
import { DEFAULT_ADJUSTMENTS, INITIAL_LAYERS } from '../../data/gopaint/studioPresets';

export function useStudioState() {
  const [activePopover, setActivePopover] = useState<ActivePopover>('color');
  const [bottomDock, setBottomDock] = useState<BottomDockState>(null);
  const [menuTab, setMenuTab] = useState<MenuTab>('menu');
  const [colorTab, setColorTab] = useState<ColorTab>('palet');

  const [showReference, setShowReference] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [referenceGradient, setReferenceGradient] = useState<string | null>(null);

  const [activeTool, setActiveTool] = useState<LeftTool>('brush');
  const [brushSize, setBrushSize] = useState(48);
  const [brushOpacity, setBrushOpacity] = useState(62);

  const [hsv, setHsv] = useState<HsvColor>({ h: 207, s: 61, v: 58 });
  const [previousColorHex, setPreviousColorHex] = useState('#4A4346');
  const [recentColors, setRecentColors] = useState<string[]>([...INITIAL_RECENT_COLORS]);

  const [showGuides, setShowGuides] = useState(false);
  const [animationAssist, setAnimationAssist] = useState(false);
  const [timelapseEnabled, setTimelapseEnabled] = useState(true);
  const [canvasRotation, setCanvasRotation] = useState(0);
  const [canvasFlipX, setCanvasFlipX] = useState(1);
  const [canvasFlipY, setCanvasFlipY] = useState(1);
  const [canvasScale, setCanvasScale] = useState(100);

  const [transformTab, setTransformTab] = useState<TransformTab>('bebas');
  const [selectionTab, setSelectionTab] = useState<SelectionTab>('tongkat');
  const [transformRotation, setTransformRotation] = useState(0);
  const [transformFlipX, setTransformFlipX] = useState(1);

  const [layers, setLayers] = useState<LayerItem[]>([...INITIAL_LAYERS]);
  const [activeLayerId, setActiveLayerId] = useState('layer-5');
  const [expandedLayerId, setExpandedLayerId] = useState<string | null>(null);
  const [nextLayerNum, setNextLayerNum] = useState(6);
  const [nextGroupNum, setNextGroupNum] = useState(1);
  const [copiedLayer, setCopiedLayer] = useState<LayerItem | null>(null);

  const [adjustments, setAdjustments] = useState<AdjustmentValues>(DEFAULT_ADJUSTMENTS);
  const [undoToast, setUndoToast] = useState<string | null>(null);

  const activeColorHex = hsvToHex(hsv);

  const triggerUndoToast = (label: string) => {
    setUndoToast(label);
    window.setTimeout(() => {
      setUndoToast((curr) => (curr === label ? null : curr));
    }, 950);
  };

  const togglePopover = (popover: Exclude<ActivePopover, null>) => {
    setActivePopover((curr) => (curr === popover ? null : popover));
  };

  const toggleBottomMode = (kind: 'transform' | 'selection') => {
    setBottomDock((curr) => (curr?.kind === kind ? null : { kind }));
  };

  const openAdjustment = (id: AdjustmentId) => {
    setActivePopover(null);
    setBottomDock({ kind: 'adjustment', id });
  };

  const commitColor = (hex: string) => {
    const normalized = hex.toUpperCase();
    setRecentColors((prev) => {
      if (prev[0] === normalized) return prev;
      setPreviousColorHex(prev[0] ?? '#4A4346');
      return [normalized, ...prev.filter((c) => c !== normalized)].slice(0, 10);
    });
  };

  const swapPreviousColor = () => {
    const curr = activeColorHex;
    setHsv(hexToHsv(previousColorHex));
    setPreviousColorHex(curr);
  };

  const addLayer = () => {
    const id = `layer-${nextLayerNum}`;
    const newLayer: LayerItem = {
      id,
      name: `Lapisan ${nextLayerNum}`,
      visible: true,
      opacity: 100,
      blendMode: 'Normal',
      tint: activeColorHex,
    };
    setLayers((prev) => [newLayer, ...prev]);
    setActiveLayerId(id);
    setNextLayerNum((n) => n + 1);
  };

  const updateLayer = (id: string, patch: Partial<LayerItem>) => {
    setLayers((prev) => prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)));
  };

  const duplicateLayer = (id: string) => {
    const nextId = `layer-${nextLayerNum}`;
    const res = duplicateLayerInList(layers, id, nextId);
    if (!res.createdId) return;
    setLayers(res.layers);
    setActiveLayerId(res.createdId);
    setNextLayerNum((n) => n + 1);
    triggerUndoToast('Lapisan diduplikasi');
  };

  const deleteLayer = (id: string) => {
    const res = deleteLayerFromList(layers, id, activeLayerId);
    if (!res.deleted) return;
    setLayers(res.layers);
    setActiveLayerId(res.activeId);
    if (expandedLayerId === id) setExpandedLayerId(null);
    triggerUndoToast('Lapisan dihapus');
  };

  const copyLayer = (id: string) => {
    const found = layers.find((l) => l.id === id);
    if (!found || found.isBackground) return;
    setCopiedLayer({ ...found });
    triggerUndoToast('Lapisan disalin');
  };

  const pasteLayer = (targetId: string) => {
    if (!copiedLayer) return;
    const nextId = `layer-${nextLayerNum}`;
    const idx = layers.findIndex((l) => l.id === targetId);
    const pasted: LayerItem = {
      ...copiedLayer,
      id: nextId,
      name: `${copiedLayer.name} tempel`,
      locked: false,
      isReference: false,
    };
    const next = [...layers];
    next.splice(idx >= 0 ? idx : 0, 0, pasted);
    setLayers(next);
    setActiveLayerId(nextId);
    setNextLayerNum((n) => n + 1);
    triggerUndoToast('Lapisan ditempel');
  };

  const clearLayer = (id: string) => {
    updateLayer(id, { tint: '#2E2E32' });
    triggerUndoToast('Lapisan dibersihkan');
  };

  const mergeLayerDown = (id: string) => {
    const res = mergeLayerDownInList(layers, id);
    if (!res.merged || !res.activeId) return;
    setLayers(res.layers);
    setActiveLayerId(res.activeId);
    if (expandedLayerId === id) setExpandedLayerId(null);
    triggerUndoToast('Digabungkan ke bawah');
  };

  const batchDeleteLayers = (ids: Set<string>) => {
    const res = batchDeleteLayersInList(layers, ids, activeLayerId);
    if (res.count === 0) return;
    setLayers(res.layers);
    setActiveLayerId(res.activeId);
    triggerUndoToast(`${res.count} lapisan dihapus`);
  };

  const batchMergeLayers = (ids: Set<string>) => {
    const res = batchMergeLayersInList(layers, ids);
    if (!res.merged || !res.activeId) return;
    setLayers(res.layers);
    setActiveLayerId(res.activeId);
    triggerUndoToast('Lapisan digabungkan');
  };

  const batchGroupLayers = (ids: Set<string>) => {
    if (ids.size === 0) return;
    const label = `Grup ${nextGroupNum}`;
    setLayers((prev) => batchGroupLayersInList(prev, ids, label));
    setNextGroupNum((n) => n + 1);
    triggerUndoToast(`Dimasukkan ke ${label}`);
  };

  const handleTransformAction = (action: 'proyeksi' | 'balik' | 'putar' | 'reset') => {
    if (action === 'balik') setTransformFlipX((f) => f * -1);
    else if (action === 'putar') setTransformRotation((r) => (r + 15) % 360);
    else if (action === 'reset') {
      setTransformFlipX(1);
      setTransformRotation(0);
    } else {
      setTransformTab((t) => (t === 'distorsi' ? 'bebas' : 'distorsi'));
    }
  };

  const resetWorkspace = () => {
    setActivePopover(null);
    setBottomDock(null);
    setCanvasRotation(0);
    setCanvasFlipX(1);
    setCanvasFlipY(1);
    setCanvasScale(100);
  };

  return {
    activePopover, setActivePopover, togglePopover,
    bottomDock, setBottomDock, toggleBottomMode, openAdjustment,
    menuTab, setMenuTab, colorTab, setColorTab,
    showReference, setShowReference, showImportModal, setShowImportModal,
    referenceGradient, setReferenceGradient,
    activeTool, setActiveTool, brushSize, setBrushSize, brushOpacity, setBrushOpacity,
    hsv, setHsv, activeColorHex, previousColorHex, recentColors, commitColor, swapPreviousColor,
    showGuides, setShowGuides, animationAssist, setAnimationAssist,
    timelapseEnabled, setTimelapseEnabled,
    canvasRotation, setCanvasRotation, canvasFlipX, setCanvasFlipX,
    canvasFlipY, setCanvasFlipY, canvasScale, setCanvasScale,
    transformTab, setTransformTab, selectionTab, setSelectionTab,
    transformRotation, transformFlipX, handleTransformAction,
    layers, activeLayerId, setActiveLayerId, expandedLayerId, setExpandedLayerId, copiedLayer,
    addLayer, duplicateLayer, copyLayer, pasteLayer, deleteLayer, updateLayer, clearLayer,
    mergeLayerDown, batchDeleteLayers, batchMergeLayers, batchGroupLayers,
    adjustments, setAdjustments, undoToast, triggerUndoToast, resetWorkspace,
  };
}
