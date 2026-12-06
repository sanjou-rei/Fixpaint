import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { ALL_BLEND_MODES, type BlendMode } from '@studio/core';
import { Check, PenTool, Plus, SlidersHorizontal } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_POPOVER } from '../../data/motionPresets';
import type { LayerCompositor } from '../../services/layerCompositorService';
import type { LayerStack } from '../../services/layerStackService';
import { LayerRow } from '../ui/LayerRow';
import { Slider } from '../ui/Slider';
import { LayerOptionsMenu } from './LayerOptionsMenu';

export interface LayerDrawerPanelProps {
  layerStack: LayerStack;
  compositor?: LayerCompositor;
  backgroundVisible?: boolean;
  canvasFillHex?: string;
  onToggleBackground?: () => void;
  onChangeBackgroundHex?: (hex: string) => void;
  onDuplicateLayer?: (id: string) => void;
  onClearLayer?: (id: string) => void;
  onMergeDown?: (id: string) => void;
}

const BG_SWATCHES = ['#ffffff', '#f7f3e8', '#e2e8f0', '#242428', '#111827'];
const ICON_BTN: React.CSSProperties = {
  width: '28px', height: '28px', padding: 0, border: 'none', backgroundColor: 'rgba(255,255,255,0.08)',
  color: '#e4e4e7', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px',
};

