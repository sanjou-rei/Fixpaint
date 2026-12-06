import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { Pipette } from 'lucide-react';
import { DEFAULT_SWATCH_PALETTE } from '../../data/canvasPresets';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { computeHarmony, hexToRgb, hsvToRgb, normalizeHex, rgbToHex, rgbToHsv } from '../../services/colorHarmonyService';
import type { HarmonyMode } from '../../types/colorAndQuickBarTypes';
import { ColorWheel } from '../ui/ColorWheel';
import { SegmentedTabs } from '../ui/SegmentedTabs';

export interface ColorHarmonyPanelProps {
  activeColor: string;
  recentColors: string[];
  onChangeColor: (hex: string) => void;
  onColorDropCommit: (hex: string) => void;
}

type ColorTab = 'palet' | 'cincin' | 'penggeser' | 'kartu';

const COLOR_TABS: ReadonlyArray<{ id: ColorTab; label: string }> = [
  { id: 'palet', label: 'Palet' }, { id: 'cincin', label: 'Cincin' }, { id: 'penggeser', label: 'Penggeser' }, { id: 'kartu', label: 'Kartu' },
];
const HARMONY_MODES: ReadonlyArray<{ id: HarmonyMode; label: string }> = [
  { id: 'complementary', label: 'Comp' }, { id: 'split', label: 'Split' }, { id: 'analogous', label: 'Analog' }, { id: 'triadic', label: 'Triad' },
];
const HIDUP_BARU_30: string[] = [
  ...DEFAULT_SWATCH_PALETTE,
  '#ef4444', '#f97316', '#facc15', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#d946ef',
  '#fca5a5', '#fdba74', '#fde047', '#bef264', '#86efac', '#5eead4', '#67e8f9', '#93c5fd', '#c4b5fd', '#f0abfc',
  '#991b1b', '#9a3412', '#854d0e', '#3f6212', '#166534', '#115e59', '#155e75', '#1e40af', '#4c1d95', '#86198f',
].slice(0, 30);
const BERENANG_30: string[] = [
  '#e0f2fe', '#bae6fd', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#0369a1', '#075985', '#0c4a6e', '#082f49',
  '#ccfbf1', '#99f6e4', '#5eead4', '#2dd4bf', '#14b8a6', '#0d9488', '#0f766e', '#115e59', '#134e4a', '#042f2e',
  '#fef3c7', '#fde68a', '#fcd34d', '#fbbf24', '#fb923c', '#f97316', '#fb7185', '#f43f5e', '#e11d48', '#9f1239',
];
const KARAKTER_30: string[] = [
  '#fff1e6', '#fde2cf', '#f7cba8', '#eeb085', '#d98f63', '#bd7148', '#9b5533', '#783f25', '#552b1a', '#361a10',
  '#f8fafc', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#18181b', '#09090b',
  '#dc2626', '#ea580c', '#d97706', '#65a30d', '#059669', '#0891b2', '#2563eb', '#4f46e5', '#9333ea', '#db2777',
];
const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);

function safeHsvFromHex(hex: string, fb: [number, number, number]): [number, number, number] {
  try {
    const [h, s, v] = rgbToHsv(...hexToRgb(hex));
    return [s > 1e-4 && v > 1e-4 ? h : fb[0], v > 1e-4 ? s : fb[1], v];
  } catch { return fb; }
}

