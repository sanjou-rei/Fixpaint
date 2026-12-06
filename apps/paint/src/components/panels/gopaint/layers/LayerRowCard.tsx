import { useRef, useState } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { CornerDownRight, Lock, SlidersHorizontal } from 'lucide-react';
import { clamp } from '../../../../data/gopaint/colorMath';
import { SPRING_PILL } from '../../../../data/gopaint/studioPresets';
import { LayerItem } from '../../../../types/gopaint/studio';
import { LayerRowRightToggle, LayerSwipeTray, LayerThumbnails } from './LayerSwipeTray';

interface LayerRowCardProps {
  layer: LayerItem;
  isSelected: boolean;
  isExpanded: boolean;
  isSwiped: boolean;
  isMultiSelect: boolean;
  isCheckedMulti: boolean;
  isRenaming: boolean;
  onCardClick: () => void;
  onToggleExpand: () => void;
  onToggleVisible: () => void;
  onSwipeChange: (open: boolean) => void;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCommitRename: (name: string) => void;
}

const SWIPE_WIDTH = 132;

export function LayerRowCard({
  layer,
  isSelected,
  isExpanded,
  isSwiped,
  isMultiSelect,
  isCheckedMulti,
  isRenaming,
  onCardClick,
  onToggleExpand,
  onToggleVisible,
  onSwipeChange,
  onToggleLock,
  onDuplicate,
  onDelete,
  onCommitRename,
}: LayerRowCardProps) {
  const [dragX, setDragX] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState(layer.name);
  const swipeOriginRef = useRef({ startX: 0, baseX: 0, moved: false });
  const suppressClickRef = useRef(false);

  const currentX = dragX !== null ? dragX : isSwiped ? -SWIPE_WIDTH : 0;
  const canSwipe = !layer.isBackground && !isMultiSelect && !isRenaming;
  const badges = [
    layer.isReference ? 'Referensi' : null,
    layer.hasMask ? 'Masker' : null,
    layer.groupLabel ?? null,
  ].filter(Boolean);

  const finishSwipe = () => {
    if (dragX === null) return;
    const shouldOpen = dragX < -46;
    setDragX(null);
    onSwipeChange(shouldOpen);
  };

  return (
    <div className="relative overflow-hidden rounded-xl">
      {!layer.isBackground && (isSwiped || dragX !== null) && (
        <LayerSwipeTray
          layer={layer}
          isSwiped={isSwiped}
          onToggleLock={onToggleLock}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onCloseSwipe={() => onSwipeChange(false)}
        />
      )}

      <motion.div
        data-testid={`layer-card-${layer.id}`}
        data-swiped={String(isSwiped)}
        animate={{ x: currentX }}
        transition={
          dragX !== null ? { duration: 0 } : { type: 'spring', stiffness: 440, damping: 34 }
        }
        onPointerDown={(e) => {
          if (!canSwipe) return;
          swipeOriginRef.current = { startX: e.clientX, baseX: isSwiped ? -SWIPE_WIDTH : 0, moved: false };
        }}
        onPointerMove={(e) => {
          if (!canSwipe || e.buttons !== 1) return;
          const dx = e.clientX - swipeOriginRef.current.startX;
          if (!swipeOriginRef.current.moved && Math.abs(dx) < 8) return;
          swipeOriginRef.current.moved = true;
          suppressClickRef.current = true;
          setDragX(clamp(swipeOriginRef.current.baseX + dx, -SWIPE_WIDTH - 10, 0));
        }}
        onPointerUp={() => {
          finishSwipe();
          window.setTimeout(() => { suppressClickRef.current = false; }, 40);
        }}
        onPointerCancel={finishSwipe}
        className="relative touch-pan-y"
      >
        {isSelected && !isMultiSelect && (
          <motion.div
            layoutId="activeLayerHighlight"
            transition={SPRING_PILL}
            className="absolute inset-0 rounded-xl bg-[var(--accent)]"
          />
        )}

        <div
          className={`relative z-10 flex items-center justify-between gap-2 px-2 py-2 rounded-xl transition-colors ${
            isSelected && !isMultiSelect
              ? 'text-white'
              : isMultiSelect && isCheckedMulti
              ? 'bg-[var(--accent-soft)] text-white'
              : 'bg-[#2C2C30] hover:bg-[#343439] text-[var(--text-primary)]'
          }`}
        >
          <div className="flex flex-1 items-center gap-1.5 min-w-0">
            <AnimatePresence initial={false}>
              {layer.clippingMask && !layer.isBackground && (
                <motion.span
                  data-testid={`clip-badge-${layer.id}`}
                  initial={{ opacity: 0, width: 0, x: -6 }}
                  animate={{ opacity: 1, width: 16, x: 0 }}
                  exit={{ opacity: 0, width: 0, x: -6 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                  className="flex items-center justify-center shrink-0 overflow-hidden"
                  title="Kelompokkan ke bawah aktif"
                >
                  <CornerDownRight className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>

            {!layer.isBackground && !isMultiSelect && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.84 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand();
                }}
                aria-label={`Opsi mode paduan ${layer.name}`}
                aria-expanded={isExpanded}
                className={`flex items-center justify-center w-6 h-7 rounded-md shrink-0 transition-colors cursor-pointer ${
                  isExpanded
                    ? 'bg-white/20 text-white'
                    : isSelected
                    ? 'hover:bg-white/20 text-white/85'
                    : 'hover:bg-white/10 text-[var(--text-secondary)]'
                }`}
              >
                <motion.span
                  animate={{ rotate: isExpanded ? 90 : 0 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={() => {
                if (suppressClickRef.current) return;
                if (isSwiped) {
                  onSwipeChange(false);
                  return;
                }
                onCardClick();
              }}
              className="flex flex-1 items-center gap-2 text-left min-w-0 cursor-pointer"
            >
              <LayerThumbnails layer={layer} />

              <span className="flex flex-col min-w-0 flex-1">
                {isRenaming ? (
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => onCommitRename(renameDraft.trim() || layer.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onCommitRename(renameDraft.trim() || layer.name);
                      if (e.key === 'Escape') onCommitRename(layer.name);
                    }}
                    aria-label="Ubah nama lapisan"
                    className="w-full px-1.5 py-0.5 rounded bg-black/35 text-[13px] font-medium text-white outline-none ring-1 ring-white/50"
                  />
                ) : (
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[13px] font-medium truncate">{layer.name}</span>
                    {layer.locked && (
                      <motion.span
                        data-testid={`lock-badge-${layer.id}`}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="shrink-0"
                        title="Lapisan terkunci"
                      >
                        <Lock className="w-3 h-3 opacity-85" aria-hidden="true" />
                      </motion.span>
                    )}
                  </span>
                )}

                {!layer.isBackground && badges.length > 0 && (
                  <span className={`text-[10.5px] truncate ${isSelected ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                    {badges.join(' · ')}
                  </span>
                )}
              </span>
            </button>
          </div>

          <LayerRowRightToggle
            layer={layer}
            isSelected={isSelected}
            isMultiSelect={isMultiSelect}
            isCheckedMulti={isCheckedMulti}
            onCardClick={onCardClick}
            onToggleVisible={onToggleVisible}
          />
        </div>
      </motion.div>
    </div>
  );
}
