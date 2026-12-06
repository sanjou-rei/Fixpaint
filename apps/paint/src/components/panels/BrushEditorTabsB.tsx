import React, { useRef } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import type { ResolvedExpertBrushConfig } from '../../services/brushDynamicsService';
import { parseMybBrush } from '../../services/mybParserService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import { BezierCurvePad } from '../ui/BezierCurvePad';
import { Slider } from '../ui/Slider';
import { TipAndGrainThumbnail } from '../ui/TipAndGrainThumbnail';
import { Toggle } from '../ui/Toggle';

export type RightEditorTabId = 'color' | 'pencil' | 'dual' | 'general' | 'about';

export interface BrushEditorTabsBProps {
  activeTab: RightEditorTabId;
  preset: BrushPreset;
  exp: ResolvedExpertBrushConfig;
  tips: ReadonlyArray<AbrBrushTip>;
  onChangePatch: (patch: Partial<BrushPreset>) => void;
  onImportMybPreset?: (preset: BrushPreset) => void;
  onSetResetPoint?: () => void;
}

const SEC_TITLE: React.CSSProperties = { fontSize: '12px', fontWeight: 600, color: '#e4e4e7', margin: '6px 0 2px' };
const SELECT_ROW: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', fontSize: '12px', color: '#d4d4d8' };
const SELECT_EL: React.CSSProperties = { backgroundColor: '#252528', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '4px 8px', fontSize: '11.5px' };
const FORM_ROW: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', backgroundColor: '#222225', fontSize: '12.5px', borderBottom: '1px solid rgba(255,255,255,0.06)' };
const FORM_INPUT: React.CSSProperties = { background: 'transparent', border: 'none', color: '#f2f2f4', textAlign: 'right', fontSize: '12.5px', outline: 'none', width: '165px' };

