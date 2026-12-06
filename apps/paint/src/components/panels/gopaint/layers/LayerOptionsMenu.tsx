import { createPortal } from 'react-dom';
import { motion } from '../../../../data/gopaint/motionBridge';
import { Check } from 'lucide-react';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { LayerItem } from '../../../../types/gopaint/studio';

interface LayerOptionsMenuProps {
  layer: LayerItem;
  canMergeDown: boolean;
  canClipDown: boolean;
  hasCopiedLayer: boolean;
  onRename: () => void;
  onSelectPixels: () => void;
  onClear: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onMergeDown: () => void;
  onToggleClippingMask: () => void;
  onToggleReference: () => void;
  onToggleMask: () => void;
  onToggleAlphaLock: () => void;
  onClose: () => void;
}

interface MenuEntry {
  id: string;
  label: string;
  disabled?: boolean;
  active?: boolean;
  isToggle?: boolean;
  onClick: () => void;
}

export function LayerOptionsMenu({
  layer,
  canMergeDown,
  canClipDown,
  hasCopiedLayer,
  onRename,
  onSelectPixels,
  onClear,
  onCopy,
  onPaste,
  onMergeDown,
  onToggleClippingMask,
  onToggleReference,
  onToggleMask,
  onToggleAlphaLock,
  onClose,
}: LayerOptionsMenuProps) {
  const entries: MenuEntry[] = [
    { id: 'rename', label: 'Ganti nama', onClick: onRename },
    { id: 'select', label: 'Pilih konten', onClick: onSelectPixels },
    { id: 'clear', label: 'Bersihkan', onClick: onClear },
    { id: 'copy', label: 'Salin', onClick: onCopy },
    { id: 'paste', label: 'Tempel', disabled: !hasCopiedLayer, onClick: onPaste },
    {
      id: 'merge',
      label: 'Gabungkan ke bawah',
      disabled: !canMergeDown,
      onClick: onMergeDown,
    },
    {
      id: 'clip',
      label: 'Kelompokkan ke bawah',
      disabled: !canClipDown && !layer.clippingMask,
      active: Boolean(layer.clippingMask),
      isToggle: true,
      onClick: onToggleClippingMask,
    },
    {
      id: 'ref',
      label: 'Referensi',
      active: Boolean(layer.isReference),
      isToggle: true,
      onClick: onToggleReference,
    },
    {
      id: 'mask',
      label: 'Masker',
      active: Boolean(layer.hasMask),
      isToggle: true,
      onClick: onToggleMask,
    },
    {
      id: 'alpha',
      label: 'Kunci alfa',
      active: Boolean(layer.alphaLock),
      isToggle: true,
      onClick: onToggleAlphaLock,
    },
  ];

  const content = (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 sm:hidden"
      />
      <motion.aside
        data-testid="layer-options-menu"
        role="menu"
        aria-label={`Opsi lapisan ${layer.name}`}
        initial={{ opacity: 0, x: 14, scale: 0.94 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 12, scale: 0.94, transition: { duration: 0.13 } }}
        transition={SPRING_POPOVER}
        style={{ transformOrigin: 'top right' }}
        className="fixed top-[66px] right-3.5 sm:right-[344px] z-40 w-[198px] sm:w-[196px] rounded-[16px] studio-chrome shadow-[0_22px_52px_rgba(0,0,0,0.52)] py-1.5 px-1.5"
      >
        <div className="flex flex-col gap-0.5 max-h-[410px] overflow-y-auto no-scrollbar">
          {entries.map((entry) => (
            <motion.button
              key={entry.id}
              type="button"
              role={entry.isToggle ? 'menuitemcheckbox' : 'menuitem'}
              aria-checked={entry.isToggle ? entry.active : undefined}
              disabled={entry.disabled}
              whileTap={entry.disabled ? undefined : { scale: 0.97 }}
              onClick={entry.onClick}
              className={`flex items-center justify-between gap-2 px-3 py-[7px] rounded-xl text-[12.5px] leading-tight text-left transition-colors ${
                entry.disabled
                  ? 'text-white/28 cursor-not-allowed'
                  : entry.active
                  ? 'bg-[var(--accent-soft)] text-[#60A5FA] font-medium cursor-pointer'
                  : 'text-[var(--text-primary)] hover:bg-white/10 cursor-pointer'
              }`}
            >
              <span className="truncate">{entry.label}</span>
              {entry.active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            </motion.button>
          ))}
        </div>
      </motion.aside>
    </>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
