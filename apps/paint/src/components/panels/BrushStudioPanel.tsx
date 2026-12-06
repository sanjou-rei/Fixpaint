import React, { useMemo, useRef, useState } from 'react';
import {
  Clock, Download, Droplet, Eraser, Hand, PenTool, Plus, SlidersHorizontal, Sparkles, Star, Upload,
} from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { exportBrushPresetJson, importBrushPresetJson } from '../../services/brushEngineService';
import { parseMybBrush } from '../../services/mybParserService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import { BrushStrokePreview } from '../ui/BrushStrokePreview';

export type BrushCategoryFilter = 'recent' | 'favorite' | 'all' | BrushPreset['category'];

export interface BrushStudioPanelProps {
  presets: ReadonlyArray<BrushPreset>;
  activePreset: BrushPreset;
  importedTipsCount?: number;
  onSelectPreset: (presetId: string) => void;
  onOpenFullEditor?: () => void;
  onImportAbrFile: (buffer: ArrayBuffer) => AbrBrushTip[];
  onImportPresetJson?: (preset: BrushPreset) => void;
}

const CATEGORIES: ReadonlyArray<{ id: BrushCategoryFilter; label: string; icon: React.ReactNode }> = [
  { id: 'recent', label: 'Terakhir', icon: <Clock size={12} strokeWidth={1.7} /> },
  { id: 'favorite', label: 'Favorit', icon: <Star size={12} strokeWidth={1.7} /> },
  { id: 'all', label: 'Semua', icon: <Sparkles size={12} strokeWidth={1.7} /> },
  { id: 'pen', label: 'Line art', icon: <PenTool size={12} strokeWidth={1.7} /> },
  { id: 'pencil', label: 'Sketsa', icon: <Eraser size={12} strokeWidth={1.7} /> },
  { id: 'watercolor', label: 'Cat air', icon: <Droplet size={12} strokeWidth={1.7} /> },
  { id: 'ink', label: 'Penintaan', icon: <Hand size={12} strokeWidth={1.7} /> },
  { id: 'airbrush', label: 'Airbrush', icon: <Sparkles size={12} strokeWidth={1.7} /> },
  { id: 'effect', label: 'Efek', icon: <Star size={12} strokeWidth={1.7} /> },
  { id: 'imported', label: 'Impor', icon: <Upload size={12} strokeWidth={1.7} /> },
];

const BARE_ICON_BTN: React.CSSProperties = {
  width: '26px',
  height: '26px',
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: '#d4d4d8',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  borderRadius: '6px',
};

