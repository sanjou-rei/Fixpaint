import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { Check, Pencil, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { Popover } from '../ui/Popover';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { Toggle } from '../ui/Toggle';

type MenuTab = 'menu' | 'kanvas' | 'ekspor' | 'perincian';

const MENU_TABS: ReadonlyArray<{ id: MenuTab; label: string }> = [
  { id: 'menu', label: 'Menu' },
  { id: 'kanvas', label: 'Kanvas' },
  { id: 'ekspor', label: 'Ekspor' },
  { id: 'perincian', label: 'Perincian' },
];

const PAPER_PRESETS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#ffffff', label: 'Putih Kertas #ffffff' },
  { hex: '#f7f3e8', label: 'Krem Hangat #f7f3e8' },
  { hex: '#1c1d22', label: 'Studio Gelap #1c1d22' },
];

const FILTER_ITEMS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'hsl', label: 'Rona/Saturasi/Kecerahan' },
  { id: 'color-balance', label: 'Keseimbangan warna' },
  { id: 'curves', label: 'Kurva' },
  { id: 'invert', label: 'Inversi' },
  { id: 'gaussian-blur', label: 'Pengaburan Gaussian' },
  { id: 'sharpen', label: 'Ketajaman' },
  { id: 'liquify', label: 'Pencairan' },
];

const HAIRLINE = '1px solid rgba(255, 255, 255, 0.06)';

const BARE_CLOSE_BTN: React.CSSProperties = {
  width: '26px', height: '26px', border: 'none', backgroundColor: 'transparent',
  color: '#a1a1aa', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', flexShrink: 0, padding: 0,
};

const FLAT_ROW_BTN: React.CSSProperties = {
  width: '100%', minHeight: '38px', padding: '0 2px', border: 'none', backgroundColor: 'transparent',
  color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans, fontSize: '13px', fontWeight: 500,
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left', cursor: 'pointer',
};

export interface CanvasMenuPopoverProps {
  open: boolean;
  width: number;
  height: number;
  dpi: number;
  layerCount: number;
  canvasFillHex: string;
  subViewVisible: boolean;
  rulersActive: boolean;
  leftHanded: boolean;
  onToggleSubView: (next: boolean) => void;
  onToggleRulers: (next: boolean) => void;
  onOpenRulerBar: () => void;
  onToggleLeftHanded: (next: boolean) => void;
  onEnterFullscreen: () => void;
  onChangeCanvasPaper: (hex: string) => void;
  onDownloadCanvasPng: () => void;
  onOpenMannequin?: () => void;
  onOpenExportModal?: () => void;
  onClose: () => void;
}

