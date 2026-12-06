import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, PenTool, Ruler } from 'lucide-react';
import { BrushEditorModal } from '../components/panels/BrushEditorModal';
import { BrushLibraryPopover } from '../components/panels/gopaint/brush/BrushLibraryPopover';
import { ExportAndBridgeModal } from '../components/panels/ExportAndBridgeModal';
import { FilterModal } from '../components/panels/FilterModal';
import { GoPaintStudioShell } from '../components/panels/gopaint/GoPaintStudioShell';
import { Mannequin3DPanel } from '../components/panels/Mannequin3DPanel';
import { computeProportionalRenderSize, PaintViewport } from '../components/panels/PaintViewport';
import { RulerControls } from '../components/panels/RulerControls';
import { RulerOverlay } from '../components/panels/RulerOverlay';
import { StylusDiagnosticPopover } from '../components/panels/StylusDiagnosticPopover';
import { DEFAULT_BRUSH_PRESETS } from '../data/defaultBrushPresets';
import { resolveBrushPreset } from '../services/brushEngineService';
import {
  BG_LAYER_ID,
  createInitialPaintLayerStack,
  createInitialRulerConfig,
  INITIAL_STYLUS_TELEMETRY,
  mapLeftToolToToolId,
  mergeBrushPresets,
  toGopaintLayers,
  toPaintLayerPatch,
} from '../services/gopaint/paintEngineBridge';
import { buildMotionProjectFromPaint, dispatchSendToMotion } from '../services/motionBridgeService';
import { PaintProjectStorage } from '../services/projectStorageService';
import { StrokePipelineController } from '../services/strokePipelineService';
import { useLayerBridge } from '../services/useLayerBridge';
import type { BrushPreset } from '../types/brushEngineTypes';
import type { StylusTelemetry } from '../types/inputAndCanvasTypes';
import type { LayerItem } from '../types/gopaint/studio';
import type { StudioEngineAdapter } from '../types/gopaint/studioAdapter';
import type { PaintProjectMeta, ToolId } from '../types/paintTypes';
import type { FilterKind } from '../types/threeDAndFilterTypes';
import type { RulerConfig, VectorEraserMode } from '../types/vectorAndRulerTypes';

export interface PaintStudioPageProps {
  project: PaintProjectMeta;
  onBackToGallery: () => void;
}