export const BrushStudioPanel: React.FC<BrushStudioPanelProps> = ({
  presets, activePreset, importedTipsCount = 0, onSelectPreset, onOpenFullEditor, onImportAbrFile, onImportPresetJson,
}) => {
  const [category, setCategory] = useState<BrushCategoryFilter>('recent');
  const [recentIds, setRecentIds] = useState<string[]>(() => presets.slice(0, 10).map((p) => p.id));
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const abrInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const selectAndRecord = (id: string) => {
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 14));
    onSelectPreset(id);
  };

  const visiblePresets = useMemo(() => {
    if (category === 'recent') {
      const matched = recentIds
        .map((id) => presets.find((p) => p.id === id))
        .filter((p): p is BrushPreset => Boolean(p));
      return matched.length > 0 ? matched : presets;
    }
    if (category === 'favorite') return presets.filter((p) => favorites[p.id]);
    if (category === 'all') return presets;
    return presets.filter((p) => p.category === category);
  }, [presets, category, recentIds, favorites]);

  const handleAbrChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const tips = onImportAbrFile(await file.arrayBuffer());
      setStatusMsg(`Impor ${tips.length} tip dari ${file.name}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal membaca file .abr');
    }
    e.target.value = '';
  };

  const handleJsonChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawText = await file.text();
      const preset = file.name.toLowerCase().endsWith('.myb')
        ? parseMybBrush(rawText, { displayName: file.name.replace(/\.myb$/i, '') })
        : importBrushPresetJson(rawText);
      onImportPresetJson?.(preset);
      selectAndRecord(preset.id);
      setStatusMsg(`Impor kuas "${preset.name}"`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'JSON preset tidak valid');
    }
    e.target.value = '';
  };

  const handleExportJson = () => {
    const blob = new Blob([exportBrushPresetJson(activePreset)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePreset.id}.brush.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Ekspor ${activePreset.id}.brush.json`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans }}>
      <input ref={abrInputRef} type="file" accept=".abr" aria-label="Import ABR file" style={{ display: 'none' }} onChange={handleAbrChange} />
      <input ref={jsonInputRef} type="file" accept=".myb,.json,application/json" aria-label="Import Brush JSON file" style={{ display: 'none' }} onChange={handleJsonChange} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#f2f2f4' }}>Kuas</h3>
          {importedTipsCount > 0 && (
            <span style={{ fontSize: '10.5px', color: '#9a9aa0', fontFamily: DESIGN_TOKENS.typography.fontMono }}>{importedTipsCount} tip</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          <button type="button" aria-label="Impor .abr" title="Impor .abr" style={BARE_ICON_BTN} onClick={() => abrInputRef.current?.click()}>
            <Upload size={15} strokeWidth={1.7} />
          </button>
          <button type="button" aria-label="Ekspor JSON" title="Ekspor JSON" style={BARE_ICON_BTN} onClick={handleExportJson}>
            <Download size={15} strokeWidth={1.7} />
          </button>
          {onImportPresetJson && (
            <button type="button" aria-label="Impor JSON" title="Impor JSON" style={BARE_ICON_BTN} onClick={() => jsonInputRef.current?.click()}>
              <Plus size={16} strokeWidth={1.75} />
            </button>
          )}
          <button type="button" aria-label="Edit kuas" title="Edit kuas" style={BARE_ICON_BTN} onClick={() => onOpenFullEditor?.()}>
            <SlidersHorizontal size={15} strokeWidth={1.7} />
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '94px 1fr', gap: '8px', height: 'calc(100vh - 150px)', maxHeight: '560px' }}>
        <nav aria-label="Kategori kuas" className="studio-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto', paddingRight: '2px' }}>
          {CATEGORIES.map((cat) => {
            const isActive = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setCategory(cat.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px', width: '100%', minHeight: '30px', padding: '0 8px',
                  borderRadius: '7px', border: 'none', backgroundColor: isActive ? '#343438' : 'transparent',
                  color: isActive ? '#ffffff' : '#9a9aa0', fontSize: '11.5px', fontWeight: isActive ? 600 : 500,
                  textAlign: 'left', cursor: 'pointer',
                }}
              >
                <span style={{ display: 'inline-flex', flexShrink: 0, opacity: isActive ? 1 : 0.72 }}>{cat.icon}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.label}</span>
              </button>
            );
          })}
        </nav>

        <div role="list" aria-label="Brush presets" className="studio-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto', paddingRight: '2px' }}>
          {visiblePresets.length === 0 ? (
            <div style={{ padding: '16px 10px', borderRadius: '7px', backgroundColor: '#2c2c2e', color: '#8e8e93', fontSize: '11.5px', textAlign: 'center' }}>
              Belum ada kuas di kategori ini.
            </div>
          ) : (
            visiblePresets.map((preset) => {
              const isSelected = preset.id === activePreset.id;
              const isStarred = Boolean(favorites[preset.id]);
              return (
                <div
                  key={preset.id}
                  role="listitem"
                  style={{
                    position: 'relative', height: '54px', flexShrink: 0, boxSizing: 'border-box', borderRadius: '10px',
                    backgroundColor: isSelected ? 'rgba(10, 132, 255, 0.16)' : '#2c2c2e',
                    border: isSelected ? '1.5px solid #0A84FF' : '1px solid transparent',
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Select brush ${preset.name}`}
                    onClick={() => (isSelected ? onOpenFullEditor?.() : selectAndRecord(preset.id))}
                    style={{
                      display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%',
                      padding: '5px 8px 3px', borderRadius: '6px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ fontSize: '10.5px', lineHeight: 1.1, fontWeight: 500, color: '#b8b8be', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: 'calc(100% - 20px)' }}>
                      {preset.name}
                    </span>
                    <div style={{ width: '100%', height: '30px', display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
                      <BrushStrokePreview preset={preset} color={isSelected ? '#ffffff' : '#e4e4e7'} />
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Favorit ${preset.name}`}
                    aria-pressed={isStarred}
                    onClick={() => setFavorites((prev) => ({ ...prev, [preset.id]: !prev[preset.id] }))}
                    style={{
                      position: 'absolute', top: '4px', right: '4px', width: '20px', height: '20px', padding: 0,
                      border: 'none', background: 'transparent', color: isStarred ? '#f59e0b' : '#68686e',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                    }}
                  >
                    <Star size={12} strokeWidth={1.7} fill={isStarred ? '#f59e0b' : 'none'} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {statusMsg && <span style={{ fontSize: '11px', color: '#8ab4ff' }}>{statusMsg}</span>}
    </div>
  );
};
