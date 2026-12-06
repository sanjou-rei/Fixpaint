import { useState } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { LayerItem } from '../../../../types/gopaint/studio';
import { LayerBlendDrawer } from './LayerBlendDrawer';
import { LayerOptionsMenu } from './LayerOptionsMenu';
import { LayerRowCard } from './LayerRowCard';
import { LayersMultiSelectBar, LayersPanelHeader } from './LayersMultiSelectBar';

interface LayersPopoverProps {
  layers: LayerItem[];
  activeLayerId: string;
  expandedLayerId: string | null;
  hasCopiedLayer: boolean;
  onSelectLayer: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onCopyLayer: (id: string) => void;
  onPasteLayer: (targetId: string) => void;
  onDeleteLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<LayerItem>) => void;
  onClearLayer: (id: string) => void;
  onMergeLayerDown: (id: string) => void;
  onSelectLayerPixels: (name: string) => void;
  onBatchDelete: (ids: Set<string>) => void;
  onBatchMerge: (ids: Set<string>) => void;
  onBatchGroup: (ids: Set<string>) => void;
}

export function LayersPopover({
  layers,
  activeLayerId,
  expandedLayerId,
  hasCopiedLayer,
  onSelectLayer,
  onToggleExpand,
  onAddLayer,
  onDuplicateLayer,
  onCopyLayer,
  onPasteLayer,
  onDeleteLayer,
  onUpdateLayer,
  onClearLayer,
  onMergeLayerDown,
  onSelectLayerPixels,
  onBatchDelete,
  onBatchMerge,
  onBatchGroup,
}: LayersPopoverProps) {
  const [swipedLayerId, setSwipedLayerId] = useState<string | null>(null);
  const [menuLayerId, setMenuLayerId] = useState<string | null>(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const menuLayer = menuLayerId ? layers.find((l) => l.id === menuLayerId) ?? null : null;
  const menuLayerIdx = menuLayer ? layers.findIndex((l) => l.id === menuLayer.id) : -1;
  const hasLowerContentLayer =
    Boolean(menuLayer) &&
    menuLayerIdx >= 0 &&
    menuLayerIdx < layers.length - 1 &&
    !layers[menuLayerIdx + 1].isBackground;
  const canMergeMenuDown =
    hasLowerContentLayer && !menuLayer?.locked && !layers[menuLayerIdx + 1]?.locked;

  const toggleMultiMode = () => {
    setIsMultiSelect((prev) => !prev);
    setSelectedIds(new Set());
    setMenuLayerId(null);
    setSwipedLayerId(null);
    setRenamingLayerId(null);
  };

  const toggleMultiPick = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      <motion.section
        aria-label="Panel lapisan"
        initial={{ opacity: 0, scale: 0.92, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: -8, transition: { duration: 0.14 } }}
        transition={SPRING_POPOVER}
        style={{ transformOrigin: 'top right' }}
        className="fixed top-[66px] right-3.5 sm:right-5 z-30 w-[300px] sm:w-[318px] rounded-[20px] studio-chrome shadow-[0_22px_54px_rgba(0,0,0,0.45)] overflow-hidden"
      >
        <LayersPanelHeader
          isMultiSelect={isMultiSelect}
          selectedCount={selectedIds.size}
          onAddLayer={onAddLayer}
          onToggleMulti={toggleMultiMode}
        />

        <div className="p-2.5 max-h-[410px] overflow-y-auto studio-scroll flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {layers.map((layer) => {
              const isSelected = activeLayerId === layer.id;
              const isExpanded = expandedLayerId === layer.id && !isMultiSelect;

              return (
                <motion.div
                  key={layer.id}
                  layout
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="flex flex-col"
                >
                  <LayerRowCard
                    layer={layer}
                    isSelected={isSelected}
                    isExpanded={isExpanded}
                    isSwiped={swipedLayerId === layer.id}
                    isMultiSelect={isMultiSelect}
                    isCheckedMulti={selectedIds.has(layer.id)}
                    isRenaming={renamingLayerId === layer.id}
                    onCardClick={() => {
                      if (isMultiSelect) {
                        if (!layer.isBackground) toggleMultiPick(layer.id);
                        return;
                      }
                      if (isSelected && !layer.isBackground) {
                        setMenuLayerId((curr) => (curr === layer.id ? null : layer.id));
                      } else {
                        onSelectLayer(layer.id);
                        setMenuLayerId(null);
                      }
                    }}
                    onToggleExpand={() => {
                      setMenuLayerId(null);
                      setSwipedLayerId(null);
                      onToggleExpand(layer.id);
                    }}
                    onToggleVisible={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                    onSwipeChange={(open) => {
                      setMenuLayerId(null);
                      setSwipedLayerId(open ? layer.id : null);
                    }}
                    onToggleLock={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                    onDuplicate={() => onDuplicateLayer(layer.id)}
                    onDelete={() => onDeleteLayer(layer.id)}
                    onCommitRename={(name) => {
                      onUpdateLayer(layer.id, { name });
                      setRenamingLayerId(null);
                    }}
                  />

                  <AnimatePresence initial={false}>
                    {isExpanded && !layer.isBackground && (
                      <LayerBlendDrawer
                        layer={layer}
                        onChangeBlendMode={(blendMode) => onUpdateLayer(layer.id, { blendMode })}
                        onChangeOpacity={(opacity) => onUpdateLayer(layer.id, { opacity })}
                      />
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {isMultiSelect && (
            <LayersMultiSelectBar
              key="multi-bar"
              selectedCount={selectedIds.size}
              onGroup={() => {
                onBatchGroup(selectedIds);
                toggleMultiMode();
              }}
              onMerge={() => {
                onBatchMerge(selectedIds);
                toggleMultiMode();
              }}
              onDelete={() => {
                onBatchDelete(selectedIds);
                toggleMultiMode();
              }}
            />
          )}
        </AnimatePresence>
      </motion.section>

      <AnimatePresence>
        {menuLayer && !menuLayer.isBackground && (
          <LayerOptionsMenu
            key={menuLayer.id}
            layer={menuLayer}
            canMergeDown={canMergeMenuDown}
            canClipDown={hasLowerContentLayer}
            hasCopiedLayer={hasCopiedLayer}
            onRename={() => {
              setRenamingLayerId(menuLayer.id);
              setMenuLayerId(null);
            }}
            onSelectPixels={() => {
              onSelectLayerPixels(menuLayer.name);
              setMenuLayerId(null);
            }}
            onClear={() => {
              onClearLayer(menuLayer.id);
              setMenuLayerId(null);
            }}
            onCopy={() => {
              onCopyLayer(menuLayer.id);
            }}
            onPaste={() => {
              onPasteLayer(menuLayer.id);
              setMenuLayerId(null);
            }}
            onMergeDown={() => {
              onMergeLayerDown(menuLayer.id);
              setMenuLayerId(null);
            }}
            onToggleClippingMask={() =>
              onUpdateLayer(menuLayer.id, { clippingMask: !menuLayer.clippingMask })
            }
            onToggleReference={() =>
              onUpdateLayer(menuLayer.id, { isReference: !menuLayer.isReference })
            }
            onToggleMask={() => onUpdateLayer(menuLayer.id, { hasMask: !menuLayer.hasMask })}
            onToggleAlphaLock={() =>
              onUpdateLayer(menuLayer.id, { alphaLock: !menuLayer.alphaLock })
            }
            onClose={() => setMenuLayerId(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
