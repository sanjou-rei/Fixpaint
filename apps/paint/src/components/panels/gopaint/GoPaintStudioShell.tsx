/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, MotionConfig, motion } from '../../../data/gopaint/motionBridge';
import { AdjustmentsPopover } from './adjustments/AdjustmentsPopover';
import { CanvasStage } from './chrome/CanvasStage';
import { LeftToolDock } from './chrome/LeftToolDock';
import { TopBar } from './chrome/TopBar';
import { ColorPopover } from './color/ColorPopover';
import { BottomDockHost } from './dock/BottomDockHost';
import { ImportModal } from './floating/ImportModal';
import { ReferenceWindow } from './floating/ReferenceWindow';
import { LayersPopover } from './layers/LayersPopover';
import { MenuPopover } from './menu/MenuPopover';
import { useEngineAdapter } from '../../../services/gopaint/useEngineAdapter';
import { useStudioState } from '../../../services/gopaint/useStudioState';
import type { StudioEngineAdapter } from '../../../types/gopaint/studioAdapter';

export interface AppProps {
  engineAdapter?: StudioEngineAdapter;
}

export function GoPaintStudioShell({ engineAdapter }: AppProps = {}) {
  const s = useStudioState();
  const bridge = useEngineAdapter(s, engineAdapter);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen w-screen overflow-hidden bg-[var(--studio-bg)] select-none">
        <TopBar
          activePopover={s.activePopover}
          bottomDock={s.bottomDock}
          activeColorHex={s.activeColorHex}
          onTogglePopover={(p) => {
            bridge.handleCloseBrushLibrary();
            s.togglePopover(p);
          }}
          onToggleBottomMode={s.toggleBottomMode}
          onUndo={bridge.handleUndo}
          onRedo={bridge.handleRedo}
          onResetWorkspace={bridge.handleResetWorkspace}
        />

        <LeftToolDock
          activeTool={s.activeTool}
          brushSize={s.brushSize}
          brushOpacity={s.brushOpacity}
          onSelectTool={bridge.handleSelectTool}
          onChangeSize={bridge.handleBrushSizeChange}
          onChangeOpacity={bridge.handleBrushOpacityChange}
          onQuickEyedropper={() => {
            bridge.handleCloseBrushLibrary();
            s.togglePopover('color');
          }}
        />

        <CanvasStage
          showGuides={s.showGuides}
          canvasRotation={s.canvasRotation}
          canvasFlipX={s.canvasFlipX}
          canvasFlipY={s.canvasFlipY}
          canvasScale={s.canvasScale}
          bottomDock={s.bottomDock}
          transformTab={s.transformTab}
          transformRotation={s.transformRotation}
          transformFlipX={s.transformFlipX}
          selectionTab={s.selectionTab}
          adjustments={s.adjustments}
          canvasSlot={bridge.canvasSlot}
          onCanvasTap={() => {
            bridge.handleCloseBrushLibrary();
            s.setActivePopover(null);
          }}
        />

        <AnimatePresence>
          {s.activePopover === 'menu' && (
            <MenuPopover
              key="popover-menu"
              activeTab={s.menuTab}
              onTabChange={s.setMenuTab}
              showGuides={s.showGuides}
              onToggleGuides={() => s.setShowGuides((v) => !v)}
              animationAssist={s.animationAssist}
              onToggleAnimationAssist={() => s.setAnimationAssist((v) => !v)}
              timelapseEnabled={s.timelapseEnabled}
              onToggleTimelapse={() => s.setTimelapseEnabled((v) => !v)}
              canvasRotation={s.canvasRotation}
              canvasScale={s.canvasScale}
              onFlipHorizontal={() => s.setCanvasFlipX((v) => v * -1)}
              onFlipVertical={() => s.setCanvasFlipY((v) => v * -1)}
              onRotateCanvas={() => s.setCanvasRotation((r) => (r + 90) % 360)}
              onToggleCanvasScale={() => s.setCanvasScale((v) => (v === 100 ? 78 : 100))}
              onOpenImport={() => {
                s.setActivePopover(null);
                s.setShowImportModal(true);
              }}
              onToggleReference={() => {
                s.setShowReference((v) => !v);
                s.setActivePopover(null);
              }}
              onOpenExportModal={bridge.onOpenExportModal}
              layerCount={bridge.layers.length}
            />
          )}

          {s.activePopover === 'adjustments' && (
            <AdjustmentsPopover
              key="popover-adjustments"
              activeAdjustmentId={s.bottomDock?.kind === 'adjustment' ? s.bottomDock.id : null}
              onSelectAdjustment={s.openAdjustment}
            />
          )}

          {s.activePopover === 'layers' && (
            <LayersPopover
              key="popover-layers"
              layers={bridge.layers}
              activeLayerId={bridge.activeLayerId}
              expandedLayerId={s.expandedLayerId}
              hasCopiedLayer={Boolean(s.copiedLayer)}
              onSelectLayer={bridge.handleSelectLayer}
              onToggleExpand={(id) =>
                s.setExpandedLayerId((curr) => (curr === id ? null : id))
              }
              onAddLayer={bridge.handleAddLayer}
              onDuplicateLayer={bridge.handleDuplicateLayer}
              onCopyLayer={s.copyLayer}
              onPasteLayer={s.pasteLayer}
              onDeleteLayer={bridge.handleDeleteLayer}
              onUpdateLayer={bridge.handleUpdateLayer}
              onClearLayer={bridge.handleClearLayer}
              onMergeLayerDown={bridge.handleMergeLayerDown}
              onSelectLayerPixels={(name) => s.triggerUndoToast(`Pilih isi ${name}`)}
              onBatchDelete={s.batchDeleteLayers}
              onBatchMerge={s.batchMergeLayers}
              onBatchGroup={s.batchGroupLayers}
            />
          )}

          {s.activePopover === 'color' && (
            <ColorPopover
              key="popover-color"
              hsv={s.hsv}
              previousColorHex={s.previousColorHex}
              recentColors={s.recentColors}
              activeTab={s.colorTab}
              onTabChange={s.setColorTab}
              onChangeHsv={bridge.handleChangeHsv}
              onCommitColor={s.commitColor}
              onSwapPrevious={bridge.handleSwapPrevious}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {s.showReference && (
            <ReferenceWindow
              key="floating-reference"
              onClose={() => s.setShowReference(false)}
              onOpenImport={() => s.setShowImportModal(true)}
              selectedSampleGradient={s.referenceGradient}
              onClearSample={() => s.setReferenceGradient(null)}
            />
          )}
        </AnimatePresence>

        <BottomDockHost
          dock={s.bottomDock}
          transformTab={s.transformTab}
          selectionTab={s.selectionTab}
          adjustments={s.adjustments}
          onTransformTabChange={s.setTransformTab}
          onSelectionTabChange={s.setSelectionTab}
          onTransformAction={s.handleTransformAction}
          onChangeAdjustments={s.setAdjustments}
          onCloseDock={() => s.setBottomDock(null)}
        />

        <AnimatePresence>
          {s.showImportModal && (
            <ImportModal
              key="import-modal"
              onClose={() => s.setShowImportModal(false)}
              onPickSample={(gradient) => {
                s.setReferenceGradient(gradient);
                s.setShowReference(true);
                s.setShowImportModal(false);
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {s.undoToast && (
            <motion.div
              key="undo-toast"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 480, damping: 32 }}
              className="pointer-events-none fixed top-[66px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full studio-chrome text-[12px] font-medium text-white shadow-lg"
            >
              {s.undoToast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default GoPaintStudioShell;
