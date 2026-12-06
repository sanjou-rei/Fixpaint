import { motion } from '../../../../data/gopaint/motionBridge';
import { Check, Copy, Lock, Trash2, Unlock } from 'lucide-react';
import { LayerItem } from '../../../../types/gopaint/studio';

interface LayerSwipeTrayProps {
  layer: LayerItem;
  isSwiped: boolean;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCloseSwipe: () => void;
}

const CIRCLE_SPRING = { type: 'spring' as const, stiffness: 520, damping: 28 };

export function LayerSwipeTray({
  layer,
  isSwiped,
  onToggleLock,
  onDuplicate,
  onDelete,
  onCloseSwipe,
}: LayerSwipeTrayProps) {
  return (
    <div
      data-testid={`swipe-tray-${layer.id}`}
      aria-hidden={!isSwiped}
      className="absolute inset-y-0 right-0 flex items-center justify-end gap-2.5 pr-1.5 w-[132px]"
    >
      <motion.button
        type="button"
        data-testid={`swipe-dup-${layer.id}`}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...CIRCLE_SPRING, delay: 0 }}
        whileTap={{ scale: 0.84 }}
        onClick={() => {
          onDuplicate();
          onCloseSwipe();
        }}
        aria-label={`Duplikat ${layer.name}`}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-[#32C759] hover:bg-[#3BD664] text-white shadow-[0_4px_12px_rgba(50,199,89,0.4)] cursor-pointer"
      >
        <Copy className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
      </motion.button>

      <motion.button
        type="button"
        data-testid={`swipe-lock-${layer.id}`}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...CIRCLE_SPRING, delay: 0.03 }}
        whileTap={{ scale: 0.84 }}
        onClick={() => {
          onToggleLock();
          onCloseSwipe();
        }}
        aria-label={layer.locked ? `Buka kunci ${layer.name}` : `Kunci ${layer.name}`}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0A84FF] hover:bg-[#2292FF] text-white shadow-[0_4px_12px_rgba(10,132,255,0.4)] cursor-pointer"
      >
        {layer.locked ? (
          <Unlock className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
        ) : (
          <Lock className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
        )}
      </motion.button>

      <motion.button
        type="button"
        data-testid={`swipe-del-${layer.id}`}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...CIRCLE_SPRING, delay: 0.06 }}
        whileTap={{ scale: 0.84 }}
        onClick={() => {
          onDelete();
          onCloseSwipe();
        }}
        aria-label={`Hapus ${layer.name}`}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-[#FF453A] hover:bg-[#FF5B52] text-white shadow-[0_4px_12px_rgba(255,69,58,0.4)] cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
      </motion.button>
    </div>
  );
}

interface LayerRowRightToggleProps {
  layer: LayerItem;
  isSelected: boolean;
  isMultiSelect: boolean;
  isCheckedMulti: boolean;
  onCardClick: () => void;
  onToggleVisible: () => void;
}

export function LayerRowRightToggle({
  layer,
  isSelected,
  isMultiSelect,
  isCheckedMulti,
  onCardClick,
  onToggleVisible,
}: LayerRowRightToggleProps) {
  if (isMultiSelect && !layer.isBackground) {
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.84 }}
        onClick={onCardClick}
        aria-label={`Pilih ${layer.name}`}
        aria-pressed={isCheckedMulti}
        className={`flex items-center justify-center w-5 h-5 mr-0.5 rounded-full border transition-colors cursor-pointer shrink-0 ${
          isCheckedMulti
            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
            : 'border-white/45 bg-transparent text-transparent'
        }`}
      >
        <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.82 }}
      onClick={onToggleVisible}
      aria-label={`Tampilkan atau sembunyikan ${layer.name}`}
      aria-pressed={layer.visible}
      className={`flex items-center justify-center w-5 h-5 mr-0.5 rounded-[5px] border transition-colors cursor-pointer shrink-0 ${
        layer.visible
          ? isSelected && !isMultiSelect
            ? 'bg-white border-white text-[var(--accent)]'
            : 'bg-white/90 border-white text-[#242426]'
          : 'border-white/40 bg-transparent text-transparent'
      }`}
    >
      <motion.span
        animate={{ scale: layer.visible ? 1 : 0.4, opacity: layer.visible ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 28 }}
      >
        <Check className="w-3.5 h-3.5 stroke-[2.8]" aria-hidden="true" />
      </motion.span>
    </motion.button>
  );
}

export function LayerThumbnails({ layer }: { layer: LayerItem }) {
  return (
    <>
      <span
        className="relative w-10 h-7 rounded-[6px] border border-white/18 shrink-0 shadow-inner overflow-hidden"
        style={{ backgroundColor: layer.tint }}
      >
        {layer.thumbnailUrl && (
          <img
            src={layer.thumbnailUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {layer.alphaLock && (
          <motion.span
            data-testid={`alpha-badge-${layer.id}`}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 alpha-checker-overlay"
          />
        )}
      </span>
      {layer.hasMask && !layer.isBackground && (
        <motion.span
          data-testid={`mask-badge-${layer.id}`}
          initial={{ opacity: 0, width: 0, scale: 0.7 }}
          animate={{ opacity: 1, width: 22, scale: 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className="h-7 rounded-[5px] bg-white/95 border border-black/25 shrink-0 shadow-inner"
          title="Masker lapisan aktif"
        />
      )}
    </>
  );
}