export const CanvasMenuPopover: React.FC<CanvasMenuPopoverProps> = ({
  open, width, height, dpi, layerCount, canvasFillHex, subViewVisible, rulersActive, leftHanded,
  onToggleSubView, onToggleRulers, onOpenRulerBar, onToggleLeftHanded, onEnterFullscreen, onChangeCanvasPaper, onDownloadCanvasPng, onOpenMannequin, onOpenExportModal, onClose,
}) => {
  const [tab, setTab] = useState<MenuTab>('menu');

  return (
    <Popover open={open} title="Menu Kanvas & Perincian" anchor={leftHanded ? 'left' : 'top-right'} widthPx={340} hideHeader onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ flex: 1 }}>
          <SegmentedTabs tabs={MENU_TABS} activeId={tab} onChange={setTab} layoutId="menuTabPill" ariaLabel="Menu Kanvas" pillColor="#3E3E42" />
        </div>
        <button type="button" aria-label="Tutup menu kanvas" onClick={onClose} style={BARE_CLOSE_BTN}>
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {tab === 'menu' && (
        <motion.div key="menu" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '4px 0', borderBottom: HAIRLINE }}>
            <Toggle compact label="Referensi" checked={subViewVisible} onChange={onToggleSubView} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 0', borderBottom: HAIRLINE }}>
            <div style={{ flex: 1 }}>
              <Toggle compact label="Garis panduan" checked={rulersActive} onChange={onToggleRulers} />
            </div>
            <button
              type="button"
              onClick={onOpenRulerBar}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', border: 'none', backgroundColor: 'transparent', color: '#60a5fa', fontSize: '12px', fontWeight: 500, cursor: 'pointer', padding: '4px 2px' }}
            >
              <Pencil size={12} />
              <span>Edit</span>
            </button>
          </div>
          <div style={{ padding: '4px 0', borderBottom: HAIRLINE }}>
            <Toggle compact label="Mode Kidal" checked={leftHanded} onChange={onToggleLeftHanded} />
          </div>
          {onOpenMannequin && (
            <button type="button" onClick={onOpenMannequin} style={{ ...FLAT_ROW_BTN, borderBottom: HAIRLINE }}>
              <span>Manekin 3D & Pose (S08)</span>
            </button>
          )}
          <button type="button" onClick={onEnterFullscreen} style={FLAT_ROW_BTN}><span>Layar Penuh 4-Jari</span></button>
        </motion.div>
      )}

      {tab === 'kanvas' && (
        <motion.div key="kanvas" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '11.5px', color: '#9e9ea4', fontWeight: 500, paddingBottom: '6px' }}>Latar Belakang Kertas</span>
          {PAPER_PRESETS.map((paper, idx) => {
            const active = canvasFillHex.toLowerCase() === paper.hex;
            return (
              <button
                key={paper.hex}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeCanvasPaper(paper.hex)}
                style={{ ...FLAT_ROW_BTN, borderTop: idx > 0 ? HAIRLINE : 'none', color: active ? '#ffffff' : '#d4d4d8' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ width: '18px', height: '18px', borderRadius: '4px', backgroundColor: paper.hex, border: '1px solid rgba(255,255,255,0.2)' }} />
                  {paper.label}
                </span>
                {active && <Check size={15} color="#2b6ff7" />}
              </button>
            );
          })}
        </motion.div>
      )}

      {tab === 'ekspor' && (
        <motion.div key="ekspor" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: HAIRLINE, fontSize: '11.5px', color: '#9e9ea4' }}>
            <span>Format Ekspor & Bridge</span>
            <span style={{ fontFamily: DESIGN_TOKENS.typography.fontMono, color: '#d4d4d8' }}>{width}×{height}</span>
          </div>
          <button type="button" onClick={onDownloadCanvasPng} style={FLAT_ROW_BTN}><span>Unduh PNG Cepat</span></button>
          {onOpenExportModal && (
            <button type="button" onClick={onOpenExportModal} style={{ ...FLAT_ROW_BTN, borderTop: HAIRLINE, color: '#60a5fa' }}>
              <span>Ekspor Penuh & Send to Motion (S10)</span>
            </button>
          )}
        </motion.div>
      )}

      {tab === 'perincian' && (
        <motion.div key="perincian" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column', fontSize: '12.5px' }}>
          {[
            { k: 'Ukuran kanvas', v: `${width} × ${height} px` },
            { k: 'DPI', v: `${dpi} dpi` },
            { k: 'Lapisan', v: `${layerCount} / 258` },
            { k: 'Profil warna', v: 'Display P3' },
          ].map((row, idx) => (
            <div key={row.k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '34px', borderTop: idx > 0 ? HAIRLINE : 'none' }}>
              <span style={{ color: '#9e9ea4' }}>{row.k}</span>
              <span style={{ fontFamily: DESIGN_TOKENS.typography.fontMono, fontWeight: 500, color: '#f2f2f4' }}>{row.v}</span>
            </div>
          ))}
        </motion.div>
      )}
      </AnimatePresence>
    </Popover>
  );
};

export interface FilterListPopoverProps {
  open: boolean;
  leftHanded?: boolean;
  onSelectFilter?: (filterId: string) => void;
  onClose: () => void;
}

export const FilterListPopover: React.FC<FilterListPopoverProps> = ({ open, leftHanded = false, onSelectFilter, onClose }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <Popover open={open} title="Penyesuaian & Filter" anchor={leftHanded ? 'left' : 'top-right'} widthPx={236} hideHeader onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <span style={{ fontSize: '14px', fontWeight: 600, color: '#f2f2f4' }}>Penyesuaian</span>
        <button type="button" aria-label="Tutup daftar filter" onClick={onClose} style={BARE_CLOSE_BTN}>
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {FILTER_ITEMS.map((item, idx) => {
          const isActive = selectedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => { setSelectedId(item.id); onSelectFilter?.(item.id); }}
              style={{
                ...FLAT_ROW_BTN, minHeight: '36px', borderTop: idx > 0 ? HAIRLINE : 'none',
                color: isActive ? '#60a5fa' : '#e4e4e7', fontWeight: isActive ? 600 : 400,
              }}
            >
              <span>{item.label}</span>
              {isActive && <Check size={14} color="#2b6ff7" />}
            </button>
          );
        })}
      </div>
    </Popover>
  );
};