export const ColorHarmonyPanel: React.FC<ColorHarmonyPanelProps> = ({
  activeColor, recentColors, onChangeColor, onColorDropCommit,
}) => {
  const normalizedActive = normalizeHex(activeColor) ?? '#38bdf8';
  const [tab, setTab] = useState<ColorTab>('palet');
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('complementary');
  const [hsv, setHsv] = useState<[number, number, number]>(() => safeHsvFromHex(normalizedActive, [207, 0.78, 0.93]));
  const [previousColor, setPreviousColor] = useState<string>(() => recentColors.find((c) => normalizeHex(c) !== normalizedActive) ?? normalizedActive);
  const [hexDraft, setHexDraft] = useState<string>(normalizedActive);
  const [hexInvalid, setHexInvalid] = useState<boolean>(false);
  const lastCommittedRef = useRef<string>(normalizedActive);
  const svRef = useRef<HTMLDivElement | null>(null);
  const [draggingSv, setDraggingSv] = useState(false);

  useEffect(() => {
    const norm = normalizeHex(activeColor);
    if (!norm) return;
    setHexDraft(norm);
    setHexInvalid(false);
    if (norm !== lastCommittedRef.current) {
      setPreviousColor(lastCommittedRef.current);
      lastCommittedRef.current = norm;
      setHsv((prev) => safeHsvFromHex(norm, prev));
    }
  }, [activeColor]);

  const commitHsv = (next: [number, number, number]) => {
    setHsv(next);
    const nextHex = rgbToHex(...hsvToRgb(next[0], next[1], next[2]));
    lastCommittedRef.current = nextHex;
    setHexDraft(nextHex);
    setHexInvalid(false);
    onChangeColor(nextHex);
  };

  const selectSwatch = (hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    if (norm !== normalizedActive) setPreviousColor(normalizedActive);
    lastCommittedRef.current = norm;
    setHsv((prev) => safeHsvFromHex(norm, prev));
    setHexDraft(norm);
    setHexInvalid(false);
    onChangeColor(norm);
  };

  const rgb = useMemo(() => hsvToRgb(hsv[0], hsv[1], hsv[2]), [hsv]);
  const harmonySwatches = useMemo(() => computeHarmony(normalizedActive, harmonyMode), [normalizedActive, harmonyMode]);

  const updateSv = (cx: number, cy: number) => {
    const r = svRef.current?.getBoundingClientRect();
    if (r) commitHsv([hsv[0], clamp((cx - r.left) / Math.max(1, r.width), 0, 1), clamp(1 - (cy - r.top) / Math.max(1, r.height), 0, 1)]);
  };

  const hsbSliders = [
    { id: 'H', min: 0, max: 360, val: Math.round(hsv[0]), unit: '°', bg: 'linear-gradient(to right, #f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)', set: (v: number) => commitHsv([v, hsv[1], hsv[2]]) },
    { id: 'S', min: 0, max: 100, val: Math.round(hsv[1] * 100), unit: '%', bg: `linear-gradient(to right, ${rgbToHex(...hsvToRgb(hsv[0], 0, hsv[2]))}, ${rgbToHex(...hsvToRgb(hsv[0], 1, hsv[2]))})`, set: (v: number) => commitHsv([hsv[0], v / 100, hsv[2]]) },
    { id: 'B', min: 0, max: 100, val: Math.round(hsv[2] * 100), unit: '%', bg: `linear-gradient(to right, #000000, ${rgbToHex(...hsvToRgb(hsv[0], hsv[1], 1))})`, set: (v: number) => commitHsv([hsv[0], hsv[1], v / 100]) },
  ];
  const rgbSliders = [
    { id: 'R', min: 0, max: 255, val: rgb[0], unit: '', bg: `linear-gradient(to right, rgb(0,${rgb[1]},${rgb[2]}), rgb(255,${rgb[1]},${rgb[2]}))`, set: (v: number) => commitHsv(rgbToHsv(v, rgb[1], rgb[2])) },
    { id: 'G', min: 0, max: 255, val: rgb[1], unit: '', bg: `linear-gradient(to right, rgb(${rgb[0]},0,${rgb[2]}), rgb(${rgb[0]},255,${rgb[2]}))`, set: (v: number) => commitHsv(rgbToHsv(rgb[0], v, rgb[2])) },
    { id: 'B', min: 0, max: 255, val: rgb[2], unit: '', bg: `linear-gradient(to right, rgb(${rgb[0]},${rgb[1]},0), rgb(${rgb[0]},${rgb[1]},255))`, set: (v: number) => commitHsv(rgbToHsv(rgb[0], rgb[1], v)) },
  ];

  const renderSlimSlider = (s: typeof hsbSliders[number], key: string, showLabel: boolean) => (
    <div key={key} style={{ display: 'grid', gridTemplateColumns: showLabel ? '14px 1fr 34px' : '1fr 34px', gap: '8px', alignItems: 'center' }}>
      {showLabel && <span style={{ fontSize: '11px', fontWeight: 600, color: '#9e9ea4' }}>{s.id}</span>}
      <div style={{ position: 'relative', height: '10px', borderRadius: '9999px', background: s.bg }}>
        <div style={{ position: 'absolute', left: `calc(${((s.val - s.min) / (s.max - s.min)) * 100}% - 6px)`, top: '-1px', width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.65)', pointerEvents: 'none' }} />
        <input type="range" aria-label={`${s.id} slider`} min={s.min} max={s.max} value={s.val} onChange={(e) => s.set(Number(e.target.value))} style={{ position: 'absolute', inset: '-4px 0', width: '100%', height: '18px', opacity: 0, cursor: 'pointer', margin: 0 }} />
      </div>
      <span style={{ fontFamily: DESIGN_TOKENS.typography.fontMono, fontSize: '10.5px', textAlign: 'right', color: '#c4c4ca' }}>{s.val}{s.unit}</span>
    </div>
  );

  const renderSwatchGrid = (colors: string[], prefix: string, limit: number) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 22px)', justifyContent: 'space-between', gap: '3px' }}>
      {colors.slice(0, limit).map((hex, i) => {
        const norm = normalizeHex(hex) ?? hex;
        const selected = norm === normalizedActive;
        return (
          <button
            key={`${prefix}-${i}-${norm}`} type="button" aria-label={`${prefix} ${norm}`}
            draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', norm)} onDragEnd={() => onColorDropCommit(norm)}
            onClick={() => selectSwatch(norm)}
            style={{
              width: '22px', height: '20px', padding: 0, borderRadius: '4px', backgroundColor: norm, cursor: 'grab',
              border: selected ? '1.5px solid #ffffff' : '1px solid rgba(255,255,255,0.1)',
              boxShadow: selected ? '0 0 0 1px #1a1a1c' : 'none',
            }}
          />
        );
      })}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '15px', fontWeight: 600, color: '#f2f2f4' }}>Warna</span>
        <div style={{ display: 'flex', width: '52px', height: '20px', borderRadius: '5px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.14)' }}>
          <div role="button" tabIndex={0} aria-label={`Active color ${normalizedActive}`} title="Seret ke kanvas untuk Color Drop" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', normalizedActive)} onDragEnd={() => onColorDropCommit(normalizedActive)} style={{ flex: 1, backgroundColor: normalizedActive, cursor: 'grab' }} />
          <button type="button" aria-label={`Previous color ${previousColor}`} title={`Warna sebelumnya ${previousColor}`} onClick={() => selectSwatch(previousColor)} style={{ flex: 1, border: 'none', padding: 0, backgroundColor: previousColor, cursor: 'pointer' }} />
        </div>
      </div>

      <SegmentedTabs tabs={COLOR_TABS} activeId={tab} onChange={setTab} layoutId="colorTabPill" ariaLabel="Mode Warna" pillColor="#3f3f42" />

      <AnimatePresence mode="wait" initial={false}>
      {tab === 'palet' && (
        <motion.div key="palet" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            ref={svRef} role="slider" tabIndex={0} aria-label="Saturation and brightness box" aria-valuenow={Math.round(hsv[1] * 100)}
            onPointerDown={(e) => { setPreviousColor(normalizedActive); e.currentTarget.setPointerCapture(e.pointerId); setDraggingSv(true); updateSv(e.clientX, e.clientY); }}
            onPointerMove={(e) => draggingSv && updateSv(e.clientX, e.clientY)} onPointerUp={() => setDraggingSv(false)}
            style={{ position: 'relative', width: '100%', height: '154px', borderRadius: '8px', touchAction: 'none', cursor: 'crosshair', backgroundColor: `hsl(${hsv[0]}, 100%, 50%)`, backgroundImage: 'linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
          >
            <div style={{ position: 'absolute', left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, width: '14px', height: '14px', borderRadius: '50%', border: '2px solid #fff', boxShadow: '0 0 0 1.5px rgba(0,0,0,0.75)', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {hsbSliders.map((s) => renderSlimSlider(s, `palet-${s.id}`, false))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '2px' }}>
            <button type="button" aria-label="Eyedropper" title="Ambil warna" onClick={() => onChangeColor(normalizedActive)} style={{ background: 'transparent', border: 'none', padding: '2px', color: '#c4c4ca', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
              <Pipette size={15} strokeWidth={1.75} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: '#9e9ea4', fontWeight: 500 }}>Hex</span>
              <input
                aria-label="HEX color input" value={hexDraft} maxLength={7} spellCheck={false}
                onChange={(e) => { const raw = e.target.value; setHexDraft(raw); const norm = normalizeHex(raw); if (!norm) { setHexInvalid(true); return; } setHexInvalid(false); selectSwatch(norm); }}
                style={{ width: '78px', height: '24px', padding: '0 7px', borderRadius: '5px', backgroundColor: '#1a1a1c', border: hexInvalid ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.08)', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontMono, fontSize: '11.5px', textTransform: 'uppercase', outline: 'none' }}
              />
            </div>
          </div>
        </motion.div>
      )}

      {tab === 'cincin' && (
        <motion.div key="cincin" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <ColorWheel hsv={hsv} onChange={commitHsv} />
          <div style={{ display: 'flex', gap: '4px', padding: '2px', borderRadius: '7px', backgroundColor: '#1a1a1c' }}>
            {HARMONY_MODES.map((m) => (
              <button key={m.id} type="button" onClick={() => setHarmonyMode(m.id)} style={{ flex: 1, height: '24px', borderRadius: '5px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: harmonyMode === m.id ? 600 : 500, backgroundColor: harmonyMode === m.id ? '#3f3f42' : 'transparent', color: harmonyMode === m.id ? '#ffffff' : '#9e9ea4' }}>
                {m.label}
              </button>
            ))}
          </div>
          {renderSwatchGrid(harmonySwatches, `Harmony ${harmonyMode}`, 10)}
        </motion.div>
      )}

      {tab === 'penggeser' && (
        <motion.div key="penggeser" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column', gap: '9px', padding: '4px 0' }}>
          {[...hsbSliders, ...rgbSliders].map((s, idx) => renderSlimSlider(s, `slider-${s.id}-${idx}`, true))}
        </motion.div>
      )}

      {tab === 'kartu' && (
        <motion.div key="kartu" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.13 }} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[
            { title: 'Hidup baru', colors: HIDUP_BARU_30 },
            { title: 'Berenang', colors: BERENANG_30 },
            { title: 'Karakter', colors: KARAKTER_30 },
          ].map((card, idx) => (
            <div key={card.title} style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingTop: idx > 0 ? '8px' : 0, borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#b4b4ba' }}>{card.title}</span>
              {renderSwatchGrid(card.colors, card.title, 30)}
            </div>
          ))}
        </motion.div>
      )}
      </AnimatePresence>

      {tab !== 'kartu' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {recentColors.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <span style={{ fontSize: '11px', fontWeight: 500, color: '#9e9ea4' }}>Warna sebelumnya</span>
              {renderSwatchGrid(recentColors, 'Recent', 10)}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <span style={{ fontSize: '11px', fontWeight: 500, color: '#9e9ea4' }}>Hidup baru</span>
            {renderSwatchGrid(HIDUP_BARU_30, 'Preset', 30)}
          </div>
        </div>
      )}
    </div>
  );
};
