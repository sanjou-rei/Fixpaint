import React, { useState } from 'react';
import { motion } from 'motion-react/react';
import { Anchor, Check, Copy, CornerDownRight, Lock, MoreHorizontal, Paperclip, SlidersHorizontal, Trash2, Unlock } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_CIRCLE, SPRING_POPOVER } from '../../data/motionPresets';
import type { PaintLayer } from '../../types/layerTypes';

export interface LayerRowProps {
  layer: PaintLayer;
  isActive: boolean;
  thumbnailUrl?: string | null;
  forceRename?: boolean;
  onSelect: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onOpenOptions?: () => void;
  onDuplicate?: (id: string) => void;
  onToggleAlphaLock?: (id: string) => void;
  onDelete?: (id: string) => void;
  onRename?: (id: string, name: string) => void;
}

const CHECKER_BG: React.CSSProperties = {
  backgroundColor: '#2a2a2e',
  backgroundImage:
    'linear-gradient(45deg, #3a3a40 25%, transparent 25%), linear-gradient(-45deg, #3a3a40 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3a3a40 75%), linear-gradient(-45deg, transparent 75%, #3a3a40 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
};

export const LayerRow: React.FC<LayerRowProps> = ({
  layer, isActive, thumbnailUrl, forceRename = false,
  onSelect, onToggleVisible, onOpenOptions, onDuplicate, onToggleAlphaLock, onDelete, onRename,
}) => {
  const [editing, setEditing] = useState(forceRename);
  const [swiped, setSwiped] = useState(false);
  const [draftName, setDraftName] = useState(layer.name);
  const startXRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (forceRename) { setDraftName(layer.name); setEditing(true); }
  }, [forceRename, layer.name]);

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== layer.name) onRename?.(layer.id, trimmed);
    else setDraftName(layer.name);
  };

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '12px', marginLeft: layer.clipToBelow ? '14px' : '0' }}>
      {swiped && (
        <div
          aria-label={`Swipe actions ${layer.name}`}
          style={{ position: 'absolute', inset: '0 0 0 auto', width: '116px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', paddingRight: '6px' }}
        >
          {onDuplicate && (
            <motion.button type="button" aria-label={`Duplikat ${layer.name}`} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING_CIRCLE} whileTap={{ scale: 0.85 }} onClick={() => { onDuplicate(layer.id); setSwiped(false); }} style={{ width: '30px', height: '30px', borderRadius: '50%', border: 'none', backgroundColor: '#32C759', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Copy size={13} />
            </motion.button>
          )}
          {onToggleAlphaLock && (
            <motion.button type="button" aria-label={`Kunci ${layer.name}`} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...SPRING_CIRCLE, delay: 0.03 }} whileTap={{ scale: 0.85 }} onClick={() => { onToggleAlphaLock(layer.id); setSwiped(false); }} style={{ width: '30px', height: '30px', borderRadius: '50%', border: 'none', backgroundColor: '#0A84FF', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              {layer.alphaLock ? <Unlock size={13} /> : <Lock size={13} />}
            </motion.button>
          )}
          {onDelete && (
            <motion.button type="button" aria-label={`Hapus ${layer.name}`} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...SPRING_CIRCLE, delay: 0.06 }} whileTap={{ scale: 0.85 }} onClick={() => { onDelete(layer.id); setSwiped(false); }} style={{ width: '30px', height: '30px', borderRadius: '50%', border: 'none', backgroundColor: '#FF453A', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Trash2 size={13} />
            </motion.button>
          )}
        </div>
      )}

      <motion.div
        role="listitem"
        animate={{ x: swiped ? -118 : 0 }}
        transition={SPRING_POPOVER}
        onPointerDown={(e) => { startXRef.current = e.clientX; }}
        onPointerUp={(e) => {
          if (startXRef.current !== null) {
            const dx = e.clientX - startXRef.current;
            if (dx < -34) setSwiped(true);
            else if (dx > 28) setSwiped(false);
          }
          startXRef.current = null;
        }}
        style={{
          position: 'relative', display: 'flex', alignItems: 'center', gap: '7px', height: '50px', padding: '0 8px',
          borderRadius: '12px', backgroundColor: isActive ? '#0A84FF' : '#2c2c30',
          border: isActive ? '1px solid rgba(255,255,255,0.28)' : '1px solid rgba(255,255,255,0.05)',
          opacity: layer.visible ? 1 : 0.52, boxSizing: 'border-box',
        }}
      >
        {layer.clipToBelow && <CornerDownRight size={12} style={{ color: isActive ? '#e0f2fe' : '#60a5fa', flexShrink: 0 }} />}

        <button
          type="button"
          aria-label={`Select layer ${layer.name}`}
          aria-pressed={isActive}
          onClick={() => (swiped ? setSwiped(false) : onSelect(layer.id))}
          onDoubleClick={() => { if (onRename) { setDraftName(layer.name); setEditing(true); } }}
          style={{
            flex: 1, minWidth: 0, height: '40px', border: 'none', padding: 0, background: 'transparent',
            display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', textAlign: 'left', fontFamily: DESIGN_TOKENS.typography.fontSans,
          }}
        >
          <span aria-hidden="true" style={{ width: '44px', height: '32px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.2)', overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...CHECKER_BG }}>
            {thumbnailUrl ? <img src={thumbnailUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} /> : null}
          </span>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {editing ? (
              <input
                value={draftName} autoFocus onChange={(e) => setDraftName(e.target.value)} onBlur={commitRename}
                onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); else if (e.key === 'Escape') { setEditing(false); setDraftName(layer.name); } }}
                onClick={(e) => e.stopPropagation()}
                style={{ width: '100%', height: '22px', padding: '0 6px', borderRadius: '5px', border: '1px solid #fff', backgroundColor: '#18181b', color: '#fff', fontSize: '12px', outline: 'none' }}
              />
            ) : (
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{layer.name}</span>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: isActive ? 'rgba(255,255,255,0.85)' : '#a1a1aa', fontFamily: DESIGN_TOKENS.typography.fontMono }}>
              <span>{layer.blendMode}</span>
              <span>· {Math.round(layer.opacity * 100)}%</span>
              {layer.isReference && <Anchor size={10} />}
              {layer.clipToBelow && <Paperclip size={10} />}
              {layer.alphaLock && <Lock size={10} />}
            </span>
          </span>
        </button>

        {isActive && onOpenOptions && (
          <button type="button" aria-label={`Opsi ${layer.name}`} title="Menu Opsi Lapisan" onClick={onOpenOptions} style={{ width: '24px', height: '24px', borderRadius: '6px', border: 'none', backgroundColor: 'rgba(255,255,255,0.18)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 }}>
            <SlidersHorizontal size={12} />
          </button>
        )}

        <button type="button" aria-label={`Tindakan cepat ${layer.name}`} title="Aksi cepat" onClick={() => setSwiped((s) => !s)} style={{ width: '20px', height: '24px', border: 'none', background: 'transparent', color: isActive ? '#e0f2fe' : '#8e8e95', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 }}>
          <MoreHorizontal size={13} />
        </button>

        <button
          type="button"
          aria-label={layer.visible ? `Hide layer ${layer.name}` : `Show layer ${layer.name}`}
          aria-pressed={layer.visible}
          onClick={() => onToggleVisible(layer.id)}
          style={{
            width: '20px', height: '20px', borderRadius: '6px', padding: 0, cursor: 'pointer', flexShrink: 0,
            border: layer.visible ? 'none' : '1.5px solid rgba(255,255,255,0.45)',
            backgroundColor: layer.visible ? '#ffffff' : 'transparent',
            color: '#0A84FF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {layer.visible && <Check size={13} strokeWidth={3} />}
        </button>
      </motion.div>
    </div>
  );
};
