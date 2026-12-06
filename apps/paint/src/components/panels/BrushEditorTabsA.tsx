import React from 'react';
import { BUILTIN_GRAIN_TEXTURES } from '../../data/brushTipAssets';
import type { ResolvedExpertBrushConfig } from '../../services/brushDynamicsService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import { Slider } from '../ui/Slider';
import { TipAndGrainThumbnail } from '../ui/TipAndGrainThumbnail';
import { Toggle } from '../ui/Toggle';

export type LeftEditorTabId = 'stroke' | 'shape' | 'grain' | 'rendering' | 'wet';

export interface BrushEditorTabsAProps {
  activeTab: LeftEditorTabId;
  preset: BrushPreset;
  exp: ResolvedExpertBrushConfig;
  tips: ReadonlyArray<AbrBrushTip>;
  forceFadeStartPct: number;
  forceFadeEndPct: number;
  onChangePatch: (patch: Partial<BrushPreset>) => void;
  onChangeFadeStart: (pct: number) => void;
  onChangeFadeEnd: (pct: number) => void;
  onImportAbr?: (buffer: ArrayBuffer) => void;
}

const SEC_TITLE: React.CSSProperties = { fontSize: '12px', fontWeight: 600, color: '#e4e4e7', margin: '6px 0 2px' };
const SEG_WRAP: React.CSSProperties = { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: '4px', padding: '3px', borderRadius: '8px', backgroundColor: '#252528' };
const SELECT_ROW: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', fontSize: '12px', color: '#d4d4d8' };
const SELECT_EL: React.CSSProperties = { backgroundColor: '#252528', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '4px 8px', fontSize: '11.5px' };