export const BrushEditorTabsB: React.FC<BrushEditorTabsBProps> = ({
  activeTab, preset, exp, tips, onChangePatch, onImportMybPreset, onSetResetPoint,
}) => {
  const mybFileRef = useRef<HTMLInputElement | null>(null);
  const patchColor = (p: Partial<typeof exp.colorDynamics>) => onChangePatch({ colorDynamics: { ...exp.colorDynamics, ...p } });
  const patchPencil = (p: Partial<typeof exp.mPencil>) => onChangePatch({ mPencil: { ...exp.mPencil, ...p } });
  const patchDual = (p: Partial<typeof exp.dualBrush>) => onChangePatch({ dualBrush: { ...exp.dualBrush, ...p } });
  const patchGen = (p: Partial<typeof exp.general>) => onChangePatch({ general: { ...exp.general, ...p } });
  const patchAbout = (p: Partial<typeof exp.about>) => onChangePatch({ about: { ...exp.about, ...p } });

  if (activeTab === 'color') {
    return (
      <>
        <span style={SEC_TITLE}>Jitter warna stempel</span>
        <Slider label="Rona" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.stampHue * 100)} onChange={(v) => patchColor({ stampHue: v / 100 })} />
        <Slider label="Saturasi" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.stampSaturation * 100)} onChange={(v) => patchColor({ stampSaturation: v / 100 })} />
        <Slider label="Kecerahan" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.stampBrightness * 100)} onChange={(v) => patchColor({ stampBrightness: v / 100 })} />
        <Slider label="Warna sekunder" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.secondaryColorMix * 100)} onChange={(v) => patchColor({ secondaryColorMix: v / 100 })} />

        <span style={SEC_TITLE}>Jitter warna goresan</span>
        <Slider label="Rona goresan" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.strokeHue * 100)} onChange={(v) => patchColor({ strokeHue: v / 100 })} />
        <Slider label="Saturasi goresan" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.strokeSaturation * 100)} onChange={(v) => patchColor({ strokeSaturation: v / 100 })} />

        <span style={SEC_TITLE}>Dinamika tekanan warna</span>
        <Slider label="Pergeseran rona" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.pressureHue * 100)} onChange={(v) => patchColor({ pressureHue: v / 100 })} />
        <Slider label="Kecerahan tekanan" min={0} max={100} step={1} unit="%" value={Math.round(exp.colorDynamics.pressureBrightness * 100)} onChange={(v) => patchColor({ pressureBrightness: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'pencil') {
    return (
      <>
        <span style={SEC_TITLE}>Sensitivitas tekanan</span>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2px 0' }}>
          <BezierCurvePad value={preset.pressureCurve} onChange={(pressureCurve) => onChangePatch({ pressureCurve })} />
        </div>
        <span style={SEC_TITLE}>Tekanan</span>
        <Slider label="Ukuran" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.pressureSize * 100)} onChange={(v) => patchPencil({ pressureSize: v / 100 })} />
        <Slider label="Opasitas" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.pressureOpacity * 100)} onChange={(v) => patchPencil({ pressureOpacity: v / 100 })} />
        <Slider label="Aliran" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.pressureFlow * 100)} onChange={(v) => patchPencil({ pressureFlow: v / 100 })} />
        <Slider label="Bocoran" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.pressureBleed * 100)} onChange={(v) => patchPencil({ pressureBleed: v / 100 })} />

        <span style={SEC_TITLE}>Kemiringan (M-Pencil Tilt)</span>
        <Toggle label="Tilt Shading" checked={preset.tiltShading} onChange={(tiltShading) => onChangePatch({ tiltShading })} />
        <Slider label="Sudut kemiringan" min={0} max={90} step={1} unit="°" value={Math.round(exp.mPencil.tiltAngleDeg)} onChange={(tiltAngleDeg) => patchPencil({ tiltAngleDeg })} />
        <Slider label="Ukuran kemiringan" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.tiltSize * 100)} onChange={(v) => patchPencil({ tiltSize: v / 100 })} />
        <Slider label="Opasitas kemiringan" min={0} max={100} step={1} unit="%" value={Math.round(exp.mPencil.tiltOpacity * 100)} onChange={(v) => patchPencil({ tiltOpacity: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'dual') {
    return (
      <>
        <Toggle label="Aktifkan kuas efek ganda" checked={exp.dualBrush.enabled} onChange={(enabled) => patchDual({ enabled })} />
        <TipAndGrainThumbnail
          label="Bentuk kuas kedua"
          selectedId={preset.dualTipId ?? 'bristle-secondary'}
          items={tips}
          onSelect={(dualTipId) => onChangePatch({ dualTipId, dualBrush: { ...exp.dualBrush, enabled: true } })}
        />
        <div style={SELECT_ROW}>
          <span>Mode paduan ganda</span>
          <select aria-label="Mode paduan kuas ganda" style={SELECT_EL} value={exp.dualBrush.blendMode} onChange={(e) => patchDual({ blendMode: e.target.value as 'multiply' | 'subtract' | 'screen' | 'lighten' })}>
            <option value="multiply">Multiply</option>
            <option value="subtract">Subtract</option>
            <option value="screen">Screen</option>
            <option value="lighten">Lighten</option>
          </select>
        </div>
        <Slider label="Rasio ukuran" min={10} max={200} step={1} unit="%" value={Math.round(exp.dualBrush.sizeRatio * 100)} onChange={(v) => patchDual({ sizeRatio: v / 100 })} />
        <Slider label="Pengaturan jarak ganda" min={2} max={200} step={1} unit="%" value={Math.round(exp.dualBrush.spacing * 100)} onChange={(v) => patchDual({ spacing: v / 100 })} />
        <Slider label="Jitter ganda" min={0} max={100} step={1} unit="%" value={Math.round(exp.dualBrush.jitter * 100)} onChange={(v) => patchDual({ jitter: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'general') {
    return (
      <>
        <span style={SEC_TITLE}>Pratinjau</span>
        <Toggle label="Pratinjau stempel" checked={exp.general.stampPreview} onChange={(stampPreview) => patchGen({ stampPreview })} />
        <Slider label="Ukuran pratinjau" min={1} max={100} step={1} unit="%" value={Math.round(exp.general.previewSizePct)} onChange={(previewSizePct) => patchGen({ previewSizePct })} />

        <span style={SEC_TITLE}>Usapan tinta</span>
        <Slider label="Usapan tinta" min={0} max={100} step={1} unit="%" value={Math.round(exp.general.smudgeAmount)} onChange={(smudgeAmount) => patchGen({ smudgeAmount })} />
        <div style={SELECT_ROW}>
          <span>Mode usapan</span>
          <select aria-label="Mode usapan tinta" style={SELECT_EL} value={exp.general.smudgeMode} onChange={(e) => patchGen({ smudgeMode: e.target.value as 'basic' | 'smooth' | 'fast' })}>
            <option value="basic">Dasar</option>
            <option value="smooth">Halus</option>
            <option value="fast">Cepat</option>
          </select>
        </div>

        <span style={SEC_TITLE}>Perilaku kuas</span>
        <Slider label="Ukuran maksimum" min={10} max={500} step={1} unit="%" value={Math.round(exp.general.maxSizePct)} onChange={(maxSizePct) => patchGen({ maxSizePct })} />
        <Slider label="Ukuran minimum" min={0} max={100} step={1} unit="%" value={Math.round(exp.general.minSizePct)} onChange={(minSizePct) => patchGen({ minSizePct })} />
        <Slider label="Opasitas maksimum" min={5} max={100} step={1} unit="%" value={Math.round(exp.general.maxOpacityPct)} onChange={(maxOpacityPct) => patchGen({ maxOpacityPct })} />
        <Slider label="Opasitas minimum" min={0} max={100} step={1} unit="%" value={Math.round(exp.general.minOpacityPct)} onChange={(minOpacityPct) => patchGen({ minOpacityPct })} />
        <Toggle label="Orientasi layar" checked={exp.general.screenOrientation} onChange={(screenOrientation) => patchGen({ screenOrientation })} />
      </>
    );
  }

  return (
    <>
      <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.06)', marginTop: '4px' }}>
        <div style={FORM_ROW}>
          <span style={{ color: '#a0a0a6' }}>Nama</span>
          <input aria-label="Nama kuas" style={FORM_INPUT} value={preset.name} onChange={(e) => onChangePatch({ name: e.target.value })} />
        </div>
        <div style={FORM_ROW}>
          <span style={{ color: '#a0a0a6' }}>Kreator</span>
          <input aria-label="Kreator kuas" style={FORM_INPUT} value={exp.about.creator} onChange={(e) => patchAbout({ creator: e.target.value })} />
        </div>
        <div style={{ ...FORM_ROW, borderBottom: 'none' }}>
          <span style={{ color: '#a0a0a6' }}>Grup kuas</span>
          <input aria-label="Grup kuas" style={FORM_INPUT} value={exp.about.brushGroup} onChange={(e) => patchAbout({ brushGroup: e.target.value })} />
        </div>
      </div>

      {exp.about.sourceRepo && (
        <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#1d2432', border: '1px solid rgba(43,111,247,0.35)', fontSize: '11.5px', color: '#b8d0ff', lineHeight: 1.45 }}>
          <div><strong>Sumber Asli:</strong> {exp.about.sourceRepo}</div>
          <div><strong>Lisensi:</strong> {exp.about.license ?? 'CC0-1.0'}</div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
        <button
          type="button"
          onClick={onSetResetPoint}
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '34px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)', backgroundColor: '#242428', color: '#e4e4e7', fontSize: '12px', cursor: 'pointer' }}
        >
          <RotateCcw size={14} /> Buat titik reset baru
        </button>

        <input
          ref={mybFileRef}
          type="file"
          accept=".myb,.json"
          style={{ display: 'none' }}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) {
              try {
                const imported = parseMybBrush(await f.text(), { displayName: f.name.replace(/\.myb$/i, '') });
                onImportMybPreset?.(imported);
              } catch { /* ignore invalid */ }
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => mybFileRef.current?.click()}
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '34px', borderRadius: '8px', border: '1px solid rgba(43,111,247,0.45)', backgroundColor: '#1e293b', color: '#93c5fd', fontSize: '12px', cursor: 'pointer' }}
        >
          <Upload size={14} /> Impor definisi kuas asli (.myb)
        </button>
      </div>
    </>
  );
};
