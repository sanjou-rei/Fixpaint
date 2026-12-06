import { motion } from '../../../../data/gopaint/motionBridge';
import { FolderPlus, ListChecks, Merge, Plus, Trash2 } from 'lucide-react';

interface LayersPanelHeaderProps {
  isMultiSelect: boolean;
  selectedCount: number;
  onAddLayer: () => void;
  onToggleMulti: () => void;
}

export function LayersPanelHeader({
  isMultiSelect,
  selectedCount,
  onAddLayer,
  onToggleMulti,
}: LayersPanelHeaderProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
      <h2 className="text-[15px] font-semibold tracking-tight">
        {isMultiSelect ? `Dipilih (${selectedCount})` : 'Lapisan'}
      </h2>
      <div className="flex items-center gap-1">
        {!isMultiSelect && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={onAddLayer}
            aria-label="Tambah lapisan baru"
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/10 text-white/90 hover:text-white cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          </motion.button>
        )}
        <motion.button
          type="button"
          whileTap={{ scale: 0.86 }}
          onClick={onToggleMulti}
          aria-label={isMultiSelect ? 'Selesai pilih banyak' : 'Pilih banyak lapisan'}
          aria-pressed={isMultiSelect}
          className={`flex items-center justify-center h-8 rounded-lg transition-colors cursor-pointer ${
            isMultiSelect
              ? 'px-2.5 bg-[var(--accent)] text-white text-[12px] font-medium'
              : 'w-8 text-[var(--text-secondary)] hover:bg-white/10 hover:text-white'
          }`}
        >
          {isMultiSelect ? (
            <span>Selesai</span>
          ) : (
            <ListChecks className="w-[17px] h-[17px]" aria-hidden="true" />
          )}
        </motion.button>
      </div>
    </div>
  );
}

interface LayersMultiSelectBarProps {
  selectedCount: number;
  onGroup: () => void;
  onMerge: () => void;
  onDelete: () => void;
}

export function LayersMultiSelectBar({
  selectedCount,
  onGroup,
  onMerge,
  onDelete,
}: LayersMultiSelectBarProps) {
  return (
    <motion.div
      data-testid="layers-multi-bar"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className="overflow-hidden border-t border-white/8 bg-[#1D1D20]"
    >
      <div className="grid grid-cols-3 gap-1.5 p-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          disabled={selectedCount === 0}
          onClick={onGroup}
          className="flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium text-[var(--text-secondary)] hover:bg-white/10 hover:text-white disabled:opacity-35 cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" aria-hidden="true" />
          <span>Grup</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          disabled={selectedCount < 2}
          onClick={onMerge}
          className="flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium text-[var(--text-secondary)] hover:bg-white/10 hover:text-white disabled:opacity-35 cursor-pointer"
        >
          <Merge className="w-4 h-4" aria-hidden="true" />
          <span>Gabung</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          disabled={selectedCount === 0}
          onClick={onDelete}
          className="flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium text-[#FF6B63] hover:bg-[#FF453A]/15 disabled:opacity-35 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Hapus</span>
        </motion.button>
      </div>
    </motion.div>
  );
}