export const BrushEditorTabsA: React.FC<BrushEditorTabsAProps> = ({
  activeTab, preset, exp, tips, forceFadeStartPct, forceFadeEndPct,
  onChangePatch, onChangeFadeStart, onChangeFadeEnd, onImportAbr,
}) => {
  const patchStroke = (p: Partial<typeof exp.stroke>) => onChangePatch({ stroke: { ...exp.stroke, ...p } });
  const patchShape = (p: Partial<typeof exp.shape>) => onChangePatch({ shape: { ...exp.shape, ...p } });
  const patchGrain = (p: Partial<typeof exp.grain>) => onChangePatch({ grain: { ...exp.grain, ...p } });
  const patchRender = (p: Partial<typeof exp.rendering>) => onChangePatch({ rendering: { ...exp.rendering, ...p } });
  const patchWet = (p: Partial<typeof exp.wetMixParams>) => onChangePatch({ wetMixParams: { ...exp.wetMixParams, ...p } });

  if (activeTab === 'stroke') {
    return (
      <>
        <span style={SEC_TITLE}>Properti goresan</span>
        <Slider label="Pengaturan jarak" min={1} max={200} step={1} unit="%" value={Math.round(preset.spacing * 100)} onChange={(v) => onChangePatch({ spacing: v / 100 })} />
        <Slider label="Jitter" min={0} max={200} step={1} unit="%" value={Math.round(preset.scatter * 200)} onChange={(v) => onChangePatch({ scatter: Math.min(1, v / 200), shape: { ...exp.shape, scatter: Math.min(1, v / 200) } })} />
        <Slider label="Penurunan" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.falloff * 100)} onChange={(v) => patchStroke({ falloff: v / 100 })} />

        <span style={SEC_TITLE}>Alur</span>
        <Slider label="Jumlah" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.streamlineAmount * 100)} onChange={(v) => patchStroke({ streamlineAmount: v / 100 })} />
        <Slider label="Tekanan" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.streamlinePressure * 100)} onChange={(v) => patchStroke({ streamlinePressure: v / 100 })} />

        <span style={SEC_TITLE}>Stabilitas</span>
        <Slider label="Jumlah" min={0} max={100} step={1} unit="%" value={Math.round(preset.stabilizer.level * 10)} onChange={(v) => onChangePatch({ stabilizer: { ...preset.stabilizer, level: Math.round(v / 10) } })} />

        <span style={SEC_TITLE}>Meruncing tekanan</span>
        <div aria-label="Bilah meruncing awal dan akhir" style={{ position: 'relative', height: '20px', display: 'flex', alignItems: 'center', padding: '0 2px' }}>
          <div style={{ width: '100%', height: '4px', borderRadius: '999px', backgroundColor: '#3a3a3e', position: 'relative' }}>
            <div style={{ position: 'absolute', left: `${forceFadeStartPct}%`, right: `${forceFadeEndPct}%`, top: 0, bottom: 0, backgroundColor: '#52525b', borderRadius: '999px' }} />
          </div>
          <div style={{ position: 'absolute', left: `calc(${forceFadeStartPct}% - 6px)`, width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ffffff' }} />
          <div style={{ position: 'absolute', right: `calc(${forceFadeEndPct}% - 6px)`, width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ffffff' }} />
        </div>
        <Slider label="Ukuran" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.taperSize * 100)} onChange={(v) => { patchStroke({ taperSize: v / 100 }); onChangeFadeStart(Math.min(50, Math.round(v * 0.4))); onChangeFadeEnd(Math.min(50, Math.round(v * 0.45))); }} />
        <Slider label="Opasitas" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.taperOpacity * 100)} onChange={(v) => patchStroke({ taperOpacity: v / 100 })} />
        <Slider label="Tekanan" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.taperPressure * 100)} onChange={(v) => patchStroke({ taperPressure: v / 100 })} />
        <Slider label="Tip" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.taperTip * 100)} onChange={(v) => patchStroke({ taperTip: v / 100 })} />

        <span style={SEC_TITLE}>Jitter</span>
        <Slider label="Ukuran" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.jitterSize * 100)} onChange={(v) => patchStroke({ jitterSize: v / 100 })} />
        <Slider label="Opasitas" min={0} max={100} step={1} unit="%" value={Math.round(exp.stroke.jitterOpacity * 100)} onChange={(v) => patchStroke({ jitterOpacity: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'shape') {
    return (
      <>
        <TipAndGrainThumbnail
          label="Bentuk dasar"
          selectedId={preset.tipId}
          items={tips}
          roundness={exp.shape.roundness}
          hardness={exp.shape.hardness}
          rotationDeg={exp.shape.rotationDeg}
          onSelect={(tipId) => onChangePatch({ tipId, shape: { ...exp.shape } })}
          onImportAbr={onImportAbr}
        />
        <Toggle label="Simpan informasi RGB" checked={exp.shape.keepRgb} onChange={(keepRgb) => patchShape({ keepRgb })} />
        <Toggle label="Kunci rotasi" checked={exp.shape.lockRotation} onChange={(lockRotation) => patchShape({ lockRotation })} />

        <span style={SEC_TITLE}>Perilaku bentuk</span>
        <Slider label="Hamburan" min={0} max={100} step={1} unit="%" value={Math.round(exp.shape.scatter * 100)} onChange={(v) => patchShape({ scatter: v / 100 })} />
        <Slider label="Rotasi" min={-180} max={180} step={1} unit="°" value={Math.round(exp.shape.rotationDeg)} onChange={(rotationDeg) => patchShape({ rotationDeg })} />
        <Toggle label="Acak" checked={exp.shape.randomRotation} onChange={(randomRotation) => patchShape({ randomRotation })} />
        <div style={SELECT_ROW}>
          <span>Kontrol masukan</span>
          <select aria-label="Kontrol masukan bentuk" style={SELECT_EL} value={exp.shape.inputControl} onChange={(e) => patchShape({ inputControl: e.target.value as 'off' | 'stroke' | 'azimuth' })}>
            <option value="off">Mati</option>
            <option value="stroke">Arah goresan</option>
            <option value="azimuth">Azimut M-Pencil</option>
          </select>
        </div>
        <Slider label="Kebulatan" min={10} max={100} step={1} unit="%" value={Math.round(exp.shape.roundness * 100)} onChange={(v) => patchShape({ roundness: v / 100 })} />
        <Slider label="Kekerasan" min={5} max={100} step={1} unit="%" value={Math.round(exp.shape.hardness * 100)} onChange={(v) => patchShape({ hardness: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'grain') {
    return (
      <>
        <TipAndGrainThumbnail
          label="Tekstur dasar"
          selectedId={exp.grain.grainId}
          items={BUILTIN_GRAIN_TEXTURES}
          isGrain
          onSelect={(grainId) => patchGrain({ grainId, depth: grainId === 'grain-none' ? 0 : Math.max(0.35, exp.grain.depth) })}
        />
        <span style={SEC_TITLE}>Tekstur cap</span>
        <div style={SEG_WRAP} role="group" aria-label="Mode tekstur cap">
          {([
            { id: 'moving', label: 'Bergerak' },
            { id: 'texturized', label: 'Utuh' },
          ] as const).map((m) => (
            <button
              key={m.id} type="button" onClick={() => patchGrain({ mode: m.id })}
              style={{ height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: exp.grain.mode === m.id ? '#3a3a40' : 'transparent', color: exp.grain.mode === m.id ? '#ffffff' : '#9a9aa0', fontSize: '12px', fontWeight: 500 }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <Toggle label="Tekstur adaptif" checked={exp.grain.adaptive} onChange={(adaptive) => patchGrain({ adaptive })} />
        <Slider label="Kedalaman" min={0} max={100} step={1} unit="%" value={Math.round(exp.grain.depth * 100)} onChange={(v) => patchGrain({ depth: v / 100 })} />
        <Slider label="Skala" min={5} max={200} step={1} unit="%" value={Math.round(exp.grain.scale * 100)} onChange={(v) => patchGrain({ scale: v / 100 })} />
        <Slider label="Cerahan" min={0} max={200} step={1} unit="%" value={Math.round(exp.grain.brightness * 100)} onChange={(v) => patchGrain({ brightness: v / 100 })} />
        <Slider label="Zum" min={10} max={200} step={1} unit="%" value={Math.round(exp.grain.zoom * 100)} onChange={(v) => patchGrain({ zoom: v / 100 })} />
      </>
    );
  }

  if (activeTab === 'rendering') {
    return (
      <>
        <span style={SEC_TITLE}>Mode perenderan</span>
        <div style={SEG_WRAP} role="group" aria-label="Mode perenderan">
          {([
            { id: 'glaze', label: 'Ringan' },
            { id: 'layered', label: 'Berlapis' },
            { id: 'uniform', label: 'Padat' },
          ] as const).map((m) => (
            <button
              key={m.id} type="button" onClick={() => patchRender({ mode: m.id })}
              style={{ height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: exp.rendering.mode === m.id ? '#3a3a40' : 'transparent', color: exp.rendering.mode === m.id ? '#ffffff' : '#9a9aa0', fontSize: '12px', fontWeight: 500 }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span style={SEC_TITLE}>Aliran & tepi pigmen</span>
        <Slider label="Aliran" min={1} max={100} step={1} unit="%" value={Math.round(exp.rendering.flow * 100)} onChange={(v) => patchRender({ flow: v / 100 })} />
        <Slider label="Tepi basah" min={0} max={100} step={1} unit="%" value={Math.round(exp.rendering.wetEdges * 100)} onChange={(v) => patchRender({ wetEdges: v / 100 })} />
        <Slider label="Tepi terbakar" min={0} max={100} step={1} unit="%" value={Math.round(exp.rendering.burntEdges * 100)} onChange={(v) => patchRender({ burntEdges: v / 100 })} />
        <div style={SELECT_ROW}>
          <span>Mode paduan kuas</span>
          <select aria-label="Mode paduan perenderan" style={SELECT_EL} value={exp.rendering.blendMode} onChange={(e) => patchRender({ blendMode: e.target.value as 'normal' | 'multiply' | 'screen' | 'overlay' })}>
            <option value="normal">Normal</option>
            <option value="multiply">Multiply</option>
            <option value="screen">Screen</option>
            <option value="overlay">Overlay</option>
          </select>
        </div>
      </>
    );
  }

  return (
    <>
      <span style={SEC_TITLE}>Campuran basah</span>
      <Slider label="Dilusi" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.dilution * 100)} onChange={(v) => { patchWet({ dilution: v / 100 }); onChangePatch({ wetMix: Math.max(v / 100, exp.wetMixParams.attack * 0.5), wetMixParams: { ...exp.wetMixParams, dilution: v / 100 } }); }} />
      <Slider label="Pigmen" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.charge * 100)} onChange={(v) => patchWet({ charge: v / 100 })} />
      <Slider label="Pigmen dasar" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.attack * 100)} onChange={(v) => patchWet({ attack: v / 100 })} />
      <Slider label="Gradasi multiwarna" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.grade * 100)} onChange={(v) => patchWet({ grade: v / 100 })} />
      <Slider label="Keseragaman" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.uniformity * 100)} onChange={(v) => patchWet({ uniformity: v / 100 })} />
      <Slider label="Pengaburan" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.blur * 100)} onChange={(v) => patchWet({ blur: v / 100 })} />
      <Slider label="Jitter pengaburan" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.blurJitter * 100)} onChange={(v) => patchWet({ blurJitter: v / 100 })} />
      <Slider label="Jitter kebasahan" min={0} max={100} step={1} unit="%" value={Math.round(exp.wetMixParams.wetnessJitter * 100)} onChange={(v) => patchWet({ wetnessJitter: v / 100 })} />
    </>
  );
};
