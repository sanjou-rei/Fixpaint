import React from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion-react/react';
import { Check } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_POPOVER } from '../../data/motionPresets';
import type { PaintLayer } from '../../types/layerTypes';

export interface LayerOptionsMenuProps {
  layer: PaintLayer;
  canMergeDown: boolean;
  canMoveUp: boolean;
  canDelete: boolean;
  onRename: () => void;
  onClear: () => void;
  onDuplicate: () => void;
  onMergeDown: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleClip: () => void;
  onToggleReference: () => void;
  onToggleAlphaLock: () => void;
  onDelete: () => void;
  onClose: () => void;
}

interface MenuEntry {
  id: string;
  label: string;
  disabled?: boolean;
  active?: boolean;
  isToggle?: boolean;
  danger?: boolean;
  onClick: () => void;
}

export const LayerOptionsMenu: React.FC<LayerOptionsMenuProps> = ({
  layer, canMergeDown, canMoveUp, canDelete,
  onRename, onClear, onDuplicate, onMergeDown, onMoveUp, onMoveDown,
  onToggleClip, onToggleReference, onToggleAlphaLock, onDelete, onClose,
}) => {
  const entries: MenuEntry[] = [
    { id: 'rename', label: 'Ganti nama', onClick: () => { onRename(); onClose(); } },
    { id: 'clear', label: 'Bersihkan', onClick: () => { onClear(); onClose(); } },
    { id: 'dup', label: 'Duplikat', onClick: () => { onDuplicate(); onClose(); } },
    { id: 'merge', label: 'Gabungkan ke bawah', disabled: !canMergeDown, onClick: () => { onMergeDown(); onClose(); } },
    { id: 'up', label: 'Naikkan posisi', disabled: !canMoveUp, onClick: onMoveUp },
    { id: 'down', label: 'Turunkan posisi', disabled: !canMergeDown, onClick: onMoveDown },
    { id: 'clip', label: 'Kelompokkan ke bawah', active: layer.clipToBelow, isToggle: true, onClick: onToggleClip },
    { id: 'ref', label: 'Referensi', active: layer.isReference, isToggle: true, onClick: onToggleReference },
    { id: 'alpha', label: 'Kunci alfa', active: layer.alphaLock, isToggle: true, onClick: onToggleAlphaLock },
    { id: 'del', label: 'Hapus lapisan', disabled: !canDelete, danger: true, onClick: () => { onDelete(); onClose(); } },
  ];

  const menuNode = (
    <motion.aside
      data-testid="layer-options-menu"
      role="menu"
      aria-label={`Opsi lapisan ${layer.name}`}
      initial={{ opacity: 0, x: 14, scale: 0.94 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 12, scale: 0.94, transition: { duration: 0.13 } }}
      transition={SPRING_POPOVER}
      style={{
        position: 'fixed',
        top: '54px',
        right: '340px',
        width: '198px',
        zIndex: 45,
        borderRadius: '16px',
        backgroundColor: 'rgba(36, 36, 38, 0.95)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 22px 52px rgba(0, 0, 0, 0.52)',
        padding: '6px',
        transformOrigin: 'top right',
        fontFamily: DESIGN_TOKENS.typography.fontSans,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {entries.map((entry) => (
          <motion.button
            key={entry.id}
            type="button"
            role={entry.isToggle ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={entry.isToggle ? entry.active : undefined}
            disabled={entry.disabled}
            whileTap={entry.disabled ? undefined : { scale: 0.97 }}
            onClick={entry.onClick}
            style={{
              width: '100%',
              height: '32px',
              padding: '0 10px',
              borderRadius: '9px',
              border: entry.active ? '1px solid rgba(10, 132, 255, 0.45)' : '1px solid transparent',
              backgroundColor: entry.active ? 'rgba(10, 132, 255, 0.22)' : 'transparent',
              color: entry.disabled ? '#52525b' : entry.danger ? '#f87171' : entry.active ? '#60a5fa' : '#ececef',
              fontSize: '12px',
              fontWeight: entry.active ? 600 : 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              textAlign: 'left',
              cursor: entry.disabled ? 'default' : 'pointer',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.label}</span>
            {entry.isToggle && entry.active && <Check size={13} strokeWidth={2.4} color="#38bdf8" />}
          </motion.button>
        ))}
      </div>
    </motion.aside>
  );

  return typeof document !== 'undefined' ? createPortal(menuNode, document.body) : menuNode;
};
