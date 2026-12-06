import React, { useMemo, useState } from 'react';
import { Check, Redo2, RotateCcw, Undo2, X } from 'lucide-react';
import { BUILTIN_BRUSH_TIPS, BUILTIN_GRAIN_TEXTURES } from '../../data/brushTipAssets';
import { DEFAULT_BRUSH_PRESETS } from '../../data/defaultBrushPresets';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { resolveExpertBrushConfig } from '../../services/brushDynamicsService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import { BrushScratchpadCanvas } from '../ui/BrushScratchpadCanvas';
import { BrushEditorTabsA, type LeftEditorTabId } from './BrushEditorTabsA';
import { BrushEditorTabsB, type RightEditorTabId } from './BrushEditorTabsB';

export interface BrushEditorModalProps {
  open: boolean;
  preset: BrushPreset;
  extraTips?: ReadonlyArray<AbrBrushTip>;
  forceFadeStartPct: number;
  forceFadeEndPct: number;
  onChangePatch: (patch: Partial<BrushPreset>) => void;
  onChangeFadeStart: (pct: number) => void;
  onChangeFadeEnd: (pct: number) => void;
  onImportAbrFile?: (buffer: ArrayBuffer) => AbrBrushTip[];
  onImportMybPreset?: (preset: BrushPreset) => void;
  onClose: () => void;
}

type EditorTabId = LeftEditorTabId | RightEditorTabId;

const TAB_ITEMS: ReadonlyArray<{ id: EditorTabId; label: string }> = [
  { id: 'stroke', label: 'Goresan' },
  { id: 'shape', label: 'Bentuk' },
  { id: 'grain', label: 'Tekstur' },
  { id: 'rendering', label: 'Perenderan' },
  { id: 'wet', label: 'Campuran basah' },
  { id: 'color', label: 'Dinamika warna' },
  { id: 'pencil', label: 'M-Pencil' },
  { id: 'dual', label: 'Kuas efek ganda' },
  { id: 'general', label: 'Umum' },
  { id: 'about', label: 'Tentang kuas ini' },
];