export const PaintStudioPage: React.FC<PaintStudioPageProps> = ({ project, onBackToGallery }) => {
  const [activeTool, setActiveTool] = useState<ToolId>('brush');
  const [brushLibraryOpen, setBrushLibraryOpen] = useState(false);
  const [brushEditorOpen, setBrushEditorOpen] = useState(false);
  const [importedTipCount, setImportedTipCount] = useState(0);
  const [stylusDiagOpen, setStylusDiagOpen] = useState(false);
  const [rulersBarOpen, setRulersBarOpen] = useState(false);
  const [mannequinOpen, setMannequinOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [activeFilterKind] = useState<FilterKind>('gaussianBlur');
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const storage = useMemo(() => new PaintProjectStorage(), []);
  const [activePresetId, setActivePresetId] = useState<string>(DEFAULT_BRUSH_PRESETS[0].id);
  const [customPresets, setCustomPresets] = useState<BrushPreset[]>([]);
  const [presetOverrides, setPresetOverrides] = useState<Record<string, Partial<BrushPreset>>>({});
  const [activeColor, setActiveColor] = useState<string>('#396994');
  const [canvasFillHex, setCanvasFillHex] = useState<string>('#ffffff');
  const [backgroundVisible, setBackgroundVisible] = useState<boolean>(true);
  const [brushSize, setBrushSize] = useState<number>(DEFAULT_BRUSH_PRESETS[0].baseSize);
  const [brushOpacity, setBrushOpacity] = useState<number>(Math.round(DEFAULT_BRUSH_PRESETS[0].opacity * 100));
  const [stabilizerLevel, setStabilizerLevel] = useState<number>(DEFAULT_BRUSH_PRESETS[0].stabilizer.level);
  const [fadeStartPct, setFadeStartPct] = useState<number>(8);
  const [fadeEndPct, setFadeEndPct] = useState<number>(12);
  const [blendLabels, setBlendLabels] = useState<Record<string, string>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [vectorEraserMode, setVectorEraserMode] = useState<VectorEraserMode>('intersection');
  const [rulerConfig, setRulerConfig] = useState<RulerConfig>(() => createInitialRulerConfig(project.width, project.height));
  const [telemetry, setTelemetry] = useState<StylusTelemetry>(INITIAL_STYLUS_TELEMETRY);

  const pipeline = useMemo(() => new StrokePipelineController(DEFAULT_BRUSH_PRESETS[0].id), []);
  const { renderW, renderH } = computeProportionalRenderSize(project.width, project.height, 2048);
  const layerStack = useMemo(() => createInitialPaintLayerStack(renderW, renderH), [renderW, renderH]);

  const bridge = useLayerBridge({ layerStack, pipeline, canvasFillHex, backgroundVisible });
  const [layerRevision, setLayerRevision] = useState(0);

  useEffect(() => {
    const onSync = () => setLayerRevision((r) => r + 1);
    return layerStack.subscribe(onSync);
  }, [layerStack]);

  const rawLayers = useMemo(() => layerStack.getLayers(), [layerStack, layerRevision]);
  const activeLayerId = layerStack.getActiveLayerId();
  const activeLayerSnapshot = useMemo(
    () => rawLayers.find((l) => l.id === activeLayerId) ?? null,
    [rawLayers, activeLayerId],
  );
  const gopaintLayers = useMemo<LayerItem[]>(
    () => toGopaintLayers(rawLayers, activeLayerId, canvasFillHex, backgroundVisible, blendLabels),
    [rawLayers, activeLayerId, canvasFillHex, backgroundVisible, blendLabels],
  );

  const allPresets = useMemo<BrushPreset[]>(() => mergeBrushPresets(customPresets, DEFAULT_BRUSH_PRESETS), [customPresets]);

  const handleImportAbrFile = (buf: ArrayBuffer) => {
    const tips = pipeline.importAbrBuffer(buf);
    setImportedTipCount(pipeline.getTipMap().size);
    return tips;
  };
  const handleImportPreset = (p: BrushPreset) => {
    setCustomPresets((prev) => [p, ...prev.filter((x) => x.id !== p.id)]);
    handleSelectPreset(p.id);
    showToast(`Kuas "${p.name}" dimuat`);
  };

  const activePreset = useMemo<BrushPreset>(() => {
    const base = customPresets.find((p) => p.id === activePresetId) ?? resolveBrushPreset(activePresetId);
    const override = presetOverrides[activePresetId] ?? {};
    return {
      ...base,
      ...override,
      baseSize: brushSize,
      opacity: brushOpacity / 100,
      stabilizer: {
        ...base.stabilizer,
        ...(override.stabilizer ?? {}),
        level: stabilizerLevel,
        forceFadeStart: fadeStartPct / 100,
        forceFadeEnd: fadeEndPct / 100,
      },
    };
  }, [activePresetId, customPresets, presetOverrides, brushSize, brushOpacity, stabilizerLevel, fadeStartPct, fadeEndPct]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1800);
  };

  const handleSelectPreset = (id: string) => {
    const next = customPresets.find((p) => p.id === id) ?? resolveBrushPreset(id);
    const merged = { ...next, ...(presetOverrides[id] ?? {}) };
    setActivePresetId(id);
    setBrushSize(merged.baseSize);
    setBrushOpacity(Math.round(merged.opacity * 100));
    setStabilizerLevel(merged.stabilizer.level);
  };

  const handlePresetPatch = (patch: Partial<BrushPreset>) => {
    if (patch.baseSize !== undefined) setBrushSize(patch.baseSize);
    if (patch.opacity !== undefined) setBrushOpacity(Math.round(patch.opacity * 100));
    if (patch.stabilizer?.level !== undefined) setStabilizerLevel(patch.stabilizer.level);
    setPresetOverrides((prev) => ({ ...prev, [activePresetId]: { ...(prev[activePresetId] ?? {}), ...patch } }));
  };

  const downloadCanvasAs = (mime: 'image/png' | 'image/jpeg', ext: 'png' | 'jpg') => {
    const flat = bridge.flattenToCanvas() ?? (document.querySelector('main canvas') as HTMLCanvasElement | null);
    if (!flat) return;
    const link = document.createElement('a');
    link.href = flat.toDataURL(mime, 0.92);
    link.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    link.click();
    showToast(`Ekspor ${ext.toUpperCase()} selesai`);
  };

  const canvasViewportSlot = (
    <div className="w-full h-full p-12 sm:p-16 flex items-center justify-center">
      <div className="relative w-full h-full flex items-center justify-center">
        <PaintViewport width={project.width} height={project.height} activeTool={activeTool} activePreset={activePreset} activeColor={activeColor} canvasFillHex={canvasFillHex} activeLayer={activeLayerSnapshot} quickShapeEnabled rulerConfig={rulerConfig} pipeline={pipeline} belowCanvasRef={bridge.belowCanvasRef} aboveCanvasRef={bridge.aboveCanvasRef} onEngineReady={bridge.handleEngineReady} onCanvasMutated={bridge.handleCanvasMutated} onUndoGesture={() => pipeline.undo()} onRedoGesture={() => pipeline.redo()} onToggleFullscreen={() => {}} onEyedropperSample={(hex) => setActiveColor(hex)} onTelemetryChange={setTelemetry} onCanvasFillDrop={setCanvasFillHex} />
        <RulerOverlay width={project.width} height={project.height} config={rulerConfig} onChangeConfig={setRulerConfig} />
      </div>
    </div>
  );

  const engineAdapter: StudioEngineAdapter = {
    canvasSlot: canvasViewportSlot,
    externalLayers: gopaintLayers,
    externalActiveLayerId: activeLayerId ?? undefined,
    onSelectLayer: (id) => { if (id !== BG_LAYER_ID) layerStack.setActiveLayer(id); },
    onAddLayer: () => { layerStack.addLayer({ name: `Lapisan ${rawLayers.length + 1}`, kind: 'raster' }); },
    onDuplicateLayer: (id) => { if (id !== BG_LAYER_ID) bridge.duplicateWithPixels(id); },
    onDeleteLayer: (id) => { if (id !== BG_LAYER_ID && rawLayers.length > 1) layerStack.removeLayer(id); },
    onUpdateLayer: (id, patch) => {
      if (id === BG_LAYER_ID) return;
      if (patch.blendMode !== undefined) setBlendLabels((prev) => ({ ...prev, [id]: patch.blendMode! }));
      layerStack.updateLayer(id, toPaintLayerPatch(patch));
    },
    onClearLayer: (id) => { if (id !== BG_LAYER_ID) bridge.clearLayerPixels(id); },
    onMergeLayerDown: (id) => { if (id !== BG_LAYER_ID) bridge.mergeLayerDown(id); },
    onToggleBackground: (visible) => setBackgroundVisible((prev) => (visible !== undefined ? visible : !prev)),
    onChangeBackgroundHex: (hex) => setCanvasFillHex(hex),
    onToolChange: (tool) => setActiveTool(mapLeftToolToToolId(tool)),
    onBrushSizeChange: (size) => setBrushSize(size),
    onBrushOpacityChange: (opacity) => setBrushOpacity(opacity),
    onColorChange: (hex) => setActiveColor(hex),
    onUndo: () => pipeline.undo(),
    onRedo: () => pipeline.redo(),
    onOpen3DStudio: () => setMannequinOpen(true),
    onOpenBrushEditor: () => setBrushEditorOpen(true),
    onToggleBrushLibrary: () => setBrushLibraryOpen((v) => !v),
    onCloseBrushLibrary: () => setBrushLibraryOpen(false),
    onOpenExportModal: (format) => {
      if (format === 'PNG') downloadCanvasAs('image/png', 'png');
      else if (format === 'JPEG') downloadCanvasAs('image/jpeg', 'jpg');
      else setExportModalOpen(true);
    },
    onBackToGallery,
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <GoPaintStudioShell engineAdapter={engineAdapter} />
      <div className="fixed left-3.5 sm:left-4 bottom-3.5 z-20 flex items-center gap-1 p-1 rounded-full studio-chrome shadow-[0_8px_24px_rgba(0,0,0,0.3)]">
        <button type="button" onClick={() => setStylusDiagOpen((s) => !s)} aria-label="M-Pencil Stylus (S04)" title="M-Pencil Stylus (S04)" className="flex items-center justify-center w-8 h-8 rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"><PenTool className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => setRulersBarOpen((r) => !r)} aria-label="Penggaris & Simetri" title="Penggaris & Simetri" className="flex items-center justify-center w-8 h-8 rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"><Ruler className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => setMannequinOpen(true)} aria-label="Studio Model 3D" title="Studio Model 3D" className="flex items-center justify-center w-8 h-8 rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"><Box className="w-3.5 h-3.5" /></button>
      </div>
      {toastMsg && (
        <div role="status" className="pointer-events-none fixed top-[66px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full studio-chrome text-[12px] font-medium text-white shadow-lg">{toastMsg}</div>
      )}
      {rulersBarOpen && <RulerControls config={rulerConfig} vectorEraserMode={vectorEraserMode} onChangeConfig={setRulerConfig} onChangeEraserMode={setVectorEraserMode} onClose={() => setRulersBarOpen(false)} />}
      <StylusDiagnosticPopover open={stylusDiagOpen} telemetry={telemetry} pressureCurve={activePreset.pressureCurve} onClose={() => setStylusDiagOpen(false)} />
      <BrushLibraryPopover open={brushLibraryOpen} presets={allPresets} activePreset={activePreset} importedTipsCount={importedTipCount} onSelectPreset={handleSelectPreset} onOpenFullEditor={() => { setBrushLibraryOpen(false); setBrushEditorOpen(true); }} onImportAbrFile={handleImportAbrFile} onImportPresetJson={handleImportPreset} />
      <BrushEditorModal open={brushEditorOpen} preset={activePreset} extraTips={Array.from(pipeline.getTipMap().values())} forceFadeStartPct={fadeStartPct} forceFadeEndPct={fadeEndPct} onChangePatch={handlePresetPatch} onChangeFadeStart={setFadeStartPct} onChangeFadeEnd={setFadeEndPct} onImportAbrFile={handleImportAbrFile} onImportMybPreset={handleImportPreset} onClose={() => setBrushEditorOpen(false)} />
      <Mannequin3DPanel open={mannequinOpen} onClose={() => setMannequinOpen(false)} onBakeToCanvas={(rgba, w, h) => { pipeline.stampBakedOverlay(rgba, w, h); showToast('Model 3D ditempel ke kanvas'); }} />
      <FilterModal open={filterModalOpen} initialFilter={activeFilterKind} onApplyFilter={(k) => { showToast(`Filter ${k} diterapkan`); setFilterModalOpen(false); }} onClose={() => setFilterModalOpen(false)} />
      <ExportAndBridgeModal open={exportModalOpen} project={project} layers={layerStack.getLayers()} onDownloadPng={() => downloadCanvasAs('image/png', 'png')} onDownloadJpg={() => downloadCanvasAs('image/jpeg', 'jpg')} onSaveOffline={async () => { await storage.saveProject({ meta: project, layers: layerStack.getLayers(), updatedAt: Date.now() }); showToast('Proyek tersimpan offline (IndexedDB)'); }} onSendToMotion={() => { const pkg = buildMotionProjectFromPaint(project, layerStack.getLayers()); const res = dispatchSendToMotion(pkg); showToast(`${pkg.layerCount} layer dikirim ke Alight Motion`); return { ...res, layerCount: pkg.layerCount }; }} onClose={() => setExportModalOpen(false)} />
    </div>
  );
};