export const LayerDrawerPanel: React.FC<LayerDrawerPanelProps> = ({
  layerStack, compositor, backgroundVisible = true, canvasFillHex = '#ffffff',
  onToggleBackground, onChangeBackgroundHex, onDuplicateLayer, onClearLayer, onMergeDown,
}) => {
  const [, setVersion] = useState(0);
  const [blendOpen, setBlendOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  useEffect(() => layerStack.subscribe(() => setVersion((v) => v + 1)), [layerStack]);

  const layersBottomFirst = layerStack.getLayers();
  const layersTopFirst = layerStack.getLayersTopFirst();
  const activeId = layerStack.getActiveLayerId();
  const activeLayer = layersBottomFirst.find((l) => l.id === activeId) ?? layersTopFirst[0] ?? null;
  const activeBottomIndex = activeLayer ? layersBottomFirst.findIndex((l) => l.id === activeLayer.id) : -1;

  const canDelete = Boolean(activeLayer && layersBottomFirst.length > 1);
  const canMoveUp = Boolean(activeLayer && activeBottomIndex < layersBottomFirst.length - 1);
  const canMoveDown = Boolean(activeLayer && activeBottomIndex > 0);

  return (
    <>
      <AnimatePresence>
        {optionsOpen && activeLayer && (
          <LayerOptionsMenu
            key={`layer-opts-${activeLayer.id}`}
            layer={activeLayer}
            canMergeDown={canMoveDown}
            canMoveUp={canMoveUp}
            canDelete={canDelete}
            onRename={() => setRenameId(activeLayer.id)}
            onClear={() => onClearLayer?.(activeLayer.id)}
            onDuplicate={() => (onDuplicateLayer ? onDuplicateLayer(activeLayer.id) : layerStack.duplicateLayer(activeLayer.id))}
            onMergeDown={() => onMergeDown?.(activeLayer.id)}
            onMoveUp={() => layerStack.moveLayer(activeLayer.id, activeBottomIndex + 1)}
            onMoveDown={() => layerStack.moveLayer(activeLayer.id, activeBottomIndex - 1)}
            onToggleClip={() => layerStack.updateLayer(activeLayer.id, { clipToBelow: !activeLayer.clipToBelow })}
            onToggleReference={() => layerStack.updateLayer(activeLayer.id, { isReference: !activeLayer.isReference })}
            onToggleAlphaLock={() => layerStack.updateLayer(activeLayer.id, { alphaLock: !activeLayer.alphaLock })}
            onDelete={() => { if (layersBottomFirst.length > 1) layerStack.removeLayer(activeLayer.id); }}
            onClose={() => setOptionsOpen(false)}
          />
        )}
      </AnimatePresence>

      <section aria-label="Layer Drawer" style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontFamily: DESIGN_TOKENS.typography.fontSans, color: '#f2f2f4' }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
          <span style={{ fontSize: '15px', fontWeight: 600 }}>Lapisan</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <button type="button" aria-label="Add raster layer" title="Tambah lapisan" style={ICON_BTN} onClick={() => layerStack.addLayer({ kind: 'raster' })}>
              <Plus size={16} strokeWidth={2} />
            </button>
            <button type="button" aria-label="Add vector layer" title="Tambah lapisan vektor" style={ICON_BTN} onClick={() => layerStack.addLayer({ kind: 'vector' })}>
              <PenTool size={13} strokeWidth={1.8} />
            </button>
            <button type="button" aria-label="Blend & Opacity Drawer" title="Mode paduan & Opasitas" aria-pressed={blendOpen} style={{ ...ICON_BTN, backgroundColor: blendOpen ? '#0A84FF' : 'rgba(255,255,255,0.08)' }} onClick={() => setBlendOpen((b) => !b)}>
              <SlidersHorizontal size={13} />
            </button>
          </div>
        </header>

        <AnimatePresence initial={false}>
          {blendOpen && activeLayer && (
            <motion.div
              key="blend-drawer"
              aria-label="Active layer inspector"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.14 } }}
              transition={SPRING_POPOVER}
              style={{ overflow: 'hidden' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px', borderRadius: '12px', backgroundColor: '#19191B', border: '1px solid rgba(255,255,255,0.08)' }}>
                <Slider label="Opasitas" min={0} max={100} step={1} unit="%" value={Math.round(activeLayer.opacity * 100)} onChange={(pct) => layerStack.updateLayer(activeLayer.id, { opacity: pct / 100 })} />
                <div role="listbox" aria-label="Blend Mode" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', maxHeight: '132px', overflowY: 'auto' }}>
                  {ALL_BLEND_MODES.map((mode: BlendMode) => {
                    const modeActive = activeLayer.blendMode === mode;
                    return (
                      <button
                        key={mode} type="button" role="option" aria-selected={modeActive}
                        onClick={() => layerStack.updateLayer(activeLayer.id, { blendMode: mode })}
                        style={{
                          height: '26px', padding: '0 8px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                          backgroundColor: modeActive ? '#0A84FF' : '#26262a', color: modeActive ? '#ffffff' : '#b8b8c0',
                          fontSize: '11px', fontWeight: modeActive ? 600 : 400, textAlign: 'left',
                        }}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div role="list" aria-label="Layer stack" style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '340px', overflowY: 'auto', paddingRight: '2px' }}>
          {layersTopFirst.map((layer) => {
            const isSelected = layer.id === activeLayer?.id;
            return (
              <LayerRow
                key={layer.id}
                layer={layer}
                isActive={isSelected}
                thumbnailUrl={compositor?.getThumbnail(layer.id) ?? null}
                forceRename={renameId === layer.id}
                onSelect={(id) => {
                  if (isSelected) setOptionsOpen((o) => !o);
                  else { layerStack.setActiveLayer(id); setOptionsOpen(false); }
                }}
                onOpenOptions={() => setOptionsOpen((o) => !o)}
                onToggleVisible={(id) => {
                  const target = layersBottomFirst.find((l) => l.id === id);
                  if (target) layerStack.updateLayer(id, { visible: !target.visible });
                }}
                onDuplicate={(id) => (onDuplicateLayer ? onDuplicateLayer(id) : layerStack.duplicateLayer(id))}
                onToggleAlphaLock={(id) => {
                  const target = layersBottomFirst.find((l) => l.id === id);
                  if (target) layerStack.updateLayer(id, { alphaLock: !target.alphaLock });
                }}
                onDelete={(id) => { if (layersBottomFirst.length > 1) layerStack.removeLayer(id); }}
                onRename={(id, name) => { setRenameId(null); layerStack.renameLayer(id, name); }}
              />
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 8px', borderRadius: '11px', backgroundColor: '#2c2c30', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '36px', height: '26px', borderRadius: '5px', backgroundColor: backgroundVisible ? canvasFillHex : 'transparent', border: '1px solid rgba(255,255,255,0.22)' }} />
            <span style={{ fontSize: '12px', fontWeight: 500, color: backgroundVisible ? '#f2f2f4' : '#71717a' }}>Latar belakang</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            {BG_SWATCHES.map((hex) => (
              <button
                key={hex} type="button" aria-label={`Latar ${hex}`} onClick={() => onChangeBackgroundHex?.(hex)}
                style={{ width: '14px', height: '14px', borderRadius: '50%', padding: 0, cursor: 'pointer', backgroundColor: hex, border: canvasFillHex.toLowerCase() === hex ? '2px solid #0A84FF' : '1px solid rgba(255,255,255,0.24)' }}
              />
            ))}
            <button
              type="button" aria-label={backgroundVisible ? 'Sembunyikan Warna Latar' : 'Tampilkan Warna Latar'} aria-pressed={backgroundVisible}
              onClick={onToggleBackground}
              style={{ width: '20px', height: '20px', borderRadius: '6px', padding: 0, cursor: 'pointer', border: backgroundVisible ? 'none' : '1.5px solid rgba(255,255,255,0.45)', backgroundColor: backgroundVisible ? '#ffffff' : 'transparent', color: '#0A84FF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {backgroundVisible && <Check size={13} strokeWidth={3} />}
            </button>
          </div>
        </div>
      </section>
    </>
  );
};