const BARE_BTN: React.CSSProperties = {
  width: '32px', height: '32px', padding: 0, border: 'none', background: 'transparent',
  color: '#e4e4e7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

export const BrushEditorModal: React.FC<BrushEditorModalProps> = ({
  open, preset, extraTips = [], forceFadeStartPct, forceFadeEndPct,
  onChangePatch, onChangeFadeStart, onChangeFadeEnd, onImportAbrFile, onImportMybPreset, onClose,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTabId>('stroke');
  const [dirty, setDirty] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [history, setHistory] = useState<BrushPreset[]>([]);
  const [redoList, setRedoList] = useState<BrushPreset[]>([]);
  const [resetPoint, setResetPoint] = useState<BrushPreset | null>(null);

  const allTips = useMemo(() => {
    const map = new Map<string, AbrBrushTip>();
    for (const t of [...BUILTIN_BRUSH_TIPS, ...BUILTIN_GRAIN_TEXTURES, ...extraTips]) map.set(t.id, t);
    return map;
  }, [extraTips]);

  const tipList = useMemo(() => [...BUILTIN_BRUSH_TIPS, ...extraTips], [extraTips]);
  const exp = useMemo(() => resolveExpertBrushConfig(preset), [preset]);

  if (!open) return null;

  const applyPatch = (patch: Partial<BrushPreset>) => {
    setHistory((h) => [...h.slice(-19), preset]);
    setRedoList([]);
    setDirty(true);
    onChangePatch(patch);
  };

  const handleUndo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setRedoList((r) => [...r, preset]);
    onChangePatch(prev);
  };

  const handleRedo = () => {
    const next = redoList[redoList.length - 1];
    if (!next) return;
    setRedoList((r) => r.slice(0, -1));
    setHistory((h) => [...h, preset]);
    onChangePatch(next);
  };

  const handleReset = () => {
    const def = resetPoint ?? DEFAULT_BRUSH_PRESETS.find((p) => p.id === preset.id) ?? DEFAULT_BRUSH_PRESETS[0];
    applyPatch({ ...def, pressureCurve: [...def.pressureCurve], stabilizer: { ...def.stabilizer } });
    onChangeFadeStart(Math.round(def.stabilizer.forceFadeStart * 100));
    onChangeFadeEnd(Math.round(def.stabilizer.forceFadeEnd * 100));
  };

  const isLeftTab = (t: EditorTabId): t is LeftEditorTabId =>
    t === 'stroke' || t === 'shape' || t === 'grain' || t === 'rendering' || t === 'wet';

  return (
    <div role="dialog" aria-modal="true" aria-label={`Edit kuas ${preset.name}`} style={{ position: 'fixed', inset: 0, zIndex: 60, backgroundColor: '#252527', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans, display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: '54px', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button type="button" aria-label="Tutup Edit kuas" style={BARE_BTN} onClick={() => (dirty ? setConfirmOpen(true) : onClose())}><X size={19} strokeWidth={1.8} /></button>
          <span style={{ fontSize: '16px', fontWeight: 600, color: '#f2f2f4' }}>Edit kuas</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button type="button" aria-label="Urungkan perubahan parameter" style={{ ...BARE_BTN, opacity: history.length ? 1 : 0.38 }} onClick={handleUndo}><Undo2 size={17} strokeWidth={1.8} /></button>
          <button type="button" aria-label="Ulangi perubahan parameter" style={{ ...BARE_BTN, opacity: redoList.length ? 1 : 0.38 }} onClick={handleRedo}><Redo2 size={17} strokeWidth={1.8} /></button>
          <button type="button" aria-label="Reset parameter kuas" style={BARE_BTN} onClick={handleReset}><RotateCcw size={17} strokeWidth={1.8} /></button>
          <button type="button" aria-label="Simpan perubahan kuas" style={BARE_BTN} onClick={() => { setDirty(false); onClose(); }}><Check size={19} strokeWidth={2} /></button>
        </div>
      </header>

      <div role="tablist" aria-label="Bagian edit kuas" style={{ padding: '4px 24px 16px', display: 'flex', alignItems: 'center', gap: '10px', overflowX: 'auto', flexShrink: 0 }}>
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id} type="button" role="tab" aria-selected={isActive} onClick={() => setActiveTab(tab.id)}
              style={{
                height: '32px', padding: '0 16px', borderRadius: '9999px', border: 'none', whiteSpace: 'nowrap', cursor: 'pointer',
                backgroundColor: isActive ? '#2b74f8' : '#353538', color: isActive ? '#ffffff' : '#d4d4d8', fontSize: '12.5px', fontWeight: isActive ? 600 : 500,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '340px 1fr', gap: '26px', padding: '0 24px 22px' }}>
        <section aria-label="Parameter kuas" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '11px', paddingRight: '6px' }}>
          {isLeftTab(activeTab) ? (
            <BrushEditorTabsA activeTab={activeTab} preset={preset} exp={exp} tips={tipList} forceFadeStartPct={forceFadeStartPct} forceFadeEndPct={forceFadeEndPct} onChangePatch={applyPatch} onChangeFadeStart={onChangeFadeStart} onChangeFadeEnd={onChangeFadeEnd} onImportAbr={(buf) => onImportAbrFile?.(buf)} />
          ) : (
            <BrushEditorTabsB activeTab={activeTab} preset={preset} exp={exp} tips={tipList} onChangePatch={applyPatch} onImportMybPreset={onImportMybPreset} onSetResetPoint={() => setResetPoint(preset)} />
          )}
        </section>

        <BrushScratchpadCanvas preset={preset} tipMap={allTips} />
      </div>

      {confirmOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div role="alertdialog" aria-label="Simpan perubahan?" style={{ width: '286px', padding: '22px 20px 16px', borderRadius: '16px', backgroundColor: '#262628', textAlign: 'center', boxShadow: '0 16px 40px rgba(0,0,0,0.5)' }}>
            <div style={{ fontSize: '15px', fontWeight: 500, color: '#f2f2f4', marginBottom: '20px' }}>Simpan perubahan?</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr', alignItems: 'center' }}>
              <button type="button" onClick={() => { handleReset(); setDirty(false); setConfirmOpen(false); onClose(); }} style={{ border: 'none', background: 'transparent', color: '#4e8cff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', padding: '6px' }}>BATAL</button>
              <div style={{ height: '18px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
              <button type="button" onClick={() => { setDirty(false); setConfirmOpen(false); onClose(); }} style={{ border: 'none', background: 'transparent', color: '#4e8cff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', padding: '6px' }}>SIMPAN</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
